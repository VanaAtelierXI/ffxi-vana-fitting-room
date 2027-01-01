import * as T from './vendor/three.module.js';
function sample(keys,t,base){
 if(!keys)return base;
 if(t<=keys[0][0])return keys[0][1];
 for(let i=1;i<keys.length;i++){
  const [x,y]=keys[i], [a,b]=keys[i-1];
  if(x>=t&&x>a)return b+(y-b)*(t-a)/(x-a);
 }
 return keys.at(-1)[1];
}
const clamp=(x,n)=>Math.max(-n,Math.min(n,x));
export function drawDat(group,part,updates,camera,still){
 const world=new T.Quaternion(),view=new T.Quaternion();
 let budget=128;
 for(const e of part.fx.emitters){
  const {model,life,period,starts,curves}=e;
  const tex=part.textures[model.texture];
  const map=new T.DataTexture(new Uint8Array(tex.rgba),tex.width,tex.height);
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(model.vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(model.uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(model.colors,4));
  const matrix=new T.Matrix4().fromArray(e.matrix);
  const rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(matrix));
  const active=[];
  // Reuse a bounded pool. Include tails that extend into the next loop.
  for(let cycle=0;cycle<Math.ceil(life/period)&&active.length<32&&budget;cycle++)
   for(const start of starts)for(let j=0;j<e.count&&active.length<32&&budget;j++){
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexColors:true,blending:T.NormalBlending});
    // The preview uses transparent WebGL over a separate backdrop. Black in
    // additive sprites must contribute no coverage to the composited canvas.
    if(e.blend!==68)mat.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float lightness=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
      diffuseColor.a*=min(1.,lightness);
      diffuseColor.rgb/=max(.001,lightness);`);
    };
    mat.forceSinglePass=true;
    const obj=new T.Mesh(geo,mat);obj.userData.emitter=e.name;obj.renderOrder=3;
    group.add(obj);budget--;
    const seed=active.length+1;
    const jitter=[1,2,3].map(i=>Math.sin(seed*87.13+i*17.97));
    active.push({obj,start,cycle,jitter});
   }
  updates.push(seconds=>{
   // Static previews sample a visible point rather than a gap between bursts.
   const frames=still?starts[0]+life*.21:seconds*60;
   for(const {obj,start,cycle,jitter} of active){
    const age=((frames-start)%period+period)%period+cycle*period;
    obj.visible=age<life;
    if(!obj.visible)continue;
    const t=age/life,mat=obj.material;
    const alpha=sample(curves[45],t,e.tint[3]*.5);
    mat.opacity=Math.min(1,Math.max(0,2*alpha));
    obj.visible=mat.opacity>.001;
    if(!obj.visible)continue;
    for(let k=0;k<3;k++){
     const drift=(e.velocity[k]+jitter[k]*e.variance[k])*age;
     obj.position.setComponent(k,clamp(e.pos[k]+e.scatter[k]*jitter[k]*.55+drift,4));
     obj.scale.setComponent(k,clamp(sample(curves[39+k],t,e.scale[k]+age*e.growth[k]),4));
    }
    obj.position.applyMatrix4(matrix);
    mat.color.setRGB(...e.tint.slice(0,3).map((c,k)=>Math.max(0,clamp(sample(curves[42+k],t,c*.5)*2,2))));
    obj.rotation.set(...e.rotation.map((a,k)=>a+e.tilt[k]+e.angleRange[k]*jitter[k]+e.spin[k]*age));
    if(e.billboard){
     group.getWorldQuaternion(world);camera.getWorldQuaternion(view);
     obj.quaternion.premultiply(world.invert().multiply(view));
    }else obj.quaternion.premultiply(rotation);
   }
  });
  if(!budget)break;
 }
}
