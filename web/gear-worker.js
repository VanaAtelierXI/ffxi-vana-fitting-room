// 装備判定モデル（1回の推論で頭・胴・両手・両脚・両足を同時に判定）。外部通信なし・WASM実行。
import * as ort from './vendor/ort/ort.wasm.min.mjs';
import {INDEX} from './gear-index.js';
ort.env.wasm.wasmPaths=new URL('./vendor/ort/',import.meta.url).href;
ort.env.wasm.numThreads=1;ort.env.logLevel='error';
let session;
async function load(){
 const res=await fetch(new URL('./models/gearnet.onnx',import.meta.url));
 if(!res.ok)throw Error('model '+res.status);
 return ort.InferenceSession.create(new Uint8Array(await res.arrayBuffer()),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
self.onmessage=async({data})=>{
 try{
  const s=await (session??=load().catch(e=>{session=null;throw e}));
  const {images,size:[w,h],race}=data;
  let sum;
  // 切り出しを少しずつ変えた画像の結果を平均して、枠のずれに強くする
  for(const px of images){
   const x=new Float32Array(3*w*h);
   for(let i=0,n=w*h;i<n;i++){x[i]=px[i*4];x[n+i]=px[i*4+1];x[2*n+i]=px[i*4+2];}
   const out=(await s.run({image:new ort.Tensor('float32',x,[1,3,h,w]),race:new ort.Tensor('int64',BigInt64Array.of(BigInt(race)),[1])})).scores.data;
   if(sum)for(let i=0;i<out.length;i++)sum[i]+=out[i];else sum=Float32Array.from(out);
  }
  const slots={};
  for(let slot=2;slot<=6;slot++){
   const [start,paths]=INDEX[race+':'+slot];
   const v=paths.map((_,i)=>sum[(start+i)*5+slot-2]/images.length),max=Math.max(...v);
   const e=v.map(a=>Math.exp(a-max)),total=e.reduce((a,b)=>a+b,0);
   slots[slot]=paths.map((p,i)=>[p,e[i]/total]);
  }
  self.postMessage({slots});
 }catch(e){self.postMessage({error:e?.message||String(e)});}
};
