import {targetFeatures} from './similarity.js';
import {models,faces} from './catalog.js';
import {SKELETON_PATHS} from './parser/SkeletonParser.js';
import {SIZE} from './gear-index.js';

// Draw sparse x,y,r,g,b samples as a thumbnail.
function thumb(a){
 const c=document.createElement('canvas'),ctx=c.getContext('2d');
 c.width=c.height=64;
 let x=128,y=128,X=0,Y=0;
 for(let i=0;i<a.length;i+=5){x=Math.min(x,a[i]);y=Math.min(y,a[i+1]);X=Math.max(X,a[i]);Y=Math.max(Y,a[i+1]);}
 const k=60/Math.max(X-x+1,Y-y+1);
 for(let i=0;i<a.length;i+=5){
  ctx.fillStyle='rgb('+a[i+2]+','+a[i+3]+','+a[i+4]+')';
  ctx.fillRect(32+(a[i]-(x+X)/2-.5)*k,32+(a[i+1]-(y+Y)/2-.5)*k,k+.5,k+.5);
 }
 return c;
}
function gearCrop(image,x,y,h,zoom,dx,dy){
 const [W,H]=SIZE,ch=h*zoom,cw=ch*W/H,x0=x+dx*h-cw/2,y0=y+h/2+dy*h-ch/2,k=H/ch;
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
 ctx.drawImage(image,-x0*k,-y0*k,image.width*k,image.height*k);
 const data=ctx.getImageData(0,0,W,H).data;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const l=clamp(Math.ceil(-x0*k),0,W-1),r=clamp(Math.floor((image.width-x0)*k)-1,l,W-1);
 const t=clamp(Math.ceil(-y0*k),0,H-1),b=clamp(Math.floor((image.height-y0)*k)-1,t,H-1);
 const out=new Uint8Array(data.length);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const from=(clamp(j,t,b)*W+clamp(i,l,r))*4,to=(j*W+i)*4;
  out[to]=data[from];out[to+1]=data[from+1];out[to+2]=data[from+2];out[to+3]=255;
 }
 return out;
}
export function photoMatch({state,apply}){
 const el=(t,txt)=>{const e=document.createElement(t);if(txt)e.textContent=txt;return e};
 const btn=el('button'),d=el('dialog');
 btn.id='photo-match';d.id='match-room';
 btn.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9V3h6m6 0h6v6M3 15v6h6m12-5v5h-5"/><circle cx="11" cy="11" r="5"/><path d="m15 15 4 4"/></svg>';
 document.querySelector('#photo-tools').append(btn);document.body.append(d);
 const tr=(ja,en)=>state().english?en:ja;
 const caption=el("span");btn.append(caption);
 function label(){caption.textContent=tr("スクショ試着","Match gear");btn.title=tr('スクショから試着（Ctrl+V）','Try on from screenshot (Ctrl+V)');btn.setAttribute('aria-label',btn.title)}
 label();document.querySelector('#language').addEventListener('click',()=>queueMicrotask(label));
 const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
 const memoryKey='ffxi.match.corrections.v1';
 function corrections(){
  try{
   const data=JSON.parse(localStorage.getItem(memoryKey)||'[]');
   return Array.isArray(data)?data.filter(v=>v&&Array.isArray(v.signature)):[];
  }catch{return []}
 }
 // Store coarse averages of visible regions, never original image bytes.
 function signature(t,r,slot){
  const short=r===5||r===6;
  const [y0,y1,width]=(short?[[12,53,24],[51,85,18],[65,87,34],[84,105,14],[101,114,17]]:
   [[14,31,10],[30,62,12],[49,79,23],[60,89,11],[80,113,14]])[slot-2];
  const values=[];
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   if(slot===4&&(col===1||col===2))continue;
   const x=64+Math.round((col-1.5)*width/2),y=Math.round(y0+(row+.5)*(y1-y0)/4);
   for(const channel of [t.y,t.u,t.v,t.edge]){
    let sum=0;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)sum+=channel[(y+j)*128+x+i];
    values.push(Math.round(sum*(channel===t.edge?40:1)/25));
   }
  }
  return values;
 }
 function recall(rows,keys,r,angle){
  const saved=corrections();
  let count=0;
  for(const [slot,key] of keys){
   const matches=saved.filter(v=>v.r===r&&v.angle===angle&&v.slot===slot&&v.signature.length===key.length)
    .map(v=>({...v,error:key.reduce((n,x,i)=>n+Math.abs(x-v.signature[i]),0)/key.length}))
    .sort((a,b)=>a.error-b.error);
   const hit=matches[0];
   if(!hit||!(hit.error<5))continue;
   const pool=rows.filter(v=>v.item.slot===slot);
   const row=pool.find(v=>v.variants.some(i=>i.id===hit.id));
   if(!row)continue;
   if(hit.error<1){
    row.score=Math.min(...pool.map(v=>v.score))-1;
    row.item=row.variants.find(i=>i.id===hit.id);
    row.variants=[row.item,...row.variants.filter(i=>i.id!==hit.id)];
   }else row.score-=5-hit.error;
   count++;
  }
  return count;
 }
 let gearWorker=null;
 let pin,mode,paired,last,pinned,combine,summary;
 let image,frame,canvas,race,angle,run,results,status,applyBtn,task,version=0,drag,items=[];
 function stop(){
  if(task){task.stop=true;task.cancel?.();task.worker?.terminate();task=null;state().pause(false)}
  run.disabled=!image;run.textContent=tr('候補を探す','Find matches');
 }
 function reset(){
  stop();items=[];last=null;pin.disabled=!pinned;
  if(pinned)summary.textContent=tr('1枚目を保持中。別の画像を開き、向きと枠を合わせて再検索してください。','First view pinned. Open another image, align it and search again.');
  combine.hidden=true;results.replaceChildren();applyBtn.disabled=true;
  status.textContent=tr('画像はこのPC内だけで判定します。保存・送信はしません。','Your screenshot is analyzed on this PC and never stored or sent.');
 }
 function draw(){
  const c=canvas.getContext('2d'),{x,y,h}=frame;
  c.drawImage(image,0,0,canvas.width,canvas.height);
  const w=h*(+race.value===5||+race.value===6?.76:.57),k=canvas.width/Math.max(1,canvas.clientWidth);
  c.fillStyle='#05122499';c.beginPath();c.rect(0,0,canvas.width,canvas.height);c.rect(x-w/2,y,w,h);c.fill('evenodd');
  c.strokeStyle='#ffda81';c.lineWidth=2*k;c.strokeRect(x-w/2,y,w,h);
  c.beginPath();c.setLineDash([5*k,5*k]);c.moveTo(x,y);c.lineTo(x,y+h);c.stroke();c.setLineDash([]);
  for(const Y of [y,y+h]){c.beginPath();c.arc(x,Y,6*k,0,Math.PI*2);c.fillStyle='#ffda81';c.fill()}
 }
 function open(){
  if(d.open)return;
  const st=state();d.replaceChildren();d.ariaLabel=btn.title;
  const header=el('header'),close=el('button',tr('閉じる','Close')),choose=el('button',tr('画像を開く','Open image'));
  close.onclick=()=>d.close();choose.onclick=()=>file.click();
  header.append(el('strong',tr('スクショから試着  β','Screenshot fitting  β')),choose,close);
  mode=el('select');mode.id='match-source';
  mode.ariaLabel=tr('画像の種類','Screenshot type');
  mode.add(new Option(tr('ゲーム画面','In game'),'game'));
  mode.add(new Option(tr('試着室の画像','Fitting room'),'room'));
  const grid=el('div'),left=el('section'),right=el('section'),viewer=el('div'),controls=el('div');
  grid.className='match-grid';viewer.className='match-view';controls.className='match-controls';
  const hint=el('p',tr('画像をドロップ または Ctrl+V','Drop an image or press Ctrl+V'));
  canvas=el('canvas');canvas.hidden=true;viewer.append(hint,canvas);
  const guidance=el('p');
  guidance.append(el('strong',tr('全身が写ったキャプチャ画像を使ってください。','Use a full-body screenshot.')),el('br'),tr('正面が最も正確です。隠れて見えない部位は当たりません。','Front views work best. Hidden slots cannot be identified.'));
  left.append(guidance,viewer,el('p',tr('頭頂と足裏に丸を合わせてください。枠内で移動、Shift＋ドラッグで範囲を引き直せます。','Align the dots with the crown and soles. Drag inside to move or Shift-drag to redraw.')));
  race=el('select');angle=el('select');
  st.raceNames.forEach((n,i)=>race.add(new Option(n,i+1)));race.value=st.race;
  [tr('正面','Front'),tr('背面','Back'),tr('左向き','Facing left'),tr('右向き','Facing right')].forEach((n,i)=>angle.add(new Option(n,[0,180,-90,90][i])));
  race.ariaLabel=tr('種族','Race');angle.ariaLabel=tr('向き','Direction');
  function clearPin(){
   pinned=null;pin.textContent=tr('別角度と照合','Add second view');
   summary.textContent='';combine.hidden=true;
  }
  race.onchange=mode.onchange=()=>{clearPin();reset();if(image)draw()};
  angle.onchange=()=>{reset();if(image)draw()};
  const actions=el('div');actions.className='match-controls';
  pin=el('button');pin.id='match-pin';combine=el('button');combine.id='match-combine';summary=el('small');summary.role='note';
  const clear=el('button',tr('登録を消去','Clear corrections'));
  clear.onclick=()=>{
   if(!confirm(tr('この端末に登録したスクショ試着の正解をすべて消去しますか？','Clear all saved screenshot corrections on this device?')))return;
   try{localStorage.removeItem(memoryKey);clearPin();reset();status.textContent=tr('登録を消去しました','Corrections cleared')}
   catch{status.textContent=tr('消去できませんでした','Could not clear corrections')}
  };
  clearPin();actions.append(mode,pin,combine,clear);left.append(actions,summary);
  pin.onclick=()=>{
   if(pinned){clearPin();if(last)show(false);pin.disabled=!last;return}
   if(!last)return;
   pinned={angle:last.angle,scores:new Map(last.rows.map(v=>[v.path,v.score]))};
   pin.textContent=tr('1枚目を解除','Unpin');
   angle.value=String(({0:180,180:0,90:-90,'-90':90})[angle.value]);reset();
   image?.close();image=null;canvas.width=1;canvas.hidden=true;canvas.previousSibling.hidden=false;run.disabled=true;
  };
  combine.onclick=()=>show(!paired);
  run=el('button');run.id='match-start';run.onclick=()=>{if(task){reset();return}search()};
  controls.append(race,angle,run);status=el('p');status.role='status';results=el('div');results.className='match-list';
  applyBtn=el('button',tr('チェックした部位を試着','Try checked slots'));applyBtn.id='match-apply';
  applyBtn.onclick=()=>{const picks=items.filter(a=>a.check.checked).map(a=>a.pick);if(picks.length){apply(race.value,picks);d.close()}};
  right.append(controls,status,results,el('small',tr('同じ外観は代表名で表示。種族変更時は未選択の部位を標準に戻します。','One name per appearance. Changing race resets unchecked slots.')),applyBtn);
  grid.append(left,right);d.append(header,grid,file);d.showModal();reset();
  canvas.onpointerdown=e=>{
   const [x,y]=point(e),k=canvas.width/canvas.clientWidth;
   const mode=e.shiftKey?'new':Math.abs(x-frame.x)<20*k&&Math.abs(y-frame.y)<18*k?'top':Math.abs(x-frame.x)<20*k&&Math.abs(y-frame.y-frame.h)<18*k?'bottom':Math.abs(x-frame.x)<frame.h*.29&&y>frame.y&&y<frame.y+frame.h?'move':'new';
   drag={...frame,X:x,Y:y,mode};canvas.setPointerCapture(e.pointerId);reset();
  };
  function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]}
  canvas.onpointermove=e=>{
   if(!drag)return;
   const [x,y]=point(e),a=drag;
   if(a.mode==='move')frame={x:a.x+x-a.X,y:a.y+y-a.Y,h:a.h};
   else if(a.mode==='top')frame={x:a.x,y:Math.min(y,a.y+a.h-20),h:Math.max(20,a.y+a.h-y)};
   else if(a.mode==='bottom')frame.h=Math.max(20,y-a.y);
   else frame={x:(x+a.X)/2,y:Math.min(y,a.Y),h:Math.max(20,Math.abs(y-a.Y))};
   frame.h=Math.min(canvas.height,frame.h);frame.x=Math.max(0,Math.min(canvas.width,frame.x));frame.y=Math.max(0,Math.min(canvas.height-frame.h,frame.y));draw();
  };
  canvas.onlostpointercapture=()=>drag=null;
 }
 d.onclose=()=>{gearWorker?.terminate();gearWorker=null;pinned=null;last=null;version++;stop();image?.close();image=null;drag=null;canvas.width=1;items=[];d.replaceChildren()};
 btn.onclick=open;
 async function input(f){
  if(!f)return;open();reset();run.disabled=true;const id=++version;
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>25*1024*1024)throw Error();
   const im=await createImageBitmap(f);
   if(id!==version){im.close();return}
   if(im.width<24||im.height<24){im.close();throw Error()}
   image?.close();image=im;drag=null;
   const scale=Math.min(1,2400/Math.max(im.width,im.height));
   canvas.width=Math.round(im.width*scale);canvas.height=Math.round(im.height*scale);
   frame={x:canvas.width/2,y:canvas.height*.10,h:canvas.height*.817};
   canvas.previousSibling.hidden=true;canvas.hidden=false;run.disabled=false;draw();
  }catch{if(id!==version)return;run.disabled=!image;status.textContent=tr('25MB以下のPNG・JPEG・WebPを選んでください。','Choose a PNG, JPEG or WebP up to 25 MB.')}
 }
 file.onchange=()=>{input(file.files[0]);file.value=''};
 document.addEventListener('paste',e=>{const f=e.clipboardData?.files[0];if(f?.type.startsWith('image/')){e.preventDefault();input(f)}});
 document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
 document.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();input(e.dataTransfer.files[0])}});
 function row(slot,list,st,bare=0){
  const section=el('section'),head=el('label'),check=el('input'),choices=el('div');
  check.type='checkbox';check.checked=!!list.length&&!(bare>(list[0].prob??1));
  head.append(check,st.slotNames[slot-2]);section.append(head,choices);results.append(section);
  if(!list.length){check.disabled=true;choices.textContent=tr('候補なし','No matches');return}
  const entry={check,pick:list[0].item};items.push(entry);
  function sync(){applyBtn.disabled=!!task||!items.some(a=>a.check.checked)}
  check.onchange=sync;
  const select=el('select'),caption=el('span',tr('同じ外観','Same look')),line=el('aside');
  line.className='match-variants';select.ariaLabel=st.slotNames[slot-2]+' '+caption.textContent;
  line.append(head,caption,select);section.prepend(line);
  function pickVariant(variants,button){
   caption.hidden=select.hidden=variants.length<2;
   caption.textContent=tr('同じ外観','Same look');
   select.replaceChildren(...variants.map(i=>new Option(st.itemName(i),i.id)));
   select.onchange=()=>{
    entry.pick=variants[select.selectedIndex];check.checked=true;
    button.querySelector('span').textContent=button.title=st.itemName(entry.pick);sync();
   };
  }
  if(last?.keys){
   const edit=el('button',tr('正解を登録','Remember'));
   line.append(edit);
   edit.onclick=()=>{
    const form=el('aside');form.className='match-variants';
    const pick=el('select'),save=el('button',tr('保存','Save')),cancel=el('button',tr('戻る','Back'));
    pick.ariaLabel=st.slotNames[slot-2];
    const query=el('input');
    query.type='search';query.placeholder=tr('装備名で検索','Find gear');
    query.ariaLabel=query.placeholder;
    query.style.cssText='width:30%;height:26px;min-width:60px;padding:3px';
    pick.style.cssText='flex:1;min-width:70px';
    const normalize=v=>v.normalize('NFKC').toLowerCase().replace(/\s/g,'');
    const pool=st.items.filter(i=>i.slot===slot&&+i.model&&models[race.value+':'+slot]?.[i.model]);
    function filter(){
     const q=normalize(query.value),options=[];
     for(const i of pool)if(!q||normalize(st.itemName(i)).includes(q))
      options.push(new Option(st.itemName(i),i.id,false,i===entry.pick||i.id===entry.pick.id));
     pick.replaceChildren(...options);
     save.disabled=!options.length;
    }
    query.oninput=filter;filter();
    cancel.onclick=()=>form.replaceWith(line);
    save.onclick=()=>{
     const signature=last.keys.get(slot),r=Number(race.value),angle=last.angle,id=Number(pick.value);
     if(!id)return;
     const saved=corrections().filter(v=>v.r!==r||v.angle!==angle||v.slot!==slot||String(v.signature)!==String(signature));
     try{
      localStorage.setItem(memoryKey,JSON.stringify([{r,angle,slot,id,signature},...saved].slice(0,300)));
     }catch{status.textContent=tr('保存できませんでした','Could not save');return}
     const original=last.rows.find(v=>v.variants.some(i=>i.id===id));
     if(original){
      original.item=original.variants.find(i=>i.id===id);
      original.variants=[original.item,...original.variants.filter(i=>i.id!==id)];
      original.score=Math.min(...last.rows.filter(v=>v.item.slot===slot).map(v=>v.score))-1;
     }
     entry.pick=st.items.find(i=>i.id===id&&i.slot===slot);check.checked=true;sync();
     for(const b of choices.children)b.setAttribute('aria-pressed','false');
     form.replaceWith(line);edit.textContent=tr('登録済','Saved');
     pickVariant([entry.pick],choices.firstChild);
     caption.hidden=false;caption.textContent=st.itemName(entry.pick);
     status.textContent=tr('この端末に登録しました。次回の照合にも使用します。','Saved locally for future comparisons.');
    };
    form.append(query,pick,save,cancel);line.replaceWith(form);query.focus();
   };
  }
  if(bare>.3)head.append(' '+tr('装備なしの可能性 ','Maybe nothing equipped ')+Math.round(bare*100)+'%');
  for(const {item,samples,variants,prob} of list){
   const name=st.itemName(item),button=el('button');
   button.title=name;button.append(samples?thumb(samples):el('canvas'),el('span',name));
   if(prob!=null)button.append(el('small',prob<.01?tr('1%未満','<1%'):Math.round(prob*100)+'%'));
   button.setAttribute('aria-pressed',String(item===entry.pick));
   if(item===entry.pick)pickVariant(variants,button);
   button.onclick=()=>{
    if(button.getAttribute('aria-pressed')!=='true'){
     entry.pick=item;pickVariant(variants,button);
    }
    check.checked=true;
    for(const [j,b] of [...choices.children].entries()){
     b.setAttribute('aria-pressed',String(b===button));
     if(b!==button)b.querySelector('span').textContent=b.title=st.itemName(list[j].item);
    }
    sync();
   };
   choices.append(button);
  }
 }
 function show(both){
  paired=both;items=[];results.replaceChildren();
  const {rows,st,message}=last;
  for(const slot of [2,3,4,5,6]){
   const list=rows.filter(v=>v.item.slot===slot).map(v=>{
    if(!both)return v;
    const first=pinned.scores.get(v.path);
    return {...v,score:first==null?Infinity:(first+v.score)/2};
   }).filter(v=>Number.isFinite(v.score));
   list.sort((a,b)=>a.score-b.score);
   const shown=list.slice(0,5);
   for(const v of shown)v.prob=Math.min(1,Math.exp(-v.score));
   row(slot,shown,st,last.none[slot]);
  }
  combine.hidden=!pinned;
  combine.textContent=both?tr('2枚目だけで表示','Second only'):tr('2枚で照合','Use both');
  status.textContent=(both?tr('2枚で照合 · ','Combined · '):'')+message;
  applyBtn.disabled=!items.some(a=>a.check.checked);
 }
 async function search(){
  reset();const st=state(),r=race.value,angleDeg=Number(angle.value);
  if(!st.reader){status.textContent=tr('初期設定でFFXIに接続してください。','Connect to FFXI in Settings first.');return}
  const src=el('canvas');src.width=src.height=128;const ctx=src.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,(frame.x-frame.h*2/3)*image.width/canvas.width,(frame.y-frame.h/6)*image.height/canvas.height,frame.h*4/3*image.width/canvas.width,frame.h*4/3*image.height/canvas.height,0,0,128,128);
  const target=ctx.getImageData(0,0,128,128).data;
  const rows=[],game=mode.value==='game';
  const features=game?targetFeatures(target):null;
  // Magnification and vertical centre in the full-body 128px coordinate system.
  const crops={2:[3,25],4:[2,60],6:[2,96]};
  const map=new Map(),aliases=new Map();
  for(const i of st.items){
   if(i.slot<2||i.slot>6||!+i.model)continue;
   const path=models[r+':'+i.slot]?.[i.model];if(!path)continue;
   if(!map.has(path)){map.set(path,i);aliases.set(path,[])}
   aliases.get(path).push(i);
  }
  const a=task={};st.pause(true);run.textContent=tr('中止','Cancel');
  let failed=0;
  status.textContent=tr('AIで判定中…','Identifying gear…');
  try{
   const w=a.worker=new Worker(new URL('./parse-worker.js',import.meta.url),{type:'module'});
   async function render(path,field='buffer',measure=false,region=0){
    let data;
    try{data=await st.reader(path)}catch(err){
     if(a.stop)throw err;
     await new Promise(resolve=>setTimeout(resolve,250));data=await st.reader(path)
    }
    if(a.stop)throw Error();
    return new Promise((resolve,reject)=>{
     const end=(v)=>{clearTimeout(timer);a.cancel=null;v&&!v.error?resolve(v):reject(Error(v?.error||'cancel'))};
     const timer=setTimeout(()=>{a.broken=true;end()},15000);
     w.onmessage=e=>end(e.data);w.onerror=()=>{a.broken=true;end()};a.cancel=()=>end();
     w.postMessage({colorScan:true,match:true,face:measure&&path===faces[r][0].path,region,crop:crops[region],angles:(game?[0,-.32,.32]:[.16]).map(yaw=>angleDeg*Math.PI/180+yaw),measure,[field]:data},[data]);
    });
   }
   await render(SKELETON_PATHS[r],'skeleton');
   for(const path of [faces[r][0].path,...[3,4,5,6].map(s=>models[r+':'+s]['0'])])await render(path,'buffer',true);
   const sx=image.width/canvas.width,x=frame.x*sx,y=frame.y*sx,h=frame.h*sx;
   const images=[[1.2,0,0],[1.1,0,0],[1.3,0,0]].map(v=>gearCrop(image,x,y,h,...v));
   const result=await new Promise((resolve,reject)=>{
    const ai=gearWorker??=new Worker(new URL('./gear-worker.js',import.meta.url),{type:'module'});
    const fail=m=>{gearWorker?.terminate();gearWorker=null;reject(Error(m))};
    a.cancel=()=>fail('cancel');
    ai.onmessage=e=>{a.cancel=null;e.data.error?fail(e.data.error):resolve(e.data.slots)};
    ai.onerror=e=>{a.cancel=null;fail(e.message||'worker')};
    ai.postMessage({images,size:SIZE,race:Number(r)});
   });
   if(a.stop)return;
   const none={};let unknown=0;
   for(const slot of [2,3,4,5,6]){
    const p=new Map(result[slot]),bare=models[r+':'+slot]?.['0'];
    if(!map.has(bare))none[slot]=p.get(bare)??0;
    for(const [path,item] of map){
     if(item.slot!==slot)continue;
     if(!p.has(path)){unknown++;continue}
     rows.push({path,item,samples:null,score:-Math.log(p.get(path)+1e-9),variants:aliases.get(path)});
    }
   }
   const keys=game?new Map([2,3,4,5,6].map(s=>[s,signature(features,Number(r),s)])):null;
   const used=keys?recall(rows,keys,Number(r),angleDeg):0;
   // 表示する候補だけ3D描画して見本画像を作る
   const need=new Set();
   for(const slot of [2,3,4,5,6]){
    const list=rows.filter(v=>v.item.slot===slot);
    for(const f of [v=>v.score,...(pinned?[v=>v.score+(pinned.scores.get(v.path)??99)]:[])])
     for(const v of [...list].sort((p,q)=>f(p)-f(q)).slice(0,5))need.add(v);
   }
   for(const v of need){
    try{v.samples=(await render(v.path,'buffer',false,crops[v.item.slot]?v.item.slot:0)).views?.find(s=>s.length)}
    catch(err){if(a.stop||a.broken)throw err;failed++}
    if(a.stop)return;
   }
   const message=tr('AI判定（左から確率の高い順）','AI results, most likely first')+(used?tr(' · 登録反映 ',' · Corrections ')+used:'')+(unknown?tr(' · 未学習の新装備 ',' · New gear not covered ')+unknown:'')+(failed?tr(' · 見本なし ',' · No preview ')+failed:'');
   last={rows,st,message,angle:angleDeg,keys,none};pin.disabled=!rows.length;show(!!pinned);
   if(pinned)summary.textContent=tr('2枚の比較結果を切り替えられます。','Toggle between combined and single results.');
  }catch(err){
   if(!a.stop){console.warn('Screenshot match',err);status.textContent=tr('解析できませんでした。接続と3D表示を確認してください。','Check your connection and 3D preview.')}
  }finally{
   if(task===a){stop();applyBtn.disabled=!last||!items.some(a=>a.check.checked)}
  }
 }
}
