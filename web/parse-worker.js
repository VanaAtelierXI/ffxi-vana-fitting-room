import {equipmentFX} from './equipment-fx.js';
import {wings} from './wings.js';
import {tone,rankColors} from './color.js';
import {parseDatFile,parseSkeletonDat} from './parser/DatFile.js';
import {parseBattlePoseTracks,evaluatePoseMatrices} from './parser/PoseEvaluator.js';
import {applyOcclusion} from './model-rules.js';
import {preflight} from './safety.js';

self.onmessage=async({data})=>{
 if(data.colorScan){
  try{self.postMessage(await analyzeEquipment(data));}
  catch(e){self.postMessage({error:e.message});}
  return;
 }
 try {
  let bytes=data.skeleton.byteLength;
  preflight(data.skeleton);
  const skeleton=parseSkeletonDat(data.skeleton);
  if(!skeleton?.matrices.length) throw Error('骨格が読み取れません');

  let matrices=skeleton.matrices;
  const pose=data.pose||'stand';
  if(pose==='battle'){
   const motionBuffers=[];
   for(const buf of data.motions||[]){
    bytes+=buf.byteLength;
    if(bytes>64*1024*1024) throw Error('読み込み容量が上限を超えました');
    preflight(buf);
    motionBuffers.push(buf);
   }
   const tracks=motionBuffers.length?parseBattlePoseTracks(motionBuffers,0):null;
   const overrides=new Map();
   const refs=skeleton.references||[];
   if(refs.length>127&&data.weaponGrips){
    for(const [key,handRefIdx] of [['main',127],['sub',126]]){
     const stdIdx=data.weaponGrips[key];
     if(stdIdx==null)continue;
     const grip=refs[stdIdx], hand=refs[handRefIdx];
     if(grip&&hand&&grip.index!==hand.index) overrides.set(grip.index,hand.index);
    }
   }
   matrices=evaluatePoseMatrices(skeleton,tracks,overrides,true);
  }

  let vertices=0,pixels=0;
  const parts=data.parts.map(({path,buffer,wingRace,slot,model,race})=>{
   bytes+=buffer.byteLength;
   if(bytes>64*1024*1024) throw Error('読み込み容量が上限を超えました');
   preflight(buffer);
   const parsed=parseDatFile(buffer,matrices);
   const fx=equipmentFX(buffer,parsed,skeleton,matrices,slot,model,race,pose==='battle');
   if(wingRace)wings(buffer,parsed,skeleton,matrices,wingRace);
   for(const m of parsed.meshes){
    vertices+=m.vertices.length/3;
    if(vertices>300000 || !m.vertices.every(Number.isFinite)) throw Error('頂点データが範囲外です');
   }
   for(const t of parsed.textures) pixels+=t.width*t.height;
   if(pixels>16*1024*1024) throw Error('画像容量が上限を超えました');
   return {path,fx,meshes:parsed.meshes,textures:parsed.textures};
  });

  // 頭装備と髪・顔、袖と手首、ブーツとすね・裾の重なりを隠蔽
  const occluded=applyOcclusion(parts);
  self.postMessage({parts,vertices,occluded,pose});
 } catch(e) {self.postMessage({error:e.message});}
};

// A dedicated instance of this worker owns the offscreen renderer.
// The normal pose worker never creates a second WebGL context.
let studio;
async function analyzeEquipment(data){
 if(data.skeleton){
  preflight(data.skeleton);
  const matrices=parseSkeletonDat(data.skeleton)?.matrices;
  if(!matrices?.length)throw Error('骨格を取得できません');
  const T=await import('./vendor/three.module.js');
  const size=data.match?128:96, canvas=new OffscreenCanvas(size,size);
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false});
  renderer.setClearColor(0,0);
  const scene=new T.Scene(), camera=new T.OrthographicCamera();
  studio={T,matrices,size,renderer,scene,camera,pixels:new Uint8Array(size*size*4)};
  return {ready:true};
 }
 const {T,matrices,size,renderer,scene,camera,pixels}=studio;
 preflight(data.buffer);
 let part=parseDatFile(data.buffer,matrices);
 if(data.baseSlot){
  (studio.outfit??={})[data.baseSlot]=part;
  return {ok:true};
 }
 if(data.replaceSlot){
  const parts=[studio.face,...[2,3,4,5,6].map(slot=>
   slot===data.replaceSlot?part:studio.outfit[slot])].filter(Boolean).map(p=>({...p}));
  applyOcclusion(parts);
  part={meshes:[],textures:[]};
  for(const p of parts){
   const start=part.textures.length;
   part.textures.push(...p.textures);
   for(const mesh of p.meshes)part.meshes.push({...mesh,materialIndex:start+mesh.materialIndex});
  }
 }
 if(!part.meshes.length||!part.textures.length)return {tags:[],empty:true};
 // Mask the inside of headgear with the visible face after hair occlusion.
 const head=data.region===2;
 if(data.face)studio.face=part;
 let mask=[];
 if(head&&studio.face){
  const face={meshes:studio.face.meshes.slice()};
  applyOcclusion([face,part]);
  mask=face.meshes;
 }
 const group=new T.Group(), textures=new Map();
 group.rotation.set(Math.PI,Math.PI/2,0);
 scene.add(group);
 try{
  let vertices=0;
  for(const mesh of [...mask,...part.meshes]){
   vertices+=mesh.vertices.length/3;
   if(vertices>300000||!mesh.vertices.every(Number.isFinite))throw Error('Invalid mesh');
   const occluder=mask.includes(mesh);
   const tex=(occluder?studio.face:part).textures[mesh.materialIndex];
   if(!tex)continue;
   if(!textures.has(tex)){
    const map=new T.DataTexture(new Uint8Array(tex.rgba),tex.width,tex.height,T.RGBAFormat);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.magFilter=map.minFilter=T.LinearFilter;
    map.needsUpdate=true;
    textures.set(tex,map);
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(mesh.vertices,3));
   geo.setAttribute('uv',new T.BufferAttribute(mesh.uvs,2));
   const obj=new T.Mesh(geo,new T.MeshBasicMaterial({map:textures.get(tex),side:T.DoubleSide,alphaTest:.06,colorWrite:!occluder}));
   obj.renderOrder=occluder?-1:0;
   group.add(obj);
  }
  const bounds=new T.Box3().setFromObject(group);
  const center=bounds.getCenter(new T.Vector3()),span=bounds.getSize(new T.Vector3());
  const radius=Math.max(span.x,span.y,span.z)*.52;
  if(!Number.isFinite(radius)||radius<=0)throw Error('No textured geometry');
  if(data.match){
   if(data.measure){
    if(!studio.bounds)studio.bounds=new T.Box3();
    studio.bounds.union(bounds);
    return {ok:true};
   }
   const view=new T.PerspectiveCamera(40,1,.001,100);
   const box=studio.bounds,origin=box.getCenter(new T.Vector3()),r=(box.max.y-box.min.y)*1.84;
   const views=[];
   if(data.crop){
    const [scale,cy]=data.crop;
    view.setViewOffset(128*scale,128*scale,64*scale-64,cy*scale-64,128,128);
   }
   for(const yaw of data.angles??[data.angle]){
    view.position.set(origin.x+Math.sin(yaw)*r,origin.y+r*((data.replaceSlot||data.angles?.length===3)?.035:.06),origin.z+Math.cos(yaw)*r);
    view.lookAt(origin);
    renderer.render(scene,view);
    const gl=renderer.getContext();
    gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.isContextLost())throw Error('WebGL context lost');
    const samples=[];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
     const i=((127-y)*128+x)*4;
     if(pixels[i+3]>128)samples.push(x,y,pixels[i],pixels[i+1],pixels[i+2]);
    }
    views.push(new Uint8Array(samples));
   }
   return data.angles?{views}:{samples:views[0]};
  }
  Object.assign(camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:radius*.01,far:radius*8});
  camera.updateProjectionMatrix();
  const gl=renderer.getContext(), counts=new Uint32Array(15);
  let total=0;
  for(const [x,z] of [[0,1],[0,-1],[1,0],[-1,0]]){
   camera.position.set(center.x+x*radius*4,center.y,center.z+z*radius*4);
   camera.lookAt(center);
   renderer.render(scene,camera);
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.isContextLost())throw Error('WebGL context lost');
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]<16)continue;
    counts[tone(pixels[i],pixels[i+1],pixels[i+2])]++;
    total++;
   }
  }
  if(!total)throw Error('No visible pixels');
  return {tags:rankColors(counts,total),total};
 }finally{
  scene.remove(group);
  for(const m of group.children){m.geometry.dispose();m.material.dispose();}
  for(const map of textures.values())map.dispose();
 }
}
