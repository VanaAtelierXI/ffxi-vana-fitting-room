import {datPulse} from './dat-pulse.js';
// Interpret the additional geometry only when the expected effect records exist.
const chest=[0,50,28,28,55,5,5,38,38];
function torso(skeleton,pose,race){
 const j=chest[race],b=skeleton.matrices[j],m=pose[j];
 if(!b||!m)return;
 return (x,y,z)=>{
  const u=b[0]*x+b[1]*y+b[2]*z,v=b[4]*x+b[5]*y+b[6]*z,w=b[8]*x+b[9]*y+b[10]*z;
  return [0,1,2].map(k=>m[12+k]+m[k]*u+m[k+4]*v+m[k+8]*w);
 };
}
function records(buffer){
 const d=new DataView(buffer),blocks=[];
 for(let p=0;p+16<=d.byteLength;){
  const packed=d.getUint32(p+4,true),size=((packed>>>7)&524287)*16;
  if(!size||p+size>d.byteLength)break;
  const type=packed&127;
  if([1,5,7,25,31,32,33].includes(type))blocks.push({type,id:String.fromCharCode(...new Uint8Array(buffer,p,4)).trim(),at:p+16,size});
  p+=size;
 }
 return blocks;
}
function gyve(d,blocks,part,attach,race){
 const added=[];
 for(const [id,count,width] of [['hane',124,128],['wa',48,64]]){
  const block=blocks.find(b=>b.type===31&&(b.id===id||b.id.startsWith(id+'_')));
  const materialIndex=part.textures.length-(id==='wa'?1:2);
  if(!block||block.size!==48+108*count||d.getUint16(block.at+6,true)!==count||materialIndex<1||part.textures[materialIndex].width!==width)return;
  const vertices=[],uvs=[];
  const scale=race===8 ? .68 : 1;
  for(let i=0;i<count*3;i++){
   const p=block.at+30+i*36;
   const [x,y,z,u,v]=[0,4,8,28,32].map(k=>d.getFloat32(p+k,true));
   if(![x,y,z,u,v].every(n=>Math.abs(n)<3))return;
   vertices.push(...attach(-.12-z*scale,(y-.1)*scale,x*scale));
   uvs.push(u,1-v);
  }
  added.push({wing:true,gyve:true,materialIndex,vertices:new Float32Array(vertices),uvs:new Float32Array(uvs)});
 }
 part.meshes.push(...added);
}
const pulse={
 528:'shade',537:'water',603:'fire',591:'stone',596:'mist',498:'fire',
 538:'haze',536:'bolt',541:'spark',543:'ice',589:'wind',590:'bolt',
 483:'spark',775:'spark',756:'spark',777:'spark',774:'spark',776:'spark',
 478:'fire',847:'bolt',848:'haze',849:'ice',850:'stone',851:'fire',852:'bolt',853:'mist',854:'wind',855:'water',857:'mist'
};
export function equipmentFX(buffer,part,skeleton,pose,slot,model,race,battle){
 if(slot!==3&&(!(slot===7||slot===8)||!battle))return;
 const blocks=records(buffer),has=(type,id)=>blocks.some(b=>b.type===type&&b.id===id);
 if(slot===3){
  const attach=torso(skeleton,pose,race);
  if(!attach)return;
  if(model===410&&has(1,'prom'))gyve(new DataView(buffer),blocks,part,attach,race);
  const kind=has(1,'azte')?'eyes':has(1,'egyp')?'veil':has(1,'chai')?'gem':null;
  if(kind&&has(7,'!bd0')){
   const d=new DataView(buffer),centers=[];
   for(const b of blocks){
    if(b.type!==5||b.size<192||!(kind==='eyes'?b.id.startsWith('eye'):b.id==='gp00'))continue;
    const [x,y,z]=[164,168,172].map(k=>d.getFloat32(b.at+k,true));
    if([x,y,z].every(n=>Math.abs(n)<.5)){
     // Project onto the front of the posed chest instead of burying a glow inside the armor.
     const unit=[0,1,.92,1.12,1.04,.55,.55,.94,1.24][race];
     const origin=attach(0,(kind==='eyes'?-.09:-.04)*unit,z);
     const front=attach(1,(kind==='eyes'?-.09:-.04)*unit,z).map((v,k)=>v-origin[k]);
     let depth=0;
     for(const {vertices:v} of part.meshes)for(let j=0;j<v.length;j+=3){
      const dx=v[j]-origin[0],dy=v[j+1]-origin[1],dz=v[j+2]-origin[2];
      const t=dx*front[0]+dy*front[1]+dz*front[2];
      if(t>depth&&t<.35*unit&&dx*dx+dy*dy+dz*dz-t*t<(.085*unit)**2)depth=t;
     }
     centers.push(origin.map((v,k)=>v+front[k]*(depth+.018*unit)));
    }
   }
   if(centers.length)return {kind,centers};
  }
 }else{
  if(has(1,'aura')&&(has(7,'auon')||has(7,'auo1')))return {kind:has(32,'flmb')?'blue':'gold'};
  if(blocks.some(b=>b.type===7&&/^!w[01][012]$/.test(b.id))&&pulse[model]){
   try{
    const parsed=datPulse(buffer,blocks,part,pose,skeleton);
    if(parsed)return parsed;
   }catch{ /* Unsupported effect records must not prevent the base outfit from loading. */ }
   return {kind:pulse[model],fallback:true};
  }
 }
}



