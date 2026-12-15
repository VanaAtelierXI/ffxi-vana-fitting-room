// OKLab from sRGB. Cache quantized samples in the worker across all four views.
const linear=Float64Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
const cache=new Uint8Array(32768);
export function tone(r,g,b){
 const index=(r>>3)*1024+(g>>3)*32+(b>>3);
 if(!cache[index])cache[index]=1+classify(linear[(r&248)+4],linear[(g&248)+4],linear[(b&248)+4]);
 return cache[index]-1;
}
function classify(r,g,b){
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 const L=.2104542553*l+.793617785*m-.0040720468*s;
 const a=1.9779984951*l-2.428592205*m+.4505937099*s;
 const y=.0259040371*l+.7827717662*m-.808675766*s;
 const c=Math.hypot(a,y),h=(Math.atan2(y,a)*180/Math.PI+360)%360;
 if(L<.19)return 0;
 if(c<.012+.034*L){
  if(L<.33)return 0;
  if(L>.85)return 2;
  return L>=.70&&y<.009?14:1;
 }
 if(h>=318||h<37){
  const blush=L>.59&&L>.48+1.32*c&&a>.035;
  if((h>=318&&h<350)||blush||(L>.63&&h>=350))return 10;
  return 3;
 }
 if(h<100&&L<.59)return 11;
 if(h>=66&&h<99&&L>=.59&&L<.90&&c>.072)return 13;
 if(h<72)return 4;
 if(h<112)return 5;
 if(h<177)return 6;
 if(h<232)return L<.43?12:7;
 if(h<285)return L<.51?12:8;
 return 9;
}
export function rankColors(counts,total){
 // Pool shaded reds into a dominant pink fabric. Keep a sizeable second
 // red panel distinct. Let strong fabric colors outrank near-neutral folds.
 if(counts[10]>=.20*total&&counts[3]<counts[10]*.88){
  counts[10]+=counts[3];counts[3]=0;
 }
 const score=k=>counts[k]*(k===1 ? .78 : k===0||k===2||k===14 ? .90 : 1);
 const ranked=Array.from(counts.keys()).sort((a,b)=>score(b)-score(a));
 return ranked.filter((k,i)=>i===0||counts[k]>=total*(k<=2||k===14 ? .20 : .14)).slice(0,3);
}
