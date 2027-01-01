import {photoMatch} from './photo-match.js';
import {drawDat} from './draw-dat.js';
import {addFX} from './pulse.js';
import {studio} from './studio.js';
import {manualColors} from './manual-colors.js';
import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {models,faces} from './catalog.js';
import {SKELETON_PATHS} from './parser/SkeletonParser.js';
import {readDat,checkPath,MAX_FILE} from './safety.js';
import {tables,unpack,collect,resolveEquipment,validSnapshot} from './equipment.js';
import {orderedItems,installEquipment,searchableItems,searchItems,WEAPON_TYPES,WEAPON_TYPE_NAMES} from './item-search.js';
import {info,coveredSlots} from './model-rules.js';
import {getBattleMotionPaths} from './battle-motions.js';
import {token} from './session.js';
const $=id=>document.getElementById(id);
const settingsButton=$('settings-toggle');
function showSettings(open){
 $('game-data').hidden=!open;
 settingsButton.textContent=open?tr('閉じる'):tr('初期設定');
 settingsButton.setAttribute('aria-expanded',String(open));
}
settingsButton.onclick=()=>showSettings($('game-data').hidden);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!document.querySelector('dialog[open]')&&!$('game-data').hidden){
  showSettings(false);
  settingsButton.focus();
 }
});
const themePicker=document.getElementById('theme');
const themeDots=document.querySelectorAll('#theme-dots button');
for(const dot of themeDots)dot.onclick=()=>{
 themePicker.value=dot.value;
 themePicker.dispatchEvent(new Event('change'));
};
function applyTheme(value){
 const theme=['blue','white','black'].includes(value)?value:'blue';
 themePicker.value=theme;
 for(const dot of themeDots)dot.setAttribute('aria-pressed',String(dot.value===theme));
 document.documentElement.dataset.theme=theme;
}
let savedTheme;
try{savedTheme=localStorage.getItem('fitting-theme');}catch{}
applyTheme(savedTheme);
themePicker.addEventListener('change',()=>{
 applyTheme(themePicker.value);
 try{localStorage.setItem('fitting-theme',themePicker.value);}catch{}
});

const fxMode=$('fx-mode');
let updates=[];
try{fxMode.value=localStorage.getItem('room-fx')||(matchMedia('(prefers-reduced-motion: reduce)').matches?'still':'motion');}catch{}
fxMode.onchange=()=>{
 try{localStorage.setItem('room-fx',fxMode.value);}catch{}
 load();
};
const translations={
 "装備エフェクト":"Equipment effects","アニメーション":"Animated","静止":"Static","非表示":"Off",
 "テーマ":"Theme",
 "手動補正の管理":"Manage manual colors", "右クリックで色を補正":"Right-click to edit colors",
 "すべて解除":"Reset all", "自動判定に戻す":"Use automatic colors", "キャンセル":"Cancel", "保存":"Save",
 "外観未対応の装備":"Unresolved equipment",
 "試着できる外観が特定できないため、検索結果には含めていません。":"These items are excluded from search because their appearance is unknown.",
 "装備の色":"Equipment colors",
 "装備データ管理":"Equipment data",
 "装備データを更新":"Update equipment",
 "FFXI 試着室": "FFXI Vana Fitting Room",
 "ゲームファイルを変更・外部送信しません。コーデはこの端末に保存します。": "Game files stay on your PC and remain unchanged. Outfits are saved on this device.",
 "初期設定": "Settings",
 "試着終了": "Exit",
 "ゲームデータ": "Game data",
 "このPCのFF11に自動接続しています…": "Looking for FFXI…",
 "FF11フォルダーを選択": "Choose FFXI folder",
 "通常の選択で拒否された場合は下の方法を使えます。": "If folder access is blocked, use the option below.",
 "ファイル選択で開く": "Select files from a folder",
 "装備カラー解析": "Equipment color scan",
 "接続待ち": "Waiting for connection",
 "一時停止": "Pause",
 "色を再解析（この種族）": "Rescan colors (this race)",
 "装備を前後左右から描画します。色検索は解析済みの外観が対象です。自動接続時は結果をこの端末に保存します。FFXI更新後は「装備データを更新」を押してください。": "Each piece is rendered from four angles. Color filters use scanned models. Automatic connections cache results on this device. Use Update equipment after patching FFXI.",
 "キャラクター": "Character",
 "種族": "Race",
 "顔": "Face",
 "ポーズ": "Pose",
 "抜刀構え（静止）": "Battle stance",
 "立ちポーズ（静止）": "Standing",
 "コーディネート": "Outfit",
 "保存済みコーデ（最大10件）": "Saved outfits (up to 10)",
 "今のコーデを保存": "Save outfit",
 "標準に戻す": "Reset",
 "装備を探す": "Find gear",
 "日本語・英語の装備名": "Japanese or English name",
 "部位": "Slot",
 "すべての部位": "All slots",
 "武器種別": "Weapon type",
 "すべての武器種": "All weapon types",
 "すべて含む": "All selected colors",
 "いずれかを含む": "Any selected color",
 "主色のみ": "Primary color",
 "色を解除": "Clear",
 "3D色解析 ・ 接続待ち": "3D colors · Waiting",
 "コーデの移行":"Transfer outfits",
 "書き出す":"Export",
 "読み込む":"Import",
 "同名装備をまとめる": "Group variants",
 "種族と装備を組み合わせて、": "Choose a character and gear",
 "自分だけのコーディネートを。": "to create your outfit.",
 "ドラッグ：回転 ／ ホイール：拡大 ／ 右ドラッグ：移動": "Drag to rotate · Scroll to zoom · Right-drag to pan",
 "立ちポーズに切替": "Stand",
 "全身を表示": "Fit view",
 "ゲームフォルダーを選択すると表示します。": "Select a game folder to begin.",
 "静止ポーズ表示です。頭装備による髪・顔の隠蔽、一体型装備の部位抑制、武器に応じた抜刀構えに対応しています。": "Static preview. Headgear can hide hair or faces. Full-body gear hides covered slots. Battle poses vary by weapon.",
 "コーデ名": "Outfit name",
 "例：暗黒・両手鎌コーデ": "e.g. Dark Knight",
 "保存済みコーデ一覧": "Saved outfits",
 "例：ノーブル、FUコート、コリブリサイズ": "e.g. Noble, Cyclas",
 "アイコンの色": "Equipment colors",
 "色の条件": "Color matching",
 "解析済みの装備から色を検索します。初期設定で一時停止・再解析できます。": "Only scanned gear is included. Pause or rescan in Settings.",
 "同じ部位の強化段階をまとめます。再クリックで外す。×数字で次の装備を試着": "Group upgrades by slot. Click again to unequip. Use the count button to cycle variants.",
 "検索結果": "Results",
 "装備一覧のページ": "Result pages",
 "ヒューム男性": "Hume M",
 "ヒューム女性": "Hume F",
 "エルヴァーン男性": "Elvaan M",
 "エルヴァーン女性": "Elvaan F",
 "タルタル男性": "Tarutaru M",
 "タルタル女性": "Tarutaru F",
 "ミスラ": "Mithra",
 "ガルカ": "Galka",
 "頭": "Head",
 "胴": "Body",
 "両手": "Hands",
 "両脚": "Legs",
 "両足": "Feet",
 "メイン武器": "Main hand",
 "サブ武器・盾": "Off hand / Shield",
 "メイン": "Main",
 "サブ": "Sub",
 "抜刀構え": "Battle",
 "立ちポーズ": "Standing",
 "抜刀構えに切替": "Battle stance",
 "閉じる": "Close",
 "装備なし": "None",
 "標準（装備なし）": "Default",
 "保存済みの外観（名称なし）": "Saved appearance",
 "（一体型装備で非表示）": "Hidden by full-body gear",
 "黒": "Black",
 "灰": "Gray", "紺":"Navy", "金":"Gold", "銀":"Silver",
 "白": "White",
 "赤": "Red",
 "橙": "Orange",
 "黄": "Yellow",
 "緑": "Green",
 "水色": "Cyan",
 "青": "Blue",
 "紫": "Purple",
 "桃": "Pink",
 "茶": "Brown",
 "格闘": "Hand-to-hand",
 "短剣": "Dagger",
 "片手剣": "Sword",
 "両手剣": "Great sword",
 "片手斧": "Axe",
 "両手斧": "Great axe",
 "両手鎌": "Scythe",
 "両手槍": "Polearm",
 "片手刀": "Katana",
 "両手刀": "Great katana",
 "片手棍": "Club",
 "両手棍": "Staff",
 "盾": "Shield",
 "先頭ページ": "First page",
 "前のページ": "Previous page",
 "次のページ": "Next page",
 "最終ページ": "Last page",
 "ページ番号を入力して移動": "Enter a page number",
 "ページ": " (page)",
 "移動するページ番号（1～": "Go to page (1–",
 " の整数を入力してください。": " only.",
 "1～": "Enter 1–",
 "3D色": "3D colors · ",
 "再開": "Resume",
 "解析完了": "Complete",
 "解析中": "Scanning",
 "解析停止（初期設定から再試行）": "Stopped. Retry in Settings.",
 "色データなし": "No color data",
 "3D色未取得": "Not scanned",
 "解析済みに該当なし": "No scanned matches",
 "該当なし": "No matches",
 " ・ 色データなし ": " · No color data ",
 " ・ 失敗 ": " · Failed ",
 " ・ 保存不可": " · Cache unavailable",
 " ・ 今回のみ": " · Session only",
 "件": " results",
 "（元の": " (of ",
 "件）": ")",
 "保存済みコーデ 1": "Saved outfit 1",
 "コーデ": "Outfit",
 "まだ保存されたコーデはありません。": "No saved outfits yet.",
 "このコーデは読み込めませんでした。": "Could not load this outfit.",
 "削除": "Delete",
 "削除できませんでした。": "Could not delete.",
 "保存できませんでした。保存領域をご確認ください。": "Save failed. Check browser storage settings.",
 "自動接続できませんでした。": "Automatic connection failed.",
 "読み込み中…": "Loading…",
 "ゲームデータを読み込んでいます…": "Loading game data…",
 "この組み合わせは表示できませんでした": "Unable to display this combination",
 "試着室を終了しました。このタブを閉じてください。": "Fitting room closed. You can close this tab.",
 "3D描画が停止しました。ページを開き直してください。": "Rendering stopped. Reopen the page.",
 "FF11を自動検出できませんでした。別のフォルダーを指定してください。": "FFXI not found. Select the game folder in Settings.",
 "接続を初期化できません。Start.vbsから起動し直してください。": "Restart the local launcher.",
 "ROMフォルダーの1つ上にあるFF11フォルダーを選んでください。": "Select the FFXI folder containing ROM.",
 "このブラウザーでは下の「別の方法」をお使いください。": "Use the file selection option below."
};
let english=!navigator.language.startsWith('ja');
try{english=(localStorage.getItem('fitting-language')|| (english?'en':'ja'))==='en';}catch{}
const tr=s=>english?(translations[s]??s):s;
const itemName=i=>english&&i.en?i.en:i.name;
const original=[];
const tree=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
while(tree.nextNode()){
 const node=tree.currentNode, key=node.data.trim();
 if(Object.hasOwn(translations,key))original.push(()=>node.data=tr(key));
}
for(const el of document.querySelectorAll('[placeholder],[aria-label],[title]')){
 for(const attr of ['placeholder','aria-label','title']){
  const key=el.getAttribute(attr);
  if(key)original.push(()=>el.setAttribute(attr,tr(key)));
 }
}
function localizePage(){
 document.documentElement.lang=english?'en':'ja';
 original.forEach(update=>update());
 $('language').textContent=english?'日本語':'English';
 $('language').lang=english?'ja':'en';
}
localizePage();
const raceNames=['ヒューム男性','ヒューム女性','エルヴァーン男性','エルヴァーン女性','タルタル男性','タルタル女性','ミスラ','ガルカ'];
const slotNames={2:'頭',3:'胴',4:'両手',5:'両脚',6:'両足',7:'メイン武器',8:'サブ武器・盾'};
const poseNames={battle:'抜刀構え',stand:'立ちポーズ'};
let reader=null, generation=0, activeWorker=null, selected={race:'1',face:0,pose:'battle',slots:{},items:{}};
let group=null, lastRace=null;
const selects={}, slotLabels={};
function option(select,label,value){select.add(new Option(label,String(value)));}
raceNames.forEach((n,i)=>option($('race'),tr(n),i+1));
for(const [id,label] of Object.entries(slotNames)){
 const l=document.createElement('label');
 const title=document.createElement('span');title.textContent=id==='7'?tr('メイン'):id==='8'?tr('サブ'):tr(label);
 const note=document.createElement('span');note.className='slot-note';
 const s=document.createElement('select');s.id=`slot-${id}`;s.setAttribute('aria-label',title.textContent);
 l.append(title,note,s);$('slots').append(l);selects[id]=s;slotLabels[id]={label:l,note};
 s.onchange=()=>{
  const item=searchableItems.find(i=>i.slot===+id&&String(i.id)===s.value);
  selected.items[id]=item?.id??null;selected.slots[id]=item?.model??(+id>=7?'':'0');rebuild();load();
 };
}
function syncPoseUi(){
 $('pose').value=selected.pose;
 $('toggle-pose').textContent=selected.pose==='battle'?tr('立ちポーズに切替'):tr('抜刀構えに切替');
}
function rebuild(keepPage=false){
 $('race').value=selected.race;$('face').replaceChildren();
 faces[selected.race].forEach((f,i)=>option($('face'),f.name,i));$('face').value=String(selected.face);
 syncPoseUi();
 for(const [id,s] of Object.entries(selects)){
  s.replaceChildren();
  option(s,+id>=7?tr('装備なし'):tr('標準（装備なし）'),'');
  const choices=orderedItems(english).filter(i=>i.slot===+id&&Object.hasOwn(models[`${selected.race}:${id}`]||{},i.model));
  const options=document.createDocumentFragment();
  for(const i of choices)options.append(new Option(itemName(i),String(i.id)));
  s.append(options);
  const wanted=selected.slots[id]??(+id>=7?'':'0');
  const match=choices.find(i=>i.id===selected.items?.[id]&&i.model===wanted)??choices.find(i=>i.model===wanted);
  selected.items??={};
  if(wanted===''||wanted==='0'){s.value='';selected.items[id]=null;}
  else if(match){s.value=String(match.id);selected.items[id]=match.id;}
  else {option(s,tr('保存済みの外観（名称なし）'),'legacy');s.value='legacy';selected.items[id]=null;}
  selected.slots[id]=wanted;
 }
 const covered=coveredSlots(selected,searchableItems);
 for(const [id,ui] of Object.entries(slotLabels)){
  const isCovered=covered.has(+id);
  ui.label.classList.toggle('slot-covered',isCovered);
  ui.note.textContent=isCovered?tr('（一体型装備で非表示）'):'';
 }
 setupAnalysis();
 renderResults(keepPage?page:0);
}
let catalog=null,updating=false;
const idCount=list=>new Set(list.map(i=>i.id)).size;
const requestLocal=async path=>{
 const response=await fetch('/api/'+path,{headers:{'X-Fitting-Token':token}});
 if(!response.ok)throw Error('Local data unavailable');
 return response;
};
const readStamp=async()=>(await (await requestLocal('status')).json()).signature;
function catalogStatus(){
 const c=catalog, en=english;
 $('equipment-refresh').disabled=!c||updating;
 $('equipment-progress').hidden=!updating;
 if(!c)return;
 const s=c.saved;
 const notice=c.failed?(en?'Update failed. Previous data retained.':'更新失敗。前のデータを維持しました。'):
  updating?(en?'Checking equipment…':'装備を確認中…'):
  c.manual?(en?'Selected folder · session only':'手動選択・今回のみ'):
  !s?(en?'Run the first equipment check':'初回の装備確認ができます'):
  c.stamp!==s.stamp?(en?'Game data changed. Check equipment.':'ゲームデータに変更あり。更新してください。'):
  (en?'No table changes detected':'確認済み（装備表の変更なし）');
 settingsButton.classList.toggle('changed',!!(c.failed||(!c.manual&&(!s||c.stamp!==s.stamp))));
 const lines=[notice,(en?'Registered IDs ':'登録装備 ')+idCount(searchableItems).toLocaleString()];
 if(s){
  const date=new Date(s.date).toLocaleString(en?'en-US':'ja-JP');
  lines.push((en?'Last scan ':'最終確認 ')+date);
  lines.push(en?'Added '+s.added+' · Estimated '+idCount(s.extra)+' · Unresolved '+s.missing.length:
    '今回追加 '+s.added+' 件 ／ 推定登録 '+idCount(s.extra)+' 件 ／ 未対応 '+s.missing.length+' 件');
 }
 const unresolved=s?.missing||[];
 $('unresolved').hidden=!unresolved.length;
 $('unresolved-list').textContent=unresolved.map(i=>i.id+' · '+tr(slotNames[i.slot])+' · '+itemName(i)).join('\n');
 $('equipment-status').textContent=lines.join('\n');
}
function startCatalog(source,state,file){
 const manual=!!file;
 const c=catalog={source,manual,file,stamp:state?.signature,saved:null,key:manual?null:'ffxi-equipment-v11:'+state.path};
 if(!manual)try{
  for(let race=1;race<=8;race++)localStorage.removeItem('ffxi-3d-colors-v1:'+race+':'+state.path);
  const s=JSON.parse(localStorage.getItem(c.key));
  if(validSnapshot(s))c.saved=s;
 }catch{}
 if(c.saved?.extra||manual)installEquipment(c.saved?.extra);
 if(manual)icons.clear();
 catalogStatus();
 rebuild(true);
}
async function scanEquipment(c){
 const records=new Map(),fresh=new Map();
 const before=c.manual?'':await readStamp();
 if(!c.manual){
  c.stamp=before;
  if(before.split(':').slice(0,6).includes('-'))throw Error('Required tables missing');
  if(c.saved?.stamp===before){
   const revisions=await (await requestLocal('revisions')).json();
   if(before!==await readStamp())throw Error('Update in progress');
   if(c!==catalog||reader!==c.source)return;
   const next={...c.saved,revisions,added:0,date:Date.now()};
   localStorage.setItem(c.key,JSON.stringify(next));
   stopAnalysis();c.saved=next;lastRace=null;rebuild(true);await load();return;
  }
  await readIcons(fresh);
 }
 const sizes=[6144,6656,5632];
 for(let group=0;group<3;group++){
  const pair=[];
  for(let j=0;j<2;j++){
   const index=group*2+j;
   let raw;
   if(c.manual){
    const f=await c.file(tables[index]);
    if(!f||f.size!==sizes[group]*5120)throw Error('Missing table');
    raw=await f.arrayBuffer();
   }else raw=await (await requestLocal('table/'+index)).arrayBuffer();
   if(c!==catalog)throw Error('Source changed');
   pair.push(unpack(new Uint8Array(raw),group,c.manual,j===0?fresh:null));
   $('equipment-progress').value=index+1;
   await new Promise(r=>setTimeout(r,0));
  }
  const rows=collect(group,...pair);
  if(rows.size<1000)throw Error('Incomplete table');
  for(const [id,row] of rows)records.set(id,row);
 }
 if(fresh.size<records.size*.9)throw Error('Incomplete icon data');
 const {extra,missing}=resolveEquipment(records,fresh);
 const revisions=c.manual?{}:await (await requestLocal('revisions')).json();
 if(!c.manual&&before!==await readStamp())throw Error('Update in progress');
 if(c!==catalog||reader!==c.source)return;
 const previous=new Set(c.saved?.extra.map(i=>i.id));
 const added=idCount(extra.filter(i=>!previous.has(i.id)));
 const next={extra,missing,revisions,stamp:before,date:Date.now(),added};
 if(!validSnapshot(next))throw Error('Invalid catalog');
 // One atomic write before replacing the live view. Never touch saved outfits.
 if(c.key)localStorage.setItem(c.key,JSON.stringify(next));
 stopAnalysis();
 c.saved=next;lastRace=null;
 installEquipment(extra);
 icons.clear();
 for(const [k,v] of fresh)icons.set(k,v);
 rebuild(true);
 await load();
}
$('equipment-refresh').onclick=async()=>{
 if(!catalog||updating||reader!==catalog.source)return;
 const c=catalog;
 updating=true;c.failed=false;
 $('equipment-progress').value=0;
 catalogStatus();
 try{await scanEquipment(c);}
 catch(e){c.failed=true;console.warn('Equipment check',e);}
 finally{updating=false;catalogStatus();}
};

const tones=['黒','灰','白','赤','橙','黄','緑','水色','青','紫','桃','茶','紺','金','銀'];
const icons=new Map(), wanted=new Set();
let page=0;
let analysis=null, paused=false;
const modelPath=(i,race=selected.race)=>models[race+':'+i.slot]?.[i.model];
// Keep the original 15 analysis IDs on disk for compatibility.
const filterIds=[0,0,2,3,4,5,6,8,8,9,10,11,8,5,2];
const visibleIds=[...new Set(filterIds)];
function filterTags(tags){
 return tags && [...new Set(tags.map(k=>filterIds[k]))];
}
const automatic=i=>filterTags(analysis?.colors.get(modelPath(i)));
const overrides=manualColors({items:searchableItems,visibleIds,models,automatic,
 language:()=>english,nameOf:itemName,slotOf:i=>tr(slotNames[i.slot]),tone:id=>tr(tones[id]),
 refresh:()=>renderResults(page)});
const modelTags=i=>overrides.get(i)??automatic(i);
function saveAnalysis(a){
 if(!a||!a.dirty||!a.key)return;
 try{
  localStorage.setItem(a.key,JSON.stringify([...a.colors].map(([p,t])=>[p,t,a.revisions[p]||null])));
  a.dirty=0;a.storageError=false;
 }catch{a.storageError=true;}
}
function stopAnalysis(){
 const old=analysis;
 analysis=null;
 if(!old)return;
 saveAnalysis(old);
 old.cancel?.();
 old.worker?.terminate();
}
function showProgress(a){
 if(a!==analysis)return;
 const count=a.colors.size, total=a.paths.size;
 const status=a.error|| (paused?tr('一時停止'):a.done?tr('解析完了'):tr('解析中'));
 const text=tr('3D色')+status+' '+count+' / '+total+' ('+Math.floor(100*count/(total||1))+'%)'+ (a.empty?tr(' ・ 色データなし ')+a.empty:'')+(a.failed?tr(' ・ 失敗 ')+a.failed:'')+
  (a.storageError?tr(' ・ 保存不可'):!a.key?tr(' ・ 今回のみ'):'');
 $('icon-status').textContent=text;
 $('scan-info').textContent=tr(raceNames[+a.race-1])+' ・ '+text;
 $('scan-progress').max=total||1;
 $('scan-progress').value=count;
 $('scan-pause').textContent=paused?tr('再開'):tr('一時停止');
 $('scan-pause').disabled=!!a.error||a.done;
 $('scan-reset').disabled=false;
 for(const b of $('palette').children)b.disabled=false;
}
function askColorWorker(a,field,buffer){
 return new Promise((resolve,reject)=>{
  const w=a.worker;
  const finish=(error,result)=>{
   clearTimeout(timer);a.cancel=null;
   w.onmessage=w.onerror=null;
   if(error)reject(error);else resolve(result);
  };
  const timer=setTimeout(()=>finish(Error('timeout')),15000);
  a.cancel=()=>finish(Error('cancel'));
  w.onmessage=({data})=>finish(data.error?Error(data.error):null,data);
  w.onerror=()=>finish(Error('worker'));
  w.postMessage({colorScan:true,[field]:buffer},[buffer]);
 });
}
function prioritize(a,items){
 if(!a||a.done)return;
 const priority=[];
 for(const item of items){
  const path=modelPath(item);
  if(a.pending.delete(path))priority.push(path);
 }
 if(priority.length)a.pending=new Set([...priority,...a.pending]);
}
async function runAnalysis(a){
 if(!a||a.running||a.done||a.error||paused)return;
 a.running=true;
 try{
  if(a.pending.size&&!a.worker){
   const skeleton=await a.reader(SKELETON_PATHS[a.race]);
   if(a!==analysis)return;
   a.worker=new Worker('./parse-worker.js',{type:'module'});
   const init=await askColorWorker(a,'skeleton',skeleton);
   if(!init.ready)throw Error('worker');
  }
  while(a===analysis&&!paused&&!matching&&a.pending.size){
   if(document.hidden||updating||a.colors.size%8===7){
    await new Promise(resolve=>setTimeout(resolve,document.hidden?500:updating?150:16));
    if(a!==analysis||paused)break;
    if(document.hidden||updating)continue;
   }
   const path=a.pending.values().next().value;
   a.pending.delete(path);
   try{
    const buf=await a.reader(path);
    if(a!==analysis)return;
    const result=await askColorWorker(a,'buffer',buf);
    if(a!==analysis)return;
    if(result.empty)a.empty++;
    else if(!result.tags?.length)throw Error('No tags');
    a.colors.set(path,result.tags);a.dirty++;
    a.consecutive=0;
   }catch(e){
    if(a!==analysis)return;
    a.failed++;
    if(++a.consecutive>=10||['timeout','worker','WebGL context lost'].includes(e.message))throw e;
   }
   if(a.dirty>=100)saveAnalysis(a);
   if(performance.now()-a.updated>1200){
    a.updated=performance.now();showProgress(a);
    if(wanted.size)renderResults(page);
    else for(const b of $('results').querySelectorAll('.result'))updateColorTitle(b);
   }
  }
  a.done=!a.pending.size;
 }catch(e){
  if(a!==analysis)return;
  a.error=tr('解析停止（初期設定から再試行）');
  console.warn('3D color scan',e);
 }finally{
  a.running=false;
  if(a===analysis){
   if(a.done||a.error){a.worker?.terminate();a.worker=null;}
   saveAnalysis(a);showProgress(a);renderResults(page);
  }
 }
}
function setupAnalysis(force=false){
 if(!reader)return;
 const race=selected.race;
 if(!force&&analysis?.reader===reader&&analysis.race===race)return;
 stopAnalysis();
 const paths=new Set(searchableItems.map(i=>modelPath(i,race)).filter(Boolean));
 const revisions=catalog?.saved?.revisions||{};
 const key=reader.cacheSource?'ffxi-3d-colors-v2:'+race+':'+reader.cacheSource:null;
 const colors=new Map();
 if(key&&!force)try{
  for(const [path,tags,revision] of JSON.parse(localStorage.getItem(key)||'[]')){
   if(revision===(revisions[path]||null)&&paths.has(path)&&Array.isArray(tags)&&tags.length<=3&&tags.every(k=>Number.isInteger(k)&&tr(tones[k])))colors.set(path,tags);
  }
 }catch{}
 const a=analysis={reader,race,key,paths,colors,revisions,pending:new Set([...paths].filter(p=>!colors.has(p))),
  empty:[...colors.values()].filter(t=>!t.length).length,failed:0,consecutive:0,updated:0,dirty:force?1:0};
 saveAnalysis(a);showProgress(a);
 setTimeout(()=>{if(a===analysis)runAnalysis(a);},200);
}
$('scan-pause').onclick=()=>{
 paused=!paused;showProgress(analysis);
 if(!paused)runAnalysis(analysis);
};
$('scan-reset').onclick=()=>{
 paused=false;setupAnalysis(true);renderResults(page);
};
window.addEventListener('pagehide',()=>saveAnalysis(analysis));
function iconImage(bytes){
 const image=new ImageData(32,32);
 for(let i=0;i<1024;i++){
  const p=bytes[1024+(i^992)]*4;
  image.data.set([bytes[p+2],bytes[p+1],bytes[p],bytes[p+3]*2],4*i);
 }
 return image;
}
visibleIds.forEach(k=>{
 const name=tones[k];
 const b=document.createElement('button');
 b.title=tr(name);b.setAttribute('aria-label',tr(name));b.setAttribute('aria-pressed','false');b.disabled=true;
 b.onclick=()=>{
  if(wanted.has(k))wanted.delete(k);else wanted.add(k);
  b.setAttribute('aria-pressed',String(wanted.has(k)));renderResults();
 };
 $('palette').append(b);
});
$('reset-colors').onclick=()=>{
 wanted.clear();
 for(const b of $('palette').children)b.setAttribute('aria-pressed','false');
 renderResults();
};
$('match').onchange=()=>renderResults();
function renderPages(total){
 const nav=$('pages'),current=page+1;
 nav.hidden=total===1;
 nav.dataset.position=current+'/'+total;
 nav.replaceChildren();
 if(nav.hidden)return;
 function add(text,label,target){
  const b=document.createElement('button');
  b.type='button';b.textContent=text;b.title=label;b.setAttribute('aria-label',tr(label));
  if(target===null){
   b.onclick=()=>{
    const value=prompt(tr('移動するページ番号（1～')+total+'）',String(current));
    if(value===null)return;
    const n=Number(value.normalize('NFKC').trim());
    if(Number.isInteger(n)&&n>=1&&n<=total)renderResults(n-1);
    else alert(tr('1～')+total+tr(' の整数を入力してください。'));
   };
  }else{
   if(text===String(current))b.setAttribute('aria-current','page');
   b.disabled=target===current||target<1||target>total;
   b.onclick=()=>renderResults(target-1);
  }
  nav.append(b);
 }
 add('|‹',tr('先頭ページ'),1);
 add('‹',tr('前のページ'),current-1);
 const nums=new Set([1,total,current]);
 if(total<=7){
  for(let n=1;n<=total;n++)nums.add(n);
 }else if(current<=4||current>=total-3){
  for(let i=0;i<5;i++)nums.add(current<=4?1+i:total-i);
 }else{
  nums.add(current-1);nums.add(current+1);
 }
 let last=0;
 for(const n of [...nums].sort((a,b)=>a-b)){
  if(n-last>1)add('…',tr('ページ番号を入力して移動'),null);
  add(String(n),n+tr('ページ'),n);
  last=n;
 }
 add('›',tr('次のページ'),current+1);
 add('›|',tr('最終ページ'),total);
}
async function readIcons(target){
 const data=new Uint8Array(await (await requestLocal('icons')).arrayBuffer());
 if(!data.length||data.length%2050)throw Error('Icon data unavailable');
 for(let i=0;i<data.length;i+=2050){
  target.set(data[i]+256*data[i+1],{bytes:data.subarray(i+2,i+2050)});
 }
}
async function initIcons(c,initial=c.saved){
 const temp=new Map();
 try{
  await readIcons(temp);
  if(c!==catalog||c.saved!==initial)return;
  for(const [id,icon] of temp)icons.set(id,icon);
  renderResults(page);
 }catch{console.warn('No icons');}
}
const groupNames=$('group-names');
const groupKey='ffxi-fitting-group-names-v1';
try{groupNames.checked=localStorage.getItem(groupKey)==='1';}catch{}
groupNames.onchange=()=>{
 try{localStorage.setItem(groupKey,groupNames.checked?'1':'0');}catch{}
 renderResults();
};
function groupResults(items){
 const groups=new Map();
 for(const item of items){
  const base=item.name.normalize('NFKC').trim().replace(/\s*\+\d+$/,'');
  const key=item.slot+':'+base;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 return Array.from(groups.values());
}
function updateColorTitle(button){
 if(button.classList.contains('corrected'))return;
 const tags=filterTags(analysis?.colors.get(button.dataset.model));
 button.title=button.getAttribute('aria-label')+'  /  '+(tags?.length?'3D：'+tags.map(k=>tr(tones[k])).join('・'):tags?tr('色データなし'):tr('3D色未取得'));
}
function renderResults(requested=0){
 const query=$('search').value.trim(), slot=$('search-slot').value, wtype=$('search-weapon').value, list=$('results');
 const mode=$('match').selectedIndex, colors=[...wanted];
 const candidates=searchItems(query,selected.race,models,slot,wtype,english);
 if(query||slot||wtype)prioritize(analysis,candidates);
 const matches=candidates.filter(item=>{
  if(!colors.length)return true;
  const tags=modelTags(item)||[];
  if(mode===2)return wanted.has(tags[0]);
  return mode===0?colors.every(c=>tags.includes(c)):colors.some(c=>tags.includes(c));
 });
 const found=groupNames.checked?groupResults(matches):matches;
 const pages=Math.max(1,Math.ceil(found.length/60));
 const keep=Number.isInteger(requested);
 page=Math.max(0,Math.min(pages-1,keep?requested:0));
 const scroll=keep&&requested===page&&$('pages').dataset.position===String(page+1)+'/'+pages?list.scrollTop:0;
 list.replaceChildren();
 $('result-count').textContent=found.length?found.length+tr('件')+(groupNames.checked?tr('（元の')+matches.length+tr('件）'):''):wanted.size&&analysis&&!analysis.done?tr('解析済みに該当なし'):tr('該当なし');
 renderPages(pages);
 const rows=found.slice(page*60,page*60+60);
 prioritize(analysis,rows.flat());
 for(const row of rows){
  const variants=Array.isArray(row)?row:[row];
  const index=variants.findIndex(v=>selected.items[v.slot]===v.id);
  const item=variants[Math.max(0,index)];
  const next=variants[(index+1)%variants.length];
  const icon=icons.get(item.id);
  const button=document.createElement('button');button.className='result';button.type='button';
  button.setAttribute('aria-pressed',String(selected.items[item.slot]===item.id));
  const wlabel=item.wtype&&WEAPON_TYPE_NAMES[item.wtype]?`（${tr(WEAPON_TYPE_NAMES[item.wtype])}）`:'';
  const label=document.createElement('span');
  label.textContent=itemName(item);
  button.append(label);
  button.title=`${itemName(item)} · ${tr(slotNames[item.slot])}${wlabel}`;
  if(item.appearanceHint)button.title+=english?' / Estimated appearance':'  /  外観推定：'+item.appearanceHint;
  const applyItem=choice=>{
   selected.slots[item.slot]=choice?.model??(item.slot>=7?'':'0');
   selected.items[item.slot]=choice?.id??null;
   rebuild(true);load();
  };
  button.onclick=()=>applyItem(index>=0?null:item);
  if(index>=0)button.title+=english?' · Click to unequip':' · もう一度押すと外す';
  if(variants.length>1){
   const group=document.createElement('div'),badge=document.createElement('button');
   group.className='variant-row';
   badge.type='button';badge.className='variant-next';
   badge.textContent='×'+variants.length;
   badge.title=(english?'Try on next: ':'次を試着 → ')+itemName(next);
   badge.setAttribute('aria-label',badge.title);
   badge.onclick=()=>applyItem(next);
   button.title+='\n'+variants.map(v=>itemName(v)).join(' / ');
   group.append(button,badge);list.append(group);
  }else list.append(button);
  button.setAttribute('aria-label',button.title);
  if(icon){
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=32;
   canvas.getContext('2d').putImageData(iconImage(icon.bytes),0,0);
   button.prepend(canvas);
 
  }
  button.dataset.model=modelPath(item);
  const correction=overrides.get(item);
  if(correction){
   button.classList.add('corrected');
   button.title+=(english?' / Manual: ':' / 手動補正：')+correction.map(k=>tr(tones[k])).join('・');
   button.setAttribute('aria-label',button.title);
  }
  button.oncontextmenu=e=>{e.preventDefault();overrides.edit(item);};
  button.onkeydown=e=>{
   if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){
    e.preventDefault();overrides.edit(item);
   }
  };
  updateColorTitle(button);

 }
 list.scrollTop=scroll;
}
for(const [id,label] of Object.entries(slotNames))option($('search-slot'),tr(label),id);
for(const [id,label] of WEAPON_TYPES)option($('search-weapon'),tr(label),id);
$('search').oninput=renderResults;
$('search-slot').onchange=()=>{if($('search-slot').value&&+$('search-slot').value<7)$('search-weapon').value='';renderResults();};
$('search-weapon').onchange=()=>{if($('search-weapon').value&&$('search-slot').value&&+$('search-slot').value<7)$('search-slot').value='';renderResults();};
function say(text){
 if(english&&/[ぁ-龥]/.test(text))text='Unable to load this data. Check the game folder and try again.';
$('status').textContent=text;}
$('race').onchange=()=>{selected={race:$('race').value,face:0,pose:selected.pose,slots:{},items:{}};rebuild();load();};
$('face').onchange=()=>{selected.face=+$('face').value;load();};
$('pose').onchange=()=>{selected.pose=$('pose').value==='stand'?'stand':'battle';syncPoseUi();load();};
$('toggle-pose').onclick=()=>{selected.pose=selected.pose==='battle'?'stand':'battle';syncPoseUi();load();};
$('reset').onclick=()=>{selected.face=0;selected.slots={};selected.items={};rebuild();load();};
const PRESETS_KEY='ffxi-fitting-presets-v1', LEGACY_KEY='ffxi-fitting-v1', MAX_PRESETS=10;
function validateSaved(v){
 if(!v||!Object.hasOwn(faces,v.race)||!Number.isInteger(v.face)||!faces[v.race][v.face]||!v.slots)return null;
 const slots={};
 for(const id of Object.keys(slotNames)){
  const value=String(v.slots[id]??'');
  if(value===''&&+id>=7)slots[id]='';
  else if(Object.hasOwn(models[`${v.race}:${id}`]||{},value)) slots[id]=value;
  else return null;
 }
 const pose=v.pose==='stand'?'stand':'battle';
 return {race:String(v.race),face:v.face,pose,slots,items:v.items&&typeof v.items==='object'?{...v.items}:{}};
}
function loadPresets(){
 try{
  const raw=localStorage.getItem(PRESETS_KEY);
  if(raw){
   const arr=JSON.parse(raw);
   if(Array.isArray(arr))return arr.filter(p=>p&&typeof p.name==='string'&&validateSaved(p.data)).slice(0,MAX_PRESETS);
  }
  const legacy=validateSaved(JSON.parse(localStorage.getItem(LEGACY_KEY)||'null'));
  if(legacy){
   const migrated=[{id:String(Date.now()),name:tr('保存済みコーデ 1'),data:legacy}];
   localStorage.setItem(PRESETS_KEY,JSON.stringify(migrated));
   return migrated;
  }
 }catch{}
 return [];
}
function savePresets(list){
 localStorage.setItem(PRESETS_KEY,JSON.stringify(list.slice(0,MAX_PRESETS)));
}
$('export-presets').onclick=()=>{
 const outfits=loadPresets(), result=$('transfer-result');
 if(!outfits.length){result.textContent=tr('まだ保存されたコーデはありません。');return;}
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify({format:'vana-outfits-1',outfits})],{type:'application/json'}));
 link.download='Vana-Outfits.json';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
$('import-presets').onclick=()=>$('outfit-file').click();
$('outfit-file').onchange=async event=>{
 const file=event.target.files[0],result=$('transfer-result');
 event.target.value='';
 if(!file)return;
 try{
  if(file.size>131072)throw Error();
  const data=JSON.parse(await file.text());
  if(data.format!=='vana-outfits-1'||!Array.isArray(data.outfits)||data.outfits.length>MAX_PRESETS)throw Error();
  const list=loadPresets(),before=list.length;
  for(const entry of data.outfits){
   const outfit=validateSaved(entry.data);
   if(!outfit||typeof entry.name!=='string'||!entry.name.trim()||entry.name.length>256)throw Error();
   outfit.items=Object.fromEntries(Object.keys(slotNames).map(k=>[k,Number.isInteger(outfit.items[k])?outfit.items[k]:null]));
   if(!list.some(x=>x.name===entry.name&&JSON.stringify(validateSaved(x.data))===JSON.stringify(outfit)))
    list.push({id:crypto.randomUUID(),name:entry.name,data:outfit});
  }
  if(list.length>MAX_PRESETS){result.textContent=english?'Limit of 10 exceeded. Nothing imported.':'10件を超えるため読み込みませんでした。';return;}
  savePresets(list);renderPresets();
  result.textContent=english?'Imported: '+(list.length-before):(list.length-before)+'件を追加しました。';
 }catch{result.textContent=english?'Import failed. Check the file.':'読み込めませんでした。ファイルをご確認ください。';}
};
function autoPresetName(list){
 const raceLabel=tr(raceNames[+selected.race-1])||tr('コーデ');
 const pickSlot=[3,7,2].find(s=>selected.items?.[s]!=null);
 const pickItem=pickSlot!=null?searchableItems.find(i=>i.slot===pickSlot&&i.id===selected.items[pickSlot]):null;
 const base=pickItem?`${raceLabel} · ${itemName(pickItem)}`:`${raceLabel} · コーデ`;
 if(!list.some(p=>p.name===base))return base;
 for(let n=2;n<=99;n++){const cand=`${base} (${n})`;if(!list.some(p=>p.name===cand))return cand;}
 return `${base} (${Date.now()})`;
}
function renderPresets(){
 const list=loadPresets(), box=$('preset-list');box.replaceChildren();
 $('preset-count').textContent=(english?`Saved: ${list.length} / ${MAX_PRESETS}`:`保存済み：${list.length} / ${MAX_PRESETS}件`);
 if(!list.length){
  const empty=document.createElement('p');empty.textContent=tr('まだ保存されたコーデはありません。');box.append(empty);return;
 }
 for(const preset of list){
  const row=document.createElement('div');row.className='preset-row';
  const loadBtn=document.createElement('button');loadBtn.type='button';loadBtn.className='preset-load';
  const title=document.createElement('span');title.textContent=preset.name;
  const meta=document.createElement('span');meta.className='preset-meta';
  meta.textContent=`${tr(raceNames[+preset.data.race-1])||''} · ${tr(poseNames[preset.data.pose||'battle'])||''}`;
  loadBtn.append(title,meta);
  loadBtn.onclick=()=>{
   const valid=validateSaved(preset.data);
   if(!valid){say(tr('このコーデは読み込めませんでした。'));return;}
   selected=valid;$('preset-name').value=preset.name;rebuild();load();
   say((english?`Outfit loaded.`:`コーデ「${preset.name}」を開きました。`));
  };
  const delBtn=document.createElement('button');delBtn.type='button';delBtn.className='preset-del';delBtn.textContent=tr('削除');
  delBtn.setAttribute('aria-label',(english?`Delete ${preset.name}`:`${preset.name}を削除`));
  delBtn.onclick=()=>{
   const next=loadPresets().filter(p=>p.id!==preset.id);
   try{savePresets(next);renderPresets();say((english?`Outfit deleted.`:`コーデ「${preset.name}」を削除しました。`));}
   catch{say(tr('削除できませんでした。'));}
  };
  row.append(loadBtn,delBtn);box.append(row);
 }
}
$('save').onclick=()=>{
 try{
  const list=loadPresets();
  const inputName=$('preset-name').value.trim();
  const name=inputName||autoPresetName(list);
  const snapshot=validateSaved(JSON.parse(JSON.stringify(selected)));
  if(!snapshot)throw Error();
  const existingIdx=list.findIndex(p=>p.name===name);
  if(existingIdx>=0){
   const updated={id:list[existingIdx].id,name,data:snapshot};
   list.splice(existingIdx,1);
   list.unshift(updated);
   savePresets(list);$('preset-name').value=name;renderPresets();
   say((english?`Outfit updated.`:`コーデ「${name}」を上書き保存しました（${list.length}/${MAX_PRESETS}件）。`));
  }else if(list.length>=MAX_PRESETS){
   say((english?`Limit reached. Delete an outfit or reuse its name.`:`保存は最大${MAX_PRESETS}件までです。不要なコーデを削除するか、同じ名前で上書きしてください。`));
  }else{
   list.unshift({id:String(Date.now()),name,data:snapshot});
   savePresets(list);$('preset-name').value=name;renderPresets();
   say((english?`Outfit saved.`:`コーデ「${name}」を保存しました（${list.length}/${MAX_PRESETS}件）。`));
  }
 }catch{say(tr('保存できませんでした。保存領域をご確認ください。'));}
};
renderPresets();
let firstParser=null;
async function autoConnect(){
 try{
  const response=await fetch('./api/status',{headers:{'X-Fitting-Token':token}});
  if(!response.ok)throw Error(tr('接続を初期化できません。Start.vbsから起動し直してください。'));
  const state=await response.json();
  if(!state.available)throw Error(tr('FF11を自動検出できませんでした。別のフォルダーを指定してください。'));
  reader=async path=>{
   checkPath(path);
   const r=await fetch('./api/dat/'+path,{headers:{'X-Fitting-Token':token}});
   if(!r.ok)throw Error(`読み込めません：${path}`);
   const data=await r.arrayBuffer();if(data.byteLength>MAX_FILE)throw Error('DATが大きすぎます');return data;
  };
  $('directory').textContent=(english?`Connected (read only)`:`自動接続済み：${state.path}（読み取りのみ）`);reader.cacheSource=state.path;lastRace=null;
  // Load parser modules while the equipment menus and icons are prepared.
  firstParser=new Worker('./parse-worker.js',{type:'module'});
  firstParser.onerror=()=>{firstParser?.terminate();firstParser=null;};
  startCatalog(reader,state);initIcons(catalog);await load();
 }catch(e){if(!reader)rebuild();say(e.message);$('directory').textContent=tr('自動接続できませんでした。');}
}
$('connect').onclick=async()=>{
 try{
  if(!window.showDirectoryPicker)throw Error(tr('このブラウザーでは下の「別の方法」をお使いください。'));
  const root=await window.showDirectoryPicker({mode:'read'});
  await root.getDirectoryHandle('ROM');
  reader=path=>readDat(root,path);$('directory').textContent=(english?`Folder selected (read only)`:`選択中：${root.name}（読み取りのみ）`);lastRace=null;
  startCatalog(reader,null,async path=>{
   const [rom,folder,name]=path.split('/');
   const dir=await (await root.getDirectoryHandle(rom)).getDirectoryHandle(folder);
   return (await dir.getFileHandle(name)).getFile();
  });load();
 }catch(e){if(e.name!=='AbortError')say(`フォルダーを開けませんでした。${e.message}\n下の「別の方法でフォルダーを選択」も利用できます。`);}
};
$('fallback').onchange=()=>{
 const files=Array.from($('fallback').files), map=new Map();
 for(const file of files){
  const relative=file.webkitRelativePath.split('/').slice(1).join('/');
  try{checkPath(relative);map.set(relative.toUpperCase(),file);}catch{}
 }
 if(!map.size){say(tr('ROMフォルダーの1つ上にあるFF11フォルダーを選んでください。'));return;}
 reader=async(path)=>{
  checkPath(path);const f=map.get(path.toUpperCase());
  if(!f)throw Error(`見つかりません：${path}`);
  if(f.size>MAX_FILE)throw Error('DATが大きすぎます');return f.arrayBuffer();
 };
 $('directory').textContent=(english?`Folder selected (read only)`:`選択中：${files[0].webkitRelativePath.split('/')[0]}（読み取りのみ）`);lastRace=null;startCatalog(reader,null,path=>map.get(path.toUpperCase()));load();
};
const viewport=$('viewport');
let renderer,scene,camera,controls,updateShadow,lastWings=false;
try{
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));viewport.append(renderer.domElement);
 scene=new THREE.Scene();renderer.setClearColor(0,0);
 camera=new THREE.PerspectiveCamera(40,1,0.01,1000);camera.position.set(0,1.1,5);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
 new ResizeObserver(()=>{renderer.setSize(viewport.clientWidth,viewport.clientHeight);camera.aspect=viewport.clientWidth/viewport.clientHeight;camera.updateProjectionMatrix();}).observe(viewport);
 renderer.setAnimationLoop(time=>{controls.update();if(updates.length&&fxMode.value==="motion")for(const tick of updates)tick(time*.001);renderer.render(scene,camera);updateShadow?.();});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();say(tr('3D描画が停止しました。ページを開き直してください。'));});
}catch(e){say(`3D表示を初期化できません：${e.message}`);}
if(controls)updateShadow=studio(viewport,renderer,()=>renderer.render(scene,camera),()=>english,camera);
function dispose(g){if(!g)return;g.traverse(o=>{if(o.isMesh||o.isPoints||o.isLine){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});}
function clearModel(){updates=[];if(group){scene.remove(group);dispose(group);group=null;}viewport.dataset.meshes='0';viewport.dataset.vertices='0';}
function fit(){
 if(!group)return;
 group.updateMatrixWorld(true);
 const box=new THREE.Box3();
 for(const child of group.children)if(!child.userData.emitter)box.expandByObject(child);
 const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 const d=Math.max(size.y,size.x/camera.aspect,size.z)*(viewport.dataset.wings==="true"?1.87:1.7);
 controls.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(d*0.18,d*0.06,d));camera.near=Math.max(d/1000,0.001);camera.far=Math.max(d*30,100);camera.updateProjectionMatrix();controls.update();
}
$('fit').onclick=fit;
function parse(skeleton,parts,options={}){
 return new Promise((resolve,reject)=>{
  const w=firstParser??new Worker('./parse-worker.js',{type:'module'});
  firstParser=null;
  const timer=setTimeout(()=>finish(Error('解析を中断しました（時間制限）。別の外観をお試しください。')),10000);
  const finish=(error,value)=>{clearTimeout(timer);w.terminate();if(activeWorker?.worker===w)activeWorker=null;error?reject(error):resolve(value);};
  activeWorker={worker:w,cancel:()=>finish(Error('cancelled'))};
  w.onmessage=({data})=>finish(data.error?Error(data.error):null,data);
  w.onerror=()=>finish(Error('DAT解析中にエラーが発生しました。'));
  const motions=options.motions||[];
  const transfers=[skeleton,...parts.map(p=>p.buffer),...motions];
  w.postMessage({skeleton,parts,pose:options.pose||'stand',motions,weaponGrips:options.weaponGrips||null},transfers);
 });
}
async function load(){
 const id=++generation;activeWorker?.cancel();
 if(!reader||!renderer)return;
 const thisReader=reader, thisRace=selected.race, thisPose=selected.pose;
 clearModel();$('placeholder').style.display='grid';$('placeholder').textContent=tr('読み込み中…');say(tr('ゲームデータを読み込んでいます…'));
 try{
  const covered=coveredSlots(selected,searchableItems);
  const entries=[{slot:0,path:faces[thisRace][selected.face].path}];
  for(const [slot,value] of Object.entries(selected.slots)){
   if(covered.has(+slot))continue;
   if(value!=='' && !(slot==='2' && value==='0')){
    const path=models[`${thisRace}:${slot}`]?.[value];if(!path)throw Error('対応する外観がありません');
    entries.push({slot:+slot,path});
   }
  }
  const [skeleton,...buffers]=await Promise.all(
   [SKELETON_PATHS[thisRace],...entries.map(e=>e.path)].map(path=>thisReader(path))
  );
  const parts=[];
  let bodyMeta={}, mainMeta={}, subMeta={};
  for(const [index,entry] of entries.entries()){
   if(id!==generation)return;
   const buffer=buffers[index];
   if(entry.slot===3)try{bodyMeta=info(buffer);}catch{}
   if(entry.slot===7)try{mainMeta=info(buffer);}catch{}
   if(entry.slot===8)try{subMeta=info(buffer);}catch{}
   parts.push({path:entry.path,buffer,slot:entry.slot,model:Number(selected.slots[entry.slot]),race:Number(thisRace),wingRace:entry.slot===3&&Number(selected.slots[3])===384?Number(thisRace):0});
  }
  if(id!==generation)return;
  const motions=[];
  if(thisPose==='battle'){
   const motionPaths=getBattleMotionPaths(thisRace,mainMeta.weaponType??null,bodyMeta.waist??0);
   for(const mpath of motionPaths){
    if(id!==generation)return;
    try{motions.push(await thisReader(mpath));}catch{}
   }
  }
  if(id!==generation)return;
  const weaponGrips={main:mainMeta.grip??null,sub:subMeta.grip??null};
  const result=await parse(skeleton,parts,{pose:thisPose,motions,weaponGrips});
  if(id!==generation)return;
  const next=new THREE.Group();next.rotation.set(Math.PI,Math.PI/2,0);
  try{
   const ticks=[];
   for(const part of result.parts) for(const mesh of part.meshes){
    if(mesh.wing&&fxMode.value==='off')continue;
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(mesh.vertices,3));geo.setAttribute('uv',new THREE.BufferAttribute(mesh.uvs,2));
    const tex=part.textures[mesh.materialIndex];let texture=null;
    if(tex){texture=new THREE.DataTexture(new Uint8Array(tex.rgba),tex.width,tex.height,THREE.RGBAFormat);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;}
    const obj=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture,color:tex?0xffffff:0x999999,side:THREE.DoubleSide,alphaTest:0.06,transparent:!!mesh.wing,depthWrite:!mesh.wing}));
    next.add(obj);
    if(mesh.gyve)ticks.push(t=>obj.material.opacity=.79+.16*Math.sin(t*2.4));
   }
   if(fxMode.value!=='off'){
    for(const part of result.parts)if(part.fx){
     if(part.fx.kind==='dat')drawDat(next,part,ticks,camera,fxMode.value==='still');
     else addFX(next,part,ticks);
    }
    for(const tick of ticks)tick(.45);
   }
   updates=ticks;
   viewport.dataset.effects=String(ticks.length);
   
  }catch(e){dispose(next);throw e;}
  group=next;scene.add(group);
  const hasWings=fxMode.value!=="off"&&result.parts.some(p=>p.meshes.some(m=>m.wing));
  viewport.dataset.wings=String(hasWings);
  if(lastRace!==thisRace||lastWings!==hasWings||(hasWings&&viewport.dataset.pose!==thisPose)){fit();lastRace=thisRace;lastWings=hasWings;}
  $('placeholder').style.display='none';
  const notes=[];
  const datCount=result.parts.reduce((n,p)=>n+(p.fx?.emitters?.length||0),0);
  viewport.dataset.datEmitters=String(datCount);
  if(fxMode.value!=='off'&&datCount)notes.push(english?'DAT effects (partial)':'DATエフェクト・一部再現');
  if(fxMode.value!=='off'&&result.parts.some(p=>p.fx?.fallback))notes.push(english?'Approximate effect':'簡易エフェクト');
  if(covered.size)notes.push((english?`${covered.size} hidden slots`:`一体型で${covered.size}部位を自動非表示`));
  if(result.occluded)notes.push((english?`${result.occluded} hidden meshes`:`重なり${result.occluded}メッシュを隠蔽`));
  const suffix=notes.length?`（${notes.join('・')}）`:'';
  say((english?`${tr(raceNames[+thisRace-1])} · ${tr(poseNames[thisPose])} · ${parts.length} parts${suffix}`:`${tr(raceNames[+thisRace-1])} · ${tr(poseNames[thisPose])} · ${parts.length}部位を表示中${suffix}`));
  viewport.dataset.meshes=String(group.children.length);viewport.dataset.vertices=String(result.vertices);viewport.dataset.pose=thisPose;viewport.dataset.occluded=String(result.occluded||0);
 }catch(e){if(id===generation){$('placeholder').textContent=tr('この組み合わせは表示できませんでした');say(`表示できません：${e.message}`);viewport.dataset.meshes='0';}}
}
$('language').onclick=()=>{
 english=!english;
 try{localStorage.setItem('fitting-language',english?'en':'ja');}catch{}
 localizePage();
 showSettings(!$('game-data').hidden);
 raceNames.forEach((name,i)=>$('race').options[i].textContent=tr(name));
 for(const [id,label] of Object.entries(slotNames)){
  const caption=tr(id==='7'?'メイン':id==='8'?'サブ':label);
  slotLabels[id].label.firstChild.textContent=caption;
  selects[id].setAttribute('aria-label',caption);
  $('search-slot').querySelector('[value="'+id+'"]').textContent=tr(label);
 }
 for(const [id,label] of WEAPON_TYPES)$('search-weapon').querySelector('[value="'+id+'"]').textContent=tr(label);
 Array.from($('palette').children).forEach((b,k)=>{b.title=tr(tones[visibleIds[k]]);b.setAttribute('aria-label',b.title);});
 if(reader)$('directory').textContent=english?'Connected (read only)':'接続済み（読み取りのみ）';
 else $('directory').textContent=tr('自動接続できませんでした。');
 catalogStatus();if(analysis)showProgress(analysis);
 rebuild(true);renderPresets();
 if(reader)load();else say(tr('自動接続できませんでした。'));
};
autoConnect();
// Only loopback health requests: keep the static server alive while the page is open.
const heartbeat=setInterval(()=>fetch('./alive',{cache:'no-store'}).catch(()=>{}),30000);
$('stop').onclick=async()=>{
 const panel=document.createElement('dialog'),heading=document.createElement('h2'),hint=document.createElement('p');
 panel.id='closed-room';panel.setAttribute('aria-labelledby','exit-title');heading.id='exit-title';
 heading.textContent=english?'Closing…':'終了しています…';
 panel.oncancel=e=>e.preventDefault();
 panel.append(document.querySelector('.va-logo').cloneNode(),heading,hint);
 document.body.append(panel);panel.showModal();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 let ok=false;
 try{ok=(await fetch('./stop',{method:'POST',signal:controller.signal})).ok;}catch{}finally{clearTimeout(timer);}
 stopAnalysis();clearInterval(heartbeat);
 ++generation;activeWorker?.cancel();clearModel();reader=null;$('fallback').value='';renderer?.setAnimationLoop(null);
 document.title=heading.textContent=ok?(english?'Fitting room closed':'試着室を終了しました'):(english?'Shutdown could not be confirmed':'終了を確認できませんでした');
 hint.textContent=english?'You can close this tab.':'このタブを閉じてください。';

};





 
let matching=false;
if(controls)photoMatch({
 state:()=>({pause:v=>{matching=v;if(!v)runAnalysis(analysis)},reader,english,race:selected.race,revisions:catalog?.saved?.revisions||{},items:orderedItems(english),raceNames:raceNames.map(tr),slotNames:Object.values(slotNames).map(tr),itemName}),
 apply(race,picks){
  if(selected.race!==race)selected={race,face:0,pose:'stand',slots:{},items:{}};
  selected.pose='stand';
  for(const i of picks){selected.slots[i.slot]=i.model;selected.items[i.slot]=i.id;}
  lastRace=null;rebuild();load();
 }
});
