import {items} from './items.js';
import {models} from './catalog.js';
import {normalize} from './item-search.js';

export const tables=['ROM/0/7.DAT','ROM/118/109.DAT','ROM/0/6.DAT','ROM/118/108.DAT','ROM/286/72.DAT','ROM/286/73.DAT'];
const ranges=[[10240,6144],[16384,6656],[23040,5632]];
const jp=new TextDecoder('shift-jis',{fatal:true}), en=new TextDecoder('ascii');
const slots={16:2,32:3,64:4,128:5,256:6,2:8};
const decode=b=>(b>>5|b<<3)&255;
const u16=(a,i)=>a[i]+256*a[i+1];
const base=s=>normalize(s).replace(/\+\d+$/,'');
export const baseIds=new Set(items.map(i=>i.id));
const key=i=>[i.slot,i.wtype||'',base(i.name),base(i.en)].join('|');
const families=new Map();
for(const item of items){
 const k=key(item);
 if(!families.has(k))families.set(k,[]);
 families.get(k).push(item);
}
function label(buf,start,decoder){
 const end=buf.indexOf(0,start);
 if(end<=start||end>=192)return '';
 return decoder.decode(buf.subarray(start,end)).trim();
}
export function unpack(raw,group,full,icons){
 const [start,count]=ranges[group], stride=full?5120:200;
 if(raw.length!==stride*count)throw Error('Unsupported table size');
 const data=new Uint8Array(count*200);
 for(let k=0;k<count;k++){
  const off=k*stride;
  for(let j=0;j<200;j++)data[k*200+j]=decode(raw[off+j+(full&&j>=192?461:0)]);
  if(u16(data,k*200)!==start+k||u16(data,k*200+2)!==0)throw Error('Unexpected record ID');
  if(full&&icons&&decode(raw[off+661])===40&&decode(raw[off+665])===32&&decode(raw[off+669])===32&&decode(raw[off+675])===8){
   icons.set(start+k,{bytes:raw.slice(off+701,off+2749).map(decode)});
  }
 }
 return data;
}
export function collect(group,ja,eng){
 const [start,count]=ranges[group], records=new Map();
 for(let k=0;k<count;k++){
  const a=ja.subarray(k*200,k*200+200),b=eng.subarray(k*200,k*200+200);
  const id=start+k,mask=u16(a,18),kind=u16(a,10),weapon=kind===4;
  if(kind!==u16(b,10)||mask!==u16(b,18))throw Error('Tables out of sync');
  const slot=weapon&&[1,3].includes(mask)?7:kind===5?slots[mask]:null;
  if(!slot||weapon&&(a[38]<1||a[38]>12))continue;
  const offset=weapon?108:96;
  if(u16(a,offset-48)!==2||u16(b,offset-48)!==5)continue;
  let name;
  try{name=label(a,offset,jp)}catch{continue}
  const english=label(b,offset+24,en);
  if(!name||!english||name==='.'||english==='.'||/[\u0000-\u001f]/.test(name+english))continue;
  const ref=en.decode(a.subarray(192)).trim();
  const record={id,name,en:english,slot,ref:/^\d+$/.test(ref)?Number(ref):null,mask};
  if(weapon)record.wtype=String(a[38]);
  if(slot===8)record.wtype='shield';
  records.set(id,record);
 }
 return records;
}
// Never infer a new model from an icon alone. Both names must match a known
// upgrade family, with one appearance and an identical in-game icon.
export function resolveEquipment(records,icons){
 const extra=[],missing=[],seen=new Set();
 const identity=i=>[i.slot,i.model,normalize(i.name)].join('|');
 for(const item of items)seen.add(identity(item));
 for(const row of records.values()){
  if(baseIds.has(row.id))continue;
  const candidates=families.get(key(row))||[];
  const icon=icons.get(row.id)?.bytes;
  const match=icon&&row.ref&&candidates.find(item=>{
   const old=records.get(item.id),bytes=icons.get(item.id)?.bytes;
   return old&&key(old)===key(row)&&old.ref===row.ref&&bytes&&bytes.length===icon.length&&bytes.every((v,i)=>v===icon[i]);
  });
  if(!match||new Set(candidates.map(i=>i.model)).size!==1||match.appearanceHint||!hasModel(row.slot,match.model)){
   missing.push({id:row.id,name:row.name,en:row.en,slot:row.slot});continue;
  }
  const signature=identity({...row,model:match.model});
  if(seen.has(signature))continue;
  seen.add(signature);
  const {mask,ref,...info}=row;
  extra.push({...info,model:match.model,appearanceHint:'同名・同部位・同一アイコン'});
  if(mask===3&&row.slot===7&&items.some(i=>i.id===match.id&&i.slot===8&&i.model===match.model)&&hasModel(8,match.model)){
   extra.push({...extra.at(-1),slot:8});
  }
 }
 return {extra,missing};
}
function hasModel(slot,model){
 return typeof model==='string'&&model!=='0'&&[1,2,3,4,5,6,7,8].some(r=>Object.hasOwn(models[r+':'+slot]||{},model));
}
export function validSnapshot(s){
 return s&&typeof s.stamp==='string'&&Number.isFinite(s.date)&&Array.isArray(s.missing)&&s.missing.every(i=>i&&Number.isInteger(i.id)&&typeof i.name==="string"&&typeof i.en==="string")&&Array.isArray(s.extra)&&
  s.extra.every(i=>Number.isInteger(i.id)&&!baseIds.has(i.id)&&typeof i.name==='string'&&typeof i.en==='string'&&hasModel(i.slot,i.model))&&
  s.revisions&&typeof s.revisions==='object';
}

