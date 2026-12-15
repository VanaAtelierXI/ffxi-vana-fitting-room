// FFXI DAT metadata: section headers are 16 bytes; mesh occlusion lives at +3.
// Display classes are in each polygon material record. See SOURCE-NOTES.md.
export function sections(buffer){
 const v=new DataView(buffer),out=[];let p=0;
 while(p+16<=buffer.byteLength){
  const bits=v.getUint32(p+4,true),n=((bits>>>7)&0x7ffff)*16;
  if(!n)break;if(n<16||p+n>buffer.byteLength||out.length>=512)throw Error('不正なDATブロックです');
  out.push({type:bits&127,name:String.fromCharCode(...new Uint8Array(buffer,p,4)),start:p+16,end:p+n});p+=n;
 }return out;
}
export function info(buffer){
 const section=sections(buffer).find(s=>s.type===0x45);
 if(!section||section.end-section.start<16)return {};
 const b=new Uint8Array(buffer,section.start,16);
 return {
  weaponType:b[3]===0xff?null:b[3],
  weaponSubType:b[4]===0xff?null:b[4],
  grip:b[6]===0xff?null:b[6],
  waist:b[9]===0xff?0:b[9],
 };
}
const hides={2:[1],3:[1],4:[1,2,3],5:[1,2,3,4],6:[1,2,3],18:[5],34:[7],50:[6]};
export function applyOcclusion(parts){
 const hidden=new Set();let removed=0;
 for(const part of parts)for(const mesh of part.meshes)for(const type of hides[mesh.occludeType]??[])hidden.add(type);
 for(const part of parts){const before=part.meshes.length;part.meshes=part.meshes.filter(m=>!hidden.has(m.displayType));removed+=before-part.meshes.length;}
 return removed;
}
export function coveredSlots(selected,items){
 const covered=new Set();
 // Outer garments take precedence; selected items stay stored for removal later.
 for(const slot of [3,5,6,4,2]){
  if(covered.has(slot))continue;
  const item=items.find(i=>i.slot===slot&&i.id===selected.items?.[slot]);
  for(const target of item?.covers??[])if(target!==slot)covered.add(target);
 }return covered;
}
