import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseDatFile,parseSkeletonDat} from '../web/parser/DatFile.js';
import {SKELETON_PATHS} from '../web/parser/SkeletonParser.js';
import {parseBattlePoseTracks,evaluatePoseMatrices} from '../web/parser/PoseEvaluator.js';
import {models,faces} from '../web/catalog.js';
import {items} from '../web/items.js';
import {info,applyOcclusion,coveredSlots} from '../web/model-rules.js';
import {getBattleMotionPaths} from '../web/battle-motions.js';
import {checkPath,preflight,readDat} from '../web/safety.js';

for(const p of ['../secret','ROM/1/../../a.dat','C:/ROM/1/1.dat','ROM/1/1.dat?x','ROM/1/1.dat/other','ROM/1/1.DAT\u0000'])assert.throws(()=>checkPath(p));
assert.throws(()=>preflight(new ArrayBuffer(8)));
const bad=new ArrayBuffer(32);new DataView(bad).setUint32(4,(100<<7)|32,true);assert.throws(()=>preflight(bad));
let calls=[];
const mock={getDirectoryHandle:async(name,opts)=>{assert.equal(opts,undefined);calls.push(name);return mock;},getFileHandle:async(name,opts)=>{assert.equal(opts,undefined);calls.push(name);return {getFile:async()=>({size:16,arrayBuffer:async()=>new ArrayBuffer(16)})};}};
await readDat(mock,'ROM/1/2.dat');assert.deepEqual(calls,['ROM','1','2.DAT']);
assert.equal(typeof mock.createWritable,'undefined');

// 一体型装備の部位抑制テスト（モグスーツ・バーミリオクローク）
const mog=items.find(i=>i.name==='モグスーツ');
assert.ok(mog&&Array.isArray(mog.covers));
const mogCovered=coveredSlots({items:{3:mog.id}},items);
assert.ok(mogCovered.has(4)&&mogCovered.has(5)&&mogCovered.has(6),'モグスーツで両手・両脚・両足が抑制される');
const verm=items.find(i=>i.name==='バーミリオクローク');
assert.ok(verm&&Array.isArray(verm.covers));
const vermCovered=coveredSlots({items:{3:verm.id}},items);
assert.ok(vermCovered.has(2),'バーミリオクロークで頭が抑制される');

const root=process.argv[2];
if(root){
 const allowed=new Set(JSON.parse(fs.readFileSync(new URL('../allowed-dats.json',import.meta.url),'utf8')));
 const read=p=>{assert.ok(allowed.has(p),`allowed-dats外: ${p}`);const b=fs.readFileSync(path.join(root,p));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
 let total=0;
 for(let race=1;race<=8;race++){
  const b=read(SKELETON_PATHS[race]);preflight(b);const skeleton=parseSkeletonDat(b);
  assert.ok(skeleton?.matrices.length);
  assert.ok(skeleton.references.length>127,`race ${race} references不足`);
  const paths=[faces[race][0].path];
  for(let slot=2;slot<=6;slot++){
   const sampleItem=items.find(i=>i.slot===slot&&i.model!=='0'&&models[`${race}:${slot}`]?.[i.model]);
   const picks=slot===2?[sampleItem?.model]:['0',sampleItem?.model];
   for(const model of picks){const p=model!=null?models[`${race}:${slot}`]?.[model]:null;if(p)paths.push(p);}
  }
  let vertices=0;
  for(const p of paths){const buf=read(p);preflight(buf);const d=parseDatFile(buf,skeleton.matrices);assert.ok(d.meshes.length,p);for(const m of d.meshes){assert.ok(m.vertices.every(Number.isFinite),p);vertices+=m.vertices.length/3;}total++;}
  console.log(`race ${race}: ${paths.length} DATs, ${vertices} vertices: PASS`);
 }
 assert.equal(items.filter(i=>Number(i.model)>=4096).length,0,'modelId>=4096のスロットビット混入が0件であること');
 assert.equal(models['1:7']['550'],'ROM/273/17.dat','アポカリプス119 AGのDATパスが正しいこと');
 assert.equal(models['1:7']['924'],'ROM/377/0.dat','フォエナリアStage 5のDATパスが正しいこと');

 // 頭装備による髪・顔の隠蔽（実DAT確認：ヒューム男＋兜系頭装備）および顔テクスチャのアルファ正常性
 {
  const skel=parseSkeletonDat(read(SKELETON_PATHS[1]));
  const facePart=parseDatFile(read(faces[1][0].path),skel.matrices);
  const t=facePart.textures[0];
  let opaque=0;for(let i=3;i<t.rgba.length;i+=4)if(t.rgba[i]>=128)opaque++;
  assert.ok(opaque/(t.rgba.length/4)>0.85,'顔テクスチャの不透明ピクセルが欠けていないこと');
  let occludedAny=0;
  for(const modelId of ['1','2','4','5','10','15','20']){
   const hp=models['1:2']?.[modelId];if(!hp)continue;
   const headPart=parseDatFile(read(hp),skel.matrices);
   const testParts=[{meshes:[...facePart.meshes]},{meshes:[...headPart.meshes]}];
   const removed=applyOcclusion(testParts);
   if(removed>0){occludedAny=removed;break;}
  }
  assert.ok(occludedAny>0,'頭装備による髪・顔の隠蔽が実DATで機能すること');
  console.log(`Head/Hair occlusion check: ${occludedAny} meshes hidden: PASS`);
 }

 // 抜刀構え＋武器グリップ再親付け（実DAT確認：全8種族×実武器アイテム）
 for(let race=1;race<=8;race++){
  const skel=parseSkeletonDat(read(SKELETON_PATHS[race]));
  const weaponItem=items.find(i=>i.slot===7&&i.model!=='0'&&models[`${race}:7`]?.[i.model]);
  assert.ok(weaponItem,`race ${race} weapon missing`);
  const weaponBuf=read(models[`${race}:7`][weaponItem.model]);
  const wInfo=info(weaponBuf);
  const mpaths=getBattleMotionPaths(race,wInfo.weaponType,0);
  assert.ok(mpaths.length>=1,`race ${race} battle motion missing`);
  const mbufs=mpaths.filter(p=>allowed.has(p)).map(p=>read(p));
  const tracks=parseBattlePoseTracks(mbufs,0);
  assert.ok(tracks.size>0,`race ${race} battle tracks empty`);
  const overrides=new Map();
  if(wInfo.grip!=null&&skel.references[wInfo.grip]&&skel.references[127]){
   overrides.set(skel.references[wInfo.grip].index,skel.references[127].index);
  }
  const poseMats=evaluatePoseMatrices(skel,tracks,overrides,true);
  const standMesh=parseDatFile(weaponBuf,skel.matrices);
  const battleMesh=parseDatFile(weaponBuf,poseMats);
  assert.ok(battleMesh.meshes.length>0);
  let diff=0;
  for(let i=0;i<Math.min(standMesh.meshes[0].vertices.length,battleMesh.meshes[0].vertices.length);i++){
   assert.ok(Number.isFinite(battleMesh.meshes[0].vertices[i]));
   diff+=Math.abs(battleMesh.meshes[0].vertices[i]-standMesh.meshes[0].vertices[i]);
  }
  assert.ok(diff>0.01,`race ${race} 抜刀構えで武器位置が変化すること`);
 }
 console.log('Battle stance & weapon grip attach (8 races): PASS');
 console.log(`Live DAT parser checks: ${total} models PASS`);
}
console.log('Path restriction, truncated DAT rejection, read-only handle calls, covers: PASS');
