// Read local FFXI effect resources. All offsets below are relative to section data.
export function datPulse(buffer,blocks,part,pose,skeleton){
 const d=new DataView(buffer),u=p=>d.getUint8(p),h=p=>d.getUint16(p,true),word=p=>d.getUint32(p,true);
 const id=p=>String.fromCharCode(u(p),u(p+1),u(p+2),u(p+3)).trim();
 function f(p){const x=d.getFloat32(p,true);if(!Number.isFinite(x)||Math.abs(x)>1e4)throw Error('effect float');return x;}
 const vec=p=>[f(p),f(p+4),f(p+8)];
 const textures=blocks.filter(b=>b.type===32);
 if(textures.length!==part.textures.length)return;
 const schedules=new Map(),curveCache=new Map(),models=new Map();
 for(const {type,at:a,size,id:name} of blocks){
  if(type!==7||!/^(lop[01]|loop)$/.test(name)||size<96)continue;
  const period=h(a+28);
  if(period<1||period>3600)continue;
  let start=0;
  for(let p=a+64;p+12<=a+size-16&&u(p)&&u(p+1);p+=u(p+1)*4){
   if(u(p+1)<2)break;
   if(u(p)===2&&u(p+1)>=4){
    const key=id(p+8);
    if(!schedules.has(key))schedules.set(key,[]);
    schedules.get(key).push({start,period,duration:h(p+6)});
   }
   start+=h(p+4);
  }
 }
 function curve(name){
  if(curveCache.has(name))return curveCache.get(name);
  const b=blocks.find(x=>x.type===25&&x.id===name);
  if(!b)return;
  const keys=[];
  for(let p=b.at;p+8<=b.at+b.size-16&&keys.length<256;p+=8){
   const t=f(p),v=f(p+4);
   if(t<0||t>1||t<(keys.at(-1)?.[0]??0))break;
   keys.push([t,v]);if(t>=.99999)break;
  }
  if(keys.length<2)return;
  curveCache.set(name,keys);return keys;
 }
 function resource(key){
  if(models.has(key))return models.get(key);
  const b=blocks.find(x=>[31,33].includes(x.type)&&x.id===key);
  if(!b||b.size<64)return;
  const flat=b.type===33,base=b.at+(flat?28:30),step=flat?24:36;
  const n=flat?6:3*h(b.at+6);
  if(!n||n>3000||base+n*step>b.at+b.size-16)return;
  const ref=b.at+(flat?8:14);
  const texture=textures.findIndex(x=>x.size>=48&&[0,4,8,12].every(j=>word(x.at+1+j)===word(ref+j)));
  if(texture<0)return;
  // Palette-indexed effects have a 61-byte header and graded alpha.
  const img=textures[texture],tex=part.textures[texture];
  if(u(img.at)===177&&img.size>=16+61+1024+tex.width*tex.height){
   const palette=img.at+61;
   for(let i=0;i<tex.width*tex.height;i++){
    const p=palette+4*u(palette+1024+i);
    for(let j=0;j<3;j++)tex.rgba[i*4+j]=u(p+2-j);
    tex.rgba[i*4+3]=Math.min(255,u(p+3)*2);
   }
  }
  const vertices=[],uv=[],colors=[];
  for(let i=0;i<n;i++){
   const p=base+i*step;
   const color=p+step-12;
   colors.push(u(color)/128,u(color+1)/128,u(color+2)/128,u(color+3)/128);
   vertices.push(...vec(p));uv.push(f(p+step-8),img.type===32&&u(img.at)===177?1-f(p+step-4):f(p+step-4));
  }
  const model={texture,vertices,uv,colors,flat:vertices.every((x,j)=>j%3!==2||Math.abs(x)<.0001)};
  models.set(key,model);return model;
 }
 const emitters=[];
 for(const b of blocks){
  if(b.type!==5||b.size<192||emitters.length>=20)continue;
  const a=b.at,end=a+b.size-16;
  const offsets=[116,120,124].map(k=>a+word(a+k)-16);
  if(offsets[0]<a+128||offsets[0]>=offsets[1]||offsets[1]>offsets[2]||offsets[2]>end)continue;
  const ops=new Map(),update=new Map();
  for(let stage=0;stage<2;stage++){
   for(let p=offsets[stage];p+4<=offsets[stage+1]&&u(p);){
    const len=(u(p+1)&31)*4;
    if(!len||p+len>offsets[stage+1])break;
    (stage?update:ops).set(u(p),{p:p+4,len:len-4});p+=len;
   }
  }
  const get=(k,len,map=ops)=>map.get(k)?.len>=len?map.get(k).p:0;
  const init=get(1,32);if(!init)continue;
  const key=id(init+8),model=resource(key);
  if(!model)continue;
  const life=h(init+30),interval=h(a+102)+1;
  if(!life||life>1800)continue;
  const vector=(k,def=[0,0,0],map)=>get(k,12,map)?vec(get(k,12,map)):def;
  const rgba=get(22,4);
  const curves={};
  for(let k=0x21;k<=0x2f;k++){
   const ref=get(k,8);
   if(ref){const keys=curve(id(ref+4));if(keys)curves[k]=keys;}
  }
  const joint=(h(a)>>4)&1023;
  const hand=joint===10||joint===11?skeleton.references?.[joint]:null;
  const matrix=pose[hand?.index??part.meshes[0]?.boneIndices?.[0]];
  if(!matrix)continue;
  const events=schedules.get(b.id)||[];
  const starts=[];
  const period=events[0]?.period||interval;
  for(const e of events)for(let t=0;t<=e.duration&&starts.length<120;t+=interval)starts.push((e.start+t)%period);
  if(!starts.length)starts.push(0);
  const area=get(31,20),child=get(68,8);
  emitters.push({name:b.id,child:child?id(child+4):null,tilt:vector(59),key,matrix,model,life,period,starts:[...new Set(starts)],interval,
   pos:vec(init+16).map((x,i)=>x+(hand?.offset[i]||0)),angleRange:vector(10),velocity:vector(2),variance:vector(3),rotation:vector(9),spin:vector(11),
   scale:vector(15,[1,1,1]),growth:vector(18),curves,
   scatter:area?vec(area+8).map(x=>Math.min(1,Math.abs(x*f(area+4)))):[0,0,0],
   tint:rgba?[0,1,2,3].map(i=>u(rgba+i)/128):[1,1,1,1],
   blend:get(30,4)?u(get(30,4)):0,
   billboard:model.flat&&(!get(9,12)||Math.abs(f(get(9,12)+4))<.001),
   count:Math.min(u(a+104)+1,6)});
 }
 // Linked generators inherit their parent's attachment. Continuous emission
 // within its lifetime is approximated by a bounded repeating schedule.
 const linked=[];
 for(const parent of emitters){
  if(!parent.child)continue;
  const child=emitters.find(e=>e.name===parent.child);
  if(!child||child===parent)continue;
  const starts=[];
  for(const t of parent.starts)for(let j=0;j<Math.min(parent.period,parent.life)&&starts.length<120;j+=child.interval)starts.push((t+j)%parent.period);
  linked.push({...child,starts,period:parent.period,pos:child.pos.map((x,k)=>x+parent.pos[k]),scatter:parent.scatter});
 }
 if(linked.length){
  const names=new Set(linked.map(e=>e.name));
  return {kind:'dat',emitters:emitters.filter(e=>!names.has(e.name)).concat(linked)};
 }
 if(emitters.length)return {kind:'dat',emitters};
}
