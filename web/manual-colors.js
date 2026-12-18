// Equipment appearances are shared across races. Keep manual choices separate from scan caches.
const storageKey='ffxi-manual-colors-v1';
const keyFor=item=>item.slot+':'+item.model;
const el=id=>document.getElementById(id);
function button(text,action){
 const b=document.createElement('button');
 b.type='button';b.textContent=text;if(text)b.setAttribute('aria-label',text);b.onclick=action;
 return b;
}

export function manualColors({items,visibleIds,language,nameOf,slotOf,tone,automatic,refresh,models}){
 const say=(ja,en)=>language()?en:ja;
 const names=ids=>ids.map(tone).join(' · ');
 const dialog=el('color-dialog'), manager=el('color-manager');
 const feedback=el('color-feedback');
 let saved=new Map(),broken=false;
 const known=new Set();
 for(const [key,entries] of Object.entries(models)){
  const slot=key.split(':')[1];
  for(const id of Object.keys(entries))known.add(slot+':'+id);
 }
 function decode(text){
  const data=JSON.parse(text);
  if(data?.format!=='vana-colors-1'||!Array.isArray(data.rows)||data.rows.length>known.size)throw Error();
  const result=new Map();
  for(const row of data.rows){
   if(!Array.isArray(row)||row.length!==2)throw Error();
   const [key,ids]=row;
   if(!known.has(key)||result.has(key)||!Array.isArray(ids)||!ids.length||
      ids.length>visibleIds.length||ids.some(id=>!visibleIds.includes(id))||new Set(ids).size!==ids.length)throw Error();
   result.set(key,ids);
  }
  return result;
 }
 const encode=map=>JSON.stringify({format:'vana-colors-1',rows:[...map]});
 try{
  const raw=localStorage.getItem(storageKey);
  if(raw!==null)saved=decode(raw);
 }catch{broken=true;}
 function commit(map){
  try{
   if(broken&&!confirm(say('読み込めない補正データを置き換えますか？','Replace unreadable color data?')))return false;
   localStorage.setItem(storageKey,encode(map));
  }catch{alert(say('補正を保存できません。保存領域をご確認ください。','Could not save. Check available storage.'));return false;}
  saved=map;broken=false;
  refresh();
  if(manager.open)list();
  return true;
 }
 function edit(item,key=keyFor(item)){
  const group=items.filter(i=>keyFor(i)===key);
  const original=item?automatic(item):null;
  let ids=[...(saved.get(key)||[])];
  el('color-title').textContent=item?nameOf(item):key;
  el('color-group').textContent=(item?slotOf(item)+' · ':'')+say('同じ外観の全装備に反映','Applies to all matching appearances')+
   (group.length>1?' ('+group.length+')':'');
  el('color-group').title=group.map(nameOf).join(' / ');
  el('color-auto').textContent=say('自動判定　','Automatic · ')+(original?.length?names(original):say('未取得','Unavailable'));
  const palette=el('color-choices'),save=el('color-save'),reset=el('color-auto-reset');
  palette.replaceChildren();
  function render(){
   save.disabled=!ids.length;
   el('color-selection').textContent=ids.length?say('主色　','Primary · ')+tone(ids[0])+
    (ids.length>1?say('　副色　',' / Other · ')+names(ids.slice(1)):''):say('最初に選んだ色が主色になります。','The first color selected is primary.');
   [...palette.children].forEach((b,index)=>{
    const pos=ids.indexOf(visibleIds[index]);
    b.setAttribute('aria-pressed',String(pos>=0));
    b.classList.toggle('primary',pos===0);
   });
  }
  for(const id of visibleIds){
   palette.append(button(tone(id),()=>{
    ids=ids.includes(id)?ids.filter(k=>k!==id):[...ids,id];
    render();
   }));
  }
  function apply(value){
   const next=new Map(saved);
   if(value)next.set(key,value);else next.delete(key);
   if(commit(next))dialog.close();
  }
  reset.disabled=!saved.has(key);
  reset.onclick=()=>apply(null);
  save.onclick=()=>apply(ids);
  render();dialog.showModal();
 }
 function list(){
  const box=el('color-list'),index=new Map();
  for(const item of items){
   const key=keyFor(item);
   if(saved.has(key)){
    if(!index.has(key))index.set(key,[]);
    index.get(key).push(item);
   }
  }
  box.replaceChildren();
  el('color-count').textContent=broken?say('保存データを読み込めません。','Unreadable data.'):say(saved.size+'件の外観',saved.size+' appearances');
  el('color-clear').disabled=el('color-export').disabled=!saved.size;
  for(const [key,ids] of saved){
   const group=index.get(key)||[],item=group[0];
   const row=button('',()=>edit(item,key));
   const label=document.createElement('span'),value=document.createElement('strong');
   label.textContent=item?slotOf(item)+'　'+group.map(nameOf).join(' / '):key;
   value.textContent=names(ids);
   row.append(label,value);box.append(row);
  }
 }
 el('manage-colors').onclick=()=>{feedback.textContent='';list();manager.showModal();};
 el('color-cancel').onclick=()=>dialog.close();
 el('color-close').onclick=()=>manager.close();
 el('color-clear').onclick=()=>{
  if(confirm(say('すべての手動補正を解除しますか？ コーデには影響しません。','Reset all manual colors? Saved outfits will be kept.'))&&commit(new Map()))feedback.textContent=say('すべて解除しました。','All overrides cleared.');
 };
 el('color-export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([encode(saved)],{type:'application/json'}));
  a.download='Vana-Colors.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 el('color-import').onclick=()=>el('color-file').click();
 el('color-file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  feedback.textContent='';
  try{
   if(file.size>2097152)throw Error();
   const incoming=decode(await file.text());
   if(!incoming.size)throw Error();
   const conflicts=[...incoming].filter(([key,ids])=>saved.has(key)&&String(saved.get(key))!==String(ids)).length;
   if(conflicts&&!confirm(say(conflicts+'件の既存の補正を上書きしますか？','Overwrite '+conflicts+' existing corrections?')))return;
   if(commit(new Map([...saved,...incoming])))feedback.textContent=say(incoming.size+'件を読み込みました。','Imported '+incoming.size+' appearances.');
  }catch{feedback.textContent=say('補正ファイルが無効です。変更はありません。','Invalid file. No changes made.');}
 };
 return {get:item=>saved.get(keyFor(item)),edit};
}

