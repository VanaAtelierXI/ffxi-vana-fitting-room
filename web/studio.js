import {gallery} from './gallery.js';

const places=['castle','forest','sunset','stars'];
const sceneryMap=new Image();
sceneryMap.src=new URL('./landscapes.png',import.meta.url).href;
function paint(canvas,id,theme){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const cell=places.indexOf(id);
 if(cell>=0&&sceneryMap.naturalWidth&&w&&h){
  const tw=sceneryMap.naturalWidth/2,th=sceneryMap.naturalHeight/2;
  const scale=Math.max(w/(tw-6),h/(th-6));
  const sw=w/scale,sh=h/scale;
  const x=(cell%2)*tw+(tw-sw)/2,y=Math.floor(cell/2)*th+(th-sh)*.4;
  c.imageSmoothingQuality='high';
  c.drawImage(sceneryMap,x,y,sw,sh,0,0,w,h);
  return;
 }
 c.save();c.scale(w/1000,h/1000);
 if(id!=='studio'){
  const colors=theme==='white'?['#bcbcbc','#a6a6a6','#888','#757575']:theme==='black'?['#292929','#171717','#090909','#000']:['#425d84','#2d466a','#1c3153','#172a48'];
  c.scale(1,1.12);
  const g=c.createRadialGradient(500,393,0,500,393,708);
  colors.forEach((color,i)=>g.addColorStop([0,.38,.73,1][i],color));
  c.fillStyle=g;c.fillRect(0,0,1000,1000);c.restore();return;
 }

 const sky=c.createLinearGradient(0,0,0,1000);
 ['#cbcbd4','#f9f6ef','#fffaf4','#cbc5c2'].forEach((s,i)=>sky.addColorStop([0,.38,.72,1][i],s));
 c.fillStyle=sky;c.fillRect(0,0,1000,1000);c.restore();
}
export function studio(view,renderer,render,en,camera){
 const canvas=renderer.domElement,bg=document.createElement('canvas');
 bg.className='photo-bg';view.prepend(bg);canvas.classList.add('photo-model');
 const bar=document.createElement('div');
 bar.id='photo-tools';
 bar.innerHTML=`<button id="snap"><svg viewBox="0 0 24 24"><path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg></button>
 <button id="album"><svg viewBox="0 0 24 24"><rect x="6" y="3" width="16" height="15" rx="2"/><path d="M2 7v13q0 2 2 2h14M6 16l6-6 3 3 3-3 4 4"/><circle cx="17" cy="7" r="1"/></svg></button>
 <button id="scenery" aria-expanded="false"><svg viewBox="0 0 24 24"><circle cx="16" cy="6" r="3"/><path d="M1 20 9 6l8 14ZM14 15l4-5 5 10h-6"/></svg></button>
 <div id="backdrops" hidden></div><output role="status"></output>`;
 view.append(bar);
 const [snap,album,scenery]=bar.querySelectorAll('button'),panel=bar.querySelector('div'),notice=bar.querySelector('output');
 const labels={theme:['標準','Default'],castle:['王都の朝','Castle'],forest:['水の区','Canals'],sunset:['鋼の街','Foundry'],stars:['月の高原','Plateau'],studio:['スタジオ','Studio']};
 let choice='castle',timer;
 try{const saved=localStorage.getItem('room-background');if(Object.hasOwn(labels,saved))choice=saved;}catch{}
 const say=(ja,eng)=>{notice.textContent=en()?eng:ja;clearTimeout(timer);timer=setTimeout(()=>notice.textContent='',2500);};
 const toggle=open=>{panel.hidden=!open;scenery.setAttribute('aria-expanded',String(open));};
 scenery.onclick=()=>toggle(panel.hidden);
 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))toggle(false);});
 bar.onkeydown=e=>{if(e.key==='Escape'){toggle(false);scenery.focus();}};
 function draw(){
  bg.width=canvas.width;bg.height=canvas.height;
  const theme=document.documentElement.dataset.theme;
  paint(bg,choice,theme);
  for(const b of panel.children){
   paint(b.firstChild,b.value,theme);
   b.setAttribute('aria-pressed',String(choice===b.value));
  }
 }
 for(const id of Object.keys(labels)){
  const b=document.createElement('button'),preview=document.createElement('canvas');
  preview.width=150;preview.height=90;b.value=id;b.append(preview,document.createElement('span'));panel.append(b);
  b.onclick=()=>{
   choice=id;draw();toggle(false);scenery.focus();
   try{localStorage.setItem('room-background',choice);}catch{}
  };
 }
 function localize(){
  for(const [b,ja,eng] of [[snap,'撮影','Take photo'],[album,'アルバム','Album'],[scenery,'背景','Background']]){
   b.title=en()?eng:ja;b.setAttribute('aria-label',b.title);
  }
  for(const b of panel.children)b.lastChild.textContent=labels[b.value][Number(en())];
 }
 localize();draw();
 sceneryMap.addEventListener("load",draw);
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 new ResizeObserver(draw).observe(view);
 // Ground the model using the bottom of its visible silhouette, including after zoom or pan.
 const shadow=document.createElement('canvas'),probe=document.createElement('canvas');
 shadow.className='photo-bg';bg.after(shadow);
 probe.width=probe.height=128;
 const scan=probe.getContext('2d',{willReadFrequently:true});
 let last='',matrix=camera.matrixWorld.clone();
 function ground(){
  const key=[choice,canvas.width,canvas.height,view.dataset.meshes,view.dataset.pose].join(':');
  if(key===last&&matrix.equals(camera.matrixWorld))return;
  matrix.copy(camera.matrixWorld);
  last=key;
  if(shadow.width!==canvas.width||shadow.height!==canvas.height){
   shadow.width=canvas.width;shadow.height=canvas.height;
  }else shadow.getContext('2d').clearRect(0,0,shadow.width,shadow.height);
  if(choice==='theme'||!Number(view.dataset.meshes))return;
  scan.clearRect(0,0,128,128);scan.drawImage(canvas,0,0,128,128);
  const pixels=scan.getImageData(0,0,128,128).data;
  let bottom=-1,top=127,left=128,right=0;
  for(let y=127;y>=0;y--)for(let x=0;x<128;x++){
   if(pixels[(y*128+x)*4+3]<90)continue;
   if(bottom<0)bottom=y;
   top=y;
   if(y>=bottom-7){left=Math.min(left,x);right=Math.max(right,x);}
  }
  if(bottom<0||bottom>=127)return;
  const ctx=shadow.getContext('2d'),unit=shadow.height/128;
  ctx.save();ctx.translate((left+right+1)*shadow.width/256,bottom*unit);
  const r=Math.max((bottom-top)*unit*.21,(right-left)*shadow.width/180);
  ctx.scale(r,r*.17);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#1c102574');g.addColorStop(1,'#1c102500');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 const photos=gallery(en);
 album.onclick=()=>{toggle(false);photos.open();};
 snap.onclick=async()=>{
  toggle(false);
  if(!Number(view.dataset.meshes)||renderer.getContext().isContextLost())return say('モデルの表示をお待ちください','Wait for the model to load');
  snap.disabled=true;
  try{
   if(places.includes(choice)&&!sceneryMap.naturalWidth)await sceneryMap.decode();
   const photo=document.createElement('canvas');photo.width=canvas.width;photo.height=canvas.height;
   const c=photo.getContext('2d');render();ground();c.drawImage(bg,0,0);c.drawImage(shadow,0,0);c.drawImage(canvas,0,0);
   await photos.save(photo);say('アルバムに保存しました','Saved to album');
  }catch{say('保存できません。空き容量をご確認ください','Cannot save. Check available storage.');}
  finally{snap.disabled=false;}
 };
 return ground;
}
