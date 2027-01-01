function database(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('vana-album',1);
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('photos',{autoIncrement:true});
   req.result.createObjectStore('thumbs');
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
async function transaction(mode,run){
 const db=await database();
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['photos','thumbs'],mode);
   tx.onabort=()=>reject(tx.error);
   const result=run(tx.objectStore('photos'),tx.objectStore('thumbs'));
   tx.oncomplete=()=>resolve(result?.result);
  });
 }finally{db.close();}
}
export function gallery(en){
 const dialog=document.createElement('dialog');
 dialog.id='photo-book';
 dialog.setAttribute('aria-labelledby','book-title');
 dialog.innerHTML=`<div class="book-head"><h2 id="book-title"></h2><button id="export-shot"></button><button id="delete-shot"></button><button id="close-book">×</button></div>
 <div class="book-main"><img hidden><p></p></div><div class="book-strip"></div>`;
 document.body.append(dialog);
 const [download,remove,close]=dialog.querySelectorAll('button'),image=dialog.querySelector('img'),strip=dialog.lastChild,info=dialog.querySelector('p'),title=dialog.querySelector('h2');
 const tr=(ja,eng)=>en()?eng:ja;
 let current,serial=0;
 function reset(){
  serial++;current=null;image.hidden=true;image.removeAttribute('src');
  download.disabled=remove.disabled=true;info.textContent='';
 }
 function failed(){reset();info.textContent=tr('アルバムを開けませんでした','Could not load album');}
 async function show(b){
  reset();const request=serial;
  for(const item of strip.children)item.setAttribute('aria-pressed',String(item===b));
  b.scrollIntoView({block:'nearest',inline:'nearest'});
  try{
   const blob=await transaction('readonly',photos=>photos.get(b.key));
   const reader=new FileReader();
   reader.onload=()=>{
    if(request!==serial)return;
    current=b;image.src=reader.result;image.alt=b.title;image.hidden=false;
    title.textContent=tr('アルバム','Album')+'  '+(Array.from(strip.children).indexOf(b)+1)+' / '+strip.children.length;
    download.disabled=remove.disabled=false;
   };
   reader.onerror=()=>{if(request===serial)failed();};reader.readAsDataURL(blob);
  }catch{if(request===serial)failed();}
 }
 function empty(){
  reset();title.textContent=tr('アルバム','Album');
  info.textContent=tr('写真はまだありません。カメラで撮影するとここに保存されます。','Use the camera to add your first photo.');
 }
 close.onclick=()=>dialog.close();
 dialog.onclose=()=>{reset();strip.replaceChildren();};
 dialog.onkeydown=e=>{
  if(!current)return;
  const next=e.key==='ArrowRight'?current.nextElementSibling:e.key==='ArrowLeft'?current.previousElementSibling:null;
  if(next){e.preventDefault();next.focus();show(next);}
 };
 download.onclick=()=>{
  const a=document.createElement('a');a.href=image.src;a.download='Vana-'+current.key+'.png';a.click();
 };
 remove.onclick=async()=>{
  if(!current||!confirm(tr('この写真を削除しますか？','Delete this photo?')))return;
  const b=current;
  try{
   await transaction('readwrite',(photos,thumbs)=>{photos.delete(b.key);thumbs.delete(b.key);});
   const next=b.nextElementSibling||b.previousElementSibling;b.remove();
   if(current===b)next?show(next):empty();
  }catch{failed();}
 };
 return {
  async save(canvas){
   const thumb=document.createElement('canvas');
   thumb.width=200;thumb.height=140;
   const ratio=Math.min(200/canvas.width,140/canvas.height),w=canvas.width*ratio,h=canvas.height*ratio;
   thumb.getContext('2d').drawImage(canvas,(200-w)/2,(140-h)/2,w,h);
   const small=thumb.toDataURL('image/png'),time=Date.now();
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('PNG');
   await transaction('readwrite',(photos,thumbs)=>{
    const req=photos.add(blob);
    req.onsuccess=()=>thumbs.put({key:req.result,small,time},req.result);
   });
  },
  async open(){
   reset();strip.replaceChildren();const request=serial;
   title.textContent=tr('アルバム','Album');download.textContent=tr('PNG保存','Save PNG');remove.textContent=tr('削除','Delete');
   close.setAttribute('aria-label',tr('閉じる','Close'));dialog.showModal();close.focus();
   try{
    const items=await transaction('readonly',(_,thumbs)=>thumbs.getAll());
    if(request!==serial)return;
    for(const item of items.reverse()){
     const b=document.createElement('button'),pic=new Image();
     b.key=item.key;b.title=new Date(item.time).toLocaleString(en()?'en-US':'ja-JP');
     pic.alt=b.title;pic.src=item.small;b.append(pic);b.onclick=()=>show(b);strip.append(b);
    }
    if(items.length)show(strip.firstChild);else empty();
   }catch{failed();}
  }
 };
}
