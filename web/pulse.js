import * as T from './vendor/three.module.js';
// Original preview animations. Positions come from the posed weapon surface.
const styles={
 bolt:[0x88caff,.06,.04],fire:[0xff732a,.105,.16],water:[0x62cdff,.055,.09],
 ice:[0xc3faff,.046,-.13],stone:[0xe9b57e,.048,-.15],shade:[0x261937,.155,.095],
 mist:[0xb2a5fb,.12,.09],haze:[0xb1f9eb,.095,.07],spark:[0xffe6a4,.054,.05],
 wind:[0x75ffe1,.08,.115],blue:[0x669aff,.07,.09],gold:[0xffbc54,.07,.09],
 eyes:[0xff7041,.094,0],gem:[0xf5db85,.13,0],veil:[0xcc88ff,.15,0]
};
export function addFX(group,part,updates){
 const {kind,centers}=part.fx;
 const [color,size,drift]=styles[kind];
 const points=[];
 if(centers)for(const c of centers)points.push(new T.Vector3(...c));
 else for(const m of part.meshes){
  const v=m.vertices,step=3*Math.max(1,Math.floor(v.length/1800));
  for(let i=0;i<v.length;i+=step)points.push(new T.Vector3().fromArray(v,i));
 }
 if(!points.length)return;
 const count=centers?points.length:kind==='shade'?44:64;
 const xyz=new T.BufferAttribute(new Float32Array(count*3),3);
 const geo=new T.BufferGeometry();geo.setAttribute('position',xyz);
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:['shade','stone'].includes(kind)?T.NormalBlending:T.AdditiveBlending,
  uniforms:{tint:{value:new T.Color(color)},power:{value:1},radius:{value:size}},
  vertexShader:`uniform float radius;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;
   gl_PointSize=clamp(radius*900./max(.1,-p.z),2.,120.);
  }`,
  fragmentShader:`uniform vec3 tint;uniform float power;
  void main(){
   vec2 q=gl_PointCoord-.5;
   float r=length(q)*2.;
   float a=pow(max(0.,1.-r),2.);
   gl_FragColor=vec4(tint,power*a);
   #include <colorspace_fragment>
  }`
 });
 const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;cloud.renderOrder=3;group.add(cloud);
 updates.push(t=>{
  for(let j=0;j<count;j++){
   const phase=t*.76+j*.618034,age=phase%1;
   const p=points[centers?j:(j*137+Math.floor(phase)*83)%points.length];
   const d=centers?0:Math.sin(Math.PI*age)*.035;
   xyz.setXYZ(j,p.x+d*Math.sin(j+age*5),p.y-drift*age,p.z+d*Math.cos(j+age*5));
  }
  xyz.needsUpdate=true;
  mat.uniforms.power.value=(centers?1.25:kind==='shade' ? .7 : .53)+.22*Math.sin(t*3.3);
  mat.uniforms.radius.value=size*(1+.15*Math.sin(t*4));
 });
 if(kind!=='bolt')return;
 const far=a=>points.reduce((b,c)=>c.distanceToSquared(a)>b.distanceToSquared(a)?c:b);
 const a=far(points[0]),b=far(a);
 const lineGeo=new T.BufferGeometry(),path=new T.BufferAttribute(new Float32Array(57),3);
 lineGeo.setAttribute('position',path);
 const arc=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xbaedff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 arc.frustumCulled=false;arc.renderOrder=4;group.add(arc);
 updates.push(t=>{
  const k=Math.floor(t*9);
  arc.material.opacity=.48+.4*Math.sin(t*11);
  for(let i=0;i<19;i++){
   const u=i/18,d=.045*Math.sin(u*Math.PI);
   path.setXYZ(i,a.x+(b.x-a.x)*u+d*Math.sin(i*17+k),a.y+(b.y-a.y)*u+d*Math.cos(i*7+k),a.z+(b.z-a.z)*u+d*Math.cos(i*19-k));
  }
  path.needsUpdate=true;
 });
}
