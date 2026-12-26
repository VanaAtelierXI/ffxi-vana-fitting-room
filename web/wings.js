// Tartarus Platemail: static pcha effect, attached to the posed upper spine.
export function wings(buffer,part,skeleton,pose,race){
 const bone=[0,50,28,28,55,5,5,38,38][race];
 const bind=skeleton.matrices[bone],m=pose[bone];
 if(!bind||!m)return;
 const d=new DataView(buffer),f=o=>d.getFloat32(o,true);
 let wing,tex,anchor;
 for(let off=0;off+16<=d.byteLength;){
  const packed=d.getUint32(off+4,true),len=((packed>>>7)&0x7ffff)*16;
  if(len<16||off+len>d.byteLength)return;
  const id=d.getUint32(off),type=packed&127;
  if(id===0x70636861&&type===31&&len===8800)wing=off+16;
  if(id===0x70636861&&type===32&&len===17488)tex=off+16;
  if(id===0x77696c30&&type===5&&len===320)anchor=off+16;
  off+=len;
 }
 if(!wing||!tex||!anchor||d.getUint16(wing+6,true)!==81||d.getUint8(tex)!==177)return;
 const rgba=new Uint8Array(128*128*4);
 const palette=tex+61;
 for(let i=0;i<16384;i++){
  const p=palette+4*d.getUint8(palette+1024+i);
  for(let j=0;j<3;j++)rgba[4*i+j]=Math.min(255,d.getUint8(p+2-j)*1.15);
  rgba[4*i+3]=Math.min(255,d.getUint8(p+3)*2);
 }
 const scale=f(anchor+220)*([5,6].includes(race) ? .35 : 1);
 const spread=Math.abs(f(anchor+172)),back=f(anchor+164);
 if(!(scale>0&&scale<2&&spread<.4&&Math.abs(back)<.4))return;
 const materialIndex=part.textures.length;
 const vertices=[],uvs=[];
 for(const side of [-1,1])for(let i=0;i<243;i++){
  const p=wing+30+i*36;
  const x=f(p),y=f(p+4),z=f(p+8),u=f(p+28),v=f(p+32);
  if(![x,y,z,u,v].every(n=>Math.abs(n)<3))return;
  // Approximate the static spread in bind space and follow torso motion.
  const delta=[-back-.10*scale-x*scale*.45,scale*(y*.76-.11),side*(spread*.3+z*scale)];
  const local=[0,4,8].map(k=>delta.reduce((sum,a,j)=>sum+bind[k+j]*a,0));
  for(let j=0;j<3;j++)vertices.push(m[12+j]+local[0]*m[j]+local[1]*m[4+j]+local[2]*m[8+j]);
  uvs.push(u,1-v);
 }
 part.textures.push({width:128,height:128,rgba});
 part.meshes.push({vertices:new Float32Array(vertices),uvs:new Float32Array(uvs),materialIndex,wing:true});
}

