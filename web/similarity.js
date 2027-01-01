/* Compare without using item names. A smooth log response reduces global lighting
   changes. Colour opponents retain hue when shadows darken the whole outfit. */
const N=128*128;
const log=Float32Array.from({length:256},(_,i)=>Math.log(20+i)*55);
const linear=Uint8Array.from({length:256},(_,i)=>Math.round(255*(i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)));
function features(){
 return {y:new Float32Array(N),u:new Float32Array(N),v:new Float32Array(N),edge:new Float32Array(N)};
}
function pixel(f,i,r,g,b){
 f.y[i]=log[(r+2*g+b)>>2];f.u[i]=log[r]-log[g];f.v[i]=log[b]-log[g];
}
export function targetFeatures(rgba){
 const f=features();
 for(let i=0;i<N;i++)if(rgba[4*i+3])pixel(f,i,rgba[4*i],rgba[4*i+1],rgba[4*i+2]);
 const {edge,y}=f;
 for(let i=129;i<N-129;i++)edge[i]=Math.min(1,(Math.abs(y[i-1]-y[i+1])+Math.abs(y[i-128]-y[i+128]))/36);
 return f;
}
const scratch=features();
function reference(a){
 const f=scratch,offset=[];f.y.fill(0);
 for(let j=0;j<a.length;j+=5){
  const i=a[j+1]*128+a[j];offset.push(i);
  pixel(f,i,linear[a[j+2]],linear[a[j+3]],linear[a[j+4]]);
 }
 const {edge,y}=f;
 for(const i of offset){
  const l=y[i-1],r=y[i+1],t=y[i-128],b=y[i+128];
  edge[i]=l&&r&&t&&b?Math.min(1,(Math.abs(l-r)+Math.abs(t-b))/36):1;
 }
 return {...f,offset};
}
function metric(a,t,index,dx,dy,sx,sy,step,slot,frontHands){
 let outline=0,border=0,intensity=0,contrast=0,pattern=0,lum=0,lum2=0,col=0,edges=0,dot=0,z=0,zz=0,n=0,miss=0;
 for(let k=0;k<index.length;k+=step){
  const i=index[k],x=(i&127),y=i>>7;
  const j=i+Math.round((x-64)*sx+dx)+128*Math.round((y-64)*sy+dy);
  if(!t.y[j]){miss++;continue}
  const l=a.y[i]-255,m=t.y[j]-255;
  if(slot===6||slot===2){
   intensity+=Math.min(36,Math.abs(l-m+6));
   if(a.y[i-128]&&a.y[i+128]&&a.y[i-1]&&a.y[i+1]){
    contrast+=a.edge[i]-t.edge[j];
    pattern+=Math.abs(a.edge[i]-t.edge[j]);
   }
  }
  if(frontHands){
   const side=x<64?-1:1;
   if(!a.y[i+side]&&t.y[j+3*side]){
    outline+=Math.min(1,Math.abs(t.y[j+3*side]-t.y[j-2*side])/42);
    border++;
   }
  }
  lum+=l;lum2+=l*l;z+=m;zz+=m*m;dot+=l*m;
  const u=a.u[i]-t.u[j],v=a.v[i]-t.v[j];
  col+=Math.min(26,Math.sqrt(u*u+v*v));
  edges+=a.edge[i]*(1-t.edge[j]);
  n++;
 }
 if(n<1)return 100;
 const diff=(lum-z)/n,va=Math.max(0,(lum2-lum*lum/n)/n),vb=Math.max(0,(zz-z*z/n)/n),cov=(dot-lum*z/n)/n;
 const detail=slot===6||slot===2?(intensity*.45+Math.abs(contrast)*48+pattern*8)/n:0;
 const texture=(2*cov+65)/(va+vb+65);
 if(slot===2){
  const corr=(cov+8)/Math.sqrt((va+8)*(vb+8));
  return (intensity*1.15+col*.95+edges*18)/n+(1-corr)*8+Math.abs(diff+6)*.12+miss/(n+miss)*45;
 }
 if(frontHands){
  const deviation=Math.sqrt(Math.max(0,va+vb-2*cov));
  return deviation*.43+Math.abs(diff+6)*.24+col/n*1.15+edges/n*16+
    32*(1-texture)+miss/(n+miss)*60-9*outline/(border+3);
 }
 return detail+Math.sqrt(Math.max(0,va+vb-2*cov))*.29+Math.abs(diff+6)*.33+col/n*.74+edges/n*7+16*(1-texture)+miss/(n+miss)*45;
}
function align(a,t,index,slot,frontHands){
 if(!index.length)return 85;
 let best=Infinity,bx=0,by=0,bs=0,bt=0;
 const step=Math.max(1,Math.floor(index.length/(slot===2?150:frontHands?160:64)));
 function trial(dx,dy,sx,sy,stride){
  const d=metric(a,t,index,dx,dy,sx,sy,stride,slot,frontHands)+(slot===2?.45:frontHands?.65:slot===4||slot===6?.225:.45)*(Math.abs(dx)+Math.abs(dy))+(slot===2||slot===6?3:8)*(Math.abs(sx)+Math.abs(sy));
  if(d<best){best=d;bx=dx;by=dy;bs=sx;bt=sy}
 }
 const range=frontHands?8:slot===4||slot===6?12:slot===2?6:4;
 for(let x=-range;x<=range;x+=range>4?2:1)for(let y=-range;y<=range;y+=range>4?2:1)trial(x,y,0,0,step);
 const X=bx,Y=by;
 best=Infinity;
 for(let dx=X-1;dx<=X+1;dx++)for(let dy=Y-1;dy<=Y+1;dy++)
  for(const sx of (slot===2?[-.16,-.08,0,.08,.16]:[-.14,0,.14]))for(const sy of (slot===2?[-.12,-.06,0,.06,.12]:[-.055,0,.055]))trial(dx,dy,sx,sy,step);
 // A boot opening should coincide with an edge at its projected height.
 if(slot===6){
  let top=128;
  for(const i of index)top=Math.min(top,i>>7);
  let edge=0,n=0;
  for(const i of index){
   const y=i>>7;
   if(y>top+2)continue;
   const j=i+Math.round(((i&127)-64)*bs+bx)+128*Math.round((y-64)*bt+by);
   edge+=t.edge[j]||0;n++;
  }
  if(n)best+=(1-edge/n)*.5;
 }
 if(slot===3||slot===6)best+=(slot===6?.06:.32)*bands(a,t,index,bx,by,bs,bt,slot);
 return best;
}
// Compare visible colour coverage against the scene to either side.
function coverage(a,t,slot){
 const head=slot===2;
 let error=0,count=0;const colors=[[],[]];
 for(let y=head?25:32;y<(head?55:78);y++){
  const base=128*y;
  const delta=head?49:32,w=head?38:20;
  let yl=0,ul=0,vl=0;
  for(const side of [-1,1])for(let j=-4;j<=4;j++){
   const k=base+64+delta*side+j;
   yl+=t.y[k]/18;ul+=t.u[k]/18;vl+=t.v[k]/18;
  }
  for(let x=-w;x<=w;x++){
   const i=base+64+x;
   const diff=Math.abs(t.y[i]-yl)+Math.abs(t.u[i]-ul)+Math.abs(t.v[i]-vl);
   if(!t.y[i])continue;
   const fg=Math.min(1,Math.max(0,(diff-12)/18));
   if(a.y[i])error+=1-fg;
   else error+=fg;
   if(!head&&Math.abs(x)<8&&y<53){
    if(a.y[i])colors[0].push([a.y[i],a.u[i],a.v[i]]);
    if(fg>.25)colors[1].push([t.y[i],t.u[i],t.v[i]]);
   }
   count++;
  }
 }
 if(head){
  // Estimate the width of the crown independently from the centre colour.
  const observed=crownWidth(t);
  if(observed<40)return error/Math.max(1,count)*.24;
  const xs=a.offset.map(i=>i&127).sort((a,b)=>a-b);
  const projected=xs[Math.floor(xs.length*.97)]-xs[Math.floor(xs.length*.03)];
  return error/Math.max(1,count)+Math.min(36,Math.abs(projected-observed))/140;
 }
 let palette=0;
 if(colors.every(c=>c.length>12)){
  for(const c of colors)c.sort((a,b)=>a[0]-b[0]);
  for(let j=0;j<10;j++){
   const [p,q]=colors.map(c=>c[Math.floor(c.length*(j+.5)/10)]);
   palette+=Math.min(65,Math.abs(p[0]-q[0]+6)*.45+Math.abs(p[1]-q[1])+Math.abs(p[2]-q[2]));
  }
 }
 return error/Math.max(1,count)+palette/1700;
}

// A narrow dark band below the hairline can be eyewear. Check the eye
// line separately so a small patch is not penalized for leaving hair visible.
function eyeEvidence(t){
 let best=0;
 for(let y=47;y<=57;y++){
  let left=0,right=0,above=0,below=0;
  for(let x=-8;x<8;x++){
   const i=y*128+64+x;
   if(x<0)left+=t.y[i]/8;else right+=t.y[i]/8;
   above+=t.y[i-128*9]/16;below+=t.y[i+128*5]/16;
  }
  const dark=Math.min(left,right);
  best=Math.max(best,Math.min(1,(above-dark-10)/24,(below-dark+Math.abs(left-right))/10));
 }
 return best;
}
function eyeScore(a,t){
 const xs=a.offset.map(i=>i&127),ys=a.offset.map(i=>i>>7);
 if(crownWidth(t)>=40)return null;
 const width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys);
 if(width>30||Math.min(...ys)<44||Math.max(...ys)>65)return null;
 let left=0,right=0,dark=0;
 for(const i of a.offset){
  if((i&127)<64)left++;else right++;
  dark+=Math.max(0,Math.min(1,(255-a.y[i])/45));
 }
 const asymmetry=Math.abs(left-right)/xs.length;
 const evidence=eyeEvidence(t);
 const patch=Math.min(1,height/6)*Math.min(1,asymmetry*3)*dark/xs.length;
 return 80-26*evidence-38*patch*evidence;
}
// Match horizontal details at the fitted position: collar, chest, hem,
// boot shaft and straps. Compare local light changes and gold highlights.
function bands(a,t,index,dx,dy,sx,sy,slot){
 let sum=0,n=0;
 for(const i of index){
  const x=i&127,y=i>>7;
  if(slot===3&&y>52&&y<64)continue;
  const j=i+Math.round((x-64)*sx+dx)+128*Math.round((y-64)*sy+dy);
  if(!t.y[j]||!a.y[i-256]||!t.y[j-256])continue;
  const shine=Math.max(0,a.u[i]-a.v[i]);
  const metal=Math.abs(shine-Math.max(0,t.u[j]-t.v[j]));
  sum+=Math.min(40,Math.abs(a.y[i]-a.y[i-256]-t.y[j]+t.y[j-256]))+metal*.6;
  n++;
 }
 return n?sum/n:18;
}
export function compare(views,t,slot,angle=0,race=0){
 // Oblique projections can make symmetrical glasses look one-sided.
 if(angle===0&&slot===2&&views[0]?.length&&views[0].length<900){
  const small=eyeScore(reference(views[0]),t);
  if(small!==null)return small;
 }
 let best=Infinity;
 for(const view of views){
  if(!view.length)continue;
  const a=reference(view);let idx=a.offset;
  if(slot===4){
   // Retain the forearm for alignment; give covered wrists extra weight.
   const wrist=idx.filter(i=>(i>>7)>=72&&!(a.u[i]>8&&a.v[i]<-4&&a.y[i]>253));
   if(wrist.length>90)idx=idx.concat(wrist.filter((_,j)=>j%4===0));
  }
  if(slot===6)idx=idx.filter(i=>(i>>7)>=48);
  if(!idx.length)continue;

  let score;
  if((slot===4||slot===6)&&idx.some(i=>(i&127)<64)&&idx.some(i=>(i&127)>=64)){
   // Side views overlap. Only score the outward silhouette on frontal hands.
   // Tarutaru arms have different proportions in the fixed hand crop.
   const frontHands=slot===4&&angle===0&&race!==5&&race!==6;
   const left=align(a,t,idx.filter(i=>(i&127)<64),slot,frontHands);
   const right=align(a,t,idx.filter(i=>(i&127)>=64),slot,frontHands);
   score=(left+right)*.5;
   if(frontHands)score-=.32*Math.abs(left-right);
  }else score=align(a,t,idx,slot);
  if(slot===2||slot===3)score+=coverage(a,t,slot)*(slot===2?110:120);
  best=Math.min(best,score+Math.max(0,1-idx.length/([0,0,430,360,400,160,440][slot]))*(slot===2?30:9));
 }
 return best;
}

function crownWidth(t){
  const widths=[];
  for(let y=37;y<=54;y++){
   let width=0;
   for(let x=-40;x<=40;x++){
    const i=y*128+64+x,side=y*128+(x<0?15:113);
    if(Math.abs(t.u[i]-t.u[side])+Math.abs(t.v[i]-t.v[side])>13)width++;
   }
   widths.push(width);
  }
  widths.sort((a,b)=>a-b);
  const observed=widths[12];
  return observed;
}


// Full outfit comparison. Pixel differences between dressed variants define
// the visible area of a slot after sleeves, hems and boots have occluded it.
function visibleMask(frames,slot,race){
 const small=race===5||race===6;
 const bands=small?[[0,55],[48,91],[61,95],[79,109],[91,120]]:
  [[5,36],[24,80],[39,88],[48,109],[66,120]];
 const [top,bottom]=bands[slot-2],points=[];
 for(let i=top*128;i<bottom*128;i++){
  const f=frames[0];
  if(frames.some(g=>Math.abs(g.y[i]-f.y[i])+Math.abs(g.u[i]-f.u[i])+Math.abs(g.v[i]-f.v[i])>5))points.push(i);
 }
 return points;
}
function dressedFrame(samples){
 const f=features();
 for(let j=0;j<samples.length;j+=5){
  const i=samples[j+1]*128+samples[j];
  pixel(f,i,linear[samples[j+2]],linear[samples[j+3]],linear[samples[j+4]]);
 }
 return f;
}
// Estimate displacement of each arm or leg by matching projected edges.
function locate(points,f,t,range){
 const boundary=points.filter(i=>f.y[i]&&(!f.y[i-1]||!f.y[i+1]||!f.y[i-128]||!f.y[i+128]));
 if(boundary.length<6)return 0;
 let best=-Infinity,offset=0;
 for(let dy=-range;dy<=range;dy++)for(let dx=-range;dx<=range;dx++){
  const delta=128*dy+dx;
  let score=0;
  for(const i of boundary)score+=t.edge[i+delta]||0;
  score=score/boundary.length-.021*(Math.abs(dx)+Math.abs(dy));
  if(score>best){best=score;offset=delta}
 }
 return offset;
}
function outfitLoss(f,t,points,base){
 let sum=0,n=0;
 for(const i of points){
  const j=i+base;
  if(!t.y[j])continue;
  if(!f.y[i]){
   const side=(i&127)<64?8:119;
   const bg=(j&~127)+side;
   sum+=Math.min(40,Math.abs(t.y[j]-t.y[bg])*.6+Math.abs(t.u[j]-t.u[bg])+Math.abs(t.v[j]-t.v[bg]));
  }else{
   const color=Math.hypot(f.u[i]-t.u[j],f.v[i]-t.v[j]);
   const edge=f.y[i-1]&&f.y[i+1]?Math.min(1,Math.abs(f.y[i-1]-f.y[i+1])/36):1;
   sum+=Math.min(48,Math.abs(f.y[i]-t.y[j]+6)*.55+color)+Math.abs(edge-t.edge[j])*9;
  }
  n++;
 }
 return n?sum/n:0;
}
export function rerank(groups,t,race,angle){
 for(const group of groups){
  if(group.length<2||group.some(v=>!v.full?.length))continue;
  const slot=group[0].item.slot,frames=group.map(v=>dressedFrame(v.full));
  const mask=visibleMask(frames,slot,race);
  if(mask.length<20)continue;
  const split=(slot===4||slot===5||slot===6)&&angle%180===0;
  const regions=(split?[mask.filter(i=>(i&127)<64),mask.filter(i=>(i&127)>=64)]:[mask]).filter(p=>p.length>=10);
  if(!regions.length)continue;
  const losses=frames.map(f=>regions.reduce((sum,p)=>sum+outfitLoss(f,t,p,locate(p,f,t,slot===4?6:4)),0)/regions.length);
  const mean=losses.reduce((a,b)=>a+b,0)/losses.length;
  // In profile the near arm often covers the torso and upper legs.
  const profile=angle%180!==0&&(slot===3||slot===5);
  const weight=(profile?.25:1)*[0,0,.28,.65,1,(race===5||race===6)?.35:.1,.65][slot];
  group.forEach((v,i)=>{v.score+=weight*Math.max(-12,Math.min(12,losses[i]-mean))});
 }
}



// Local, class-balanced ridge classifier. Training receives only labelled DAT
// projections. A class is one model path, independent of item name or upgrade.
function descriptor(f,cells,dx,dy,light=0){
 const out=new Float32Array(cells.length*4);
 let j=0;
 for(const c of cells){
  let y=0,u=0,v=0,e=0,n=0;
  for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++){
   const i=c+dx+col+(dy+row)*128;
   if(!f.y[i])continue;
   y+=f.y[i];u+=f.u[i];v+=f.v[i];e+=f.edge[i];n++;
  }
  // Uncovered cells are neutral, so that the backdrop is not a label.
  if(n>=5){
   const coverage=Math.min(1,n/16);
   out[j]=coverage*(y/n+light-247)/43;
   out[j+1]=coverage*u/n/15;
   out[j+2]=coverage*v/n/15;
   out[j+3]=coverage*(e/n-.36)*1.7;
  }
  j+=4;
 }
 return out;
}
function dot(a,b){
 let sum=0;
 for(let i=0;i<a.length;i++)sum+=a[i]*b[i];
 return sum;
}
export function trainLooks(groups){
 if(groups.length<8)return null;
 // Learn the visible region for this race, direction and slot.
 const counts=new Uint32Array(32*32);
 for(const views of groups)for(const a of views){
  for(let j=0;j<a.length;j+=5)counts[(a[j]>>2)+32*(a[j+1]>>2)]++;
 }
 const cells=Array.from(counts.keys()).filter(i=>counts[i]>0&&(i&31)>0&&(i&31)<31&&i>=32&&i<992)
  .sort((a,b)=>counts[b]-counts[a]).slice(0,48).map(i=>((i&31)*4+2)+128*((i>>5)*4+2));
 if(cells.length<4)return null;
 const dim=cells.length*4;
 const gram=Array.from({length:dim},()=>new Float64Array(dim));
 let examples=0;
 const means=groups.map(views=>{
  const vectors=[];
  for(const view of views){
   if(!view.length)continue;
   const f=reference(view);
   for(const [x,y,l] of [[0,0,6],[-2,1,-8],[2,-1,20]])vectors.push(descriptor(f,cells,x,y,l));
  }
  examples+=vectors.length;
  const mean=new Float64Array(dim);
  for(const z of vectors)for(let i=0;i<dim;i++){
   const w=z[i]/vectors.length;
   mean[i]+=w;
   const row=gram[i];
   for(let j=0;j<=i;j++)row[j]+=w*z[j];
  }
  return mean;
 });
 const center=new Float64Array(dim);
 for(const m of means)for(let i=0;i<dim;i++)center[i]+=m[i]/means.length;
 // Cholesky solve of (X'X + lambda I) W = X'Y with one-hot labels.
 for(let i=0;i<dim;i++)for(let j=0;j<=i;j++){
  let z=gram[i][j]-means.length*center[i]*center[j];
  for(let k=0;k<j;k++)z-=gram[i][k]*gram[j][k];
  gram[i][j]=i===j?Math.sqrt(z+.12*means.length):z/gram[j][j];
 }
 for(const m of means){
  for(let i=0;i<dim;i++){
   let z=m[i]-center[i];
   for(let j=0;j<i;j++)z-=gram[i][j]*m[j];
   m[i]=z/gram[i][i];
  }
  for(let i=dim-1;i>=0;i--){
   let z=m[i];
   for(let j=i+1;j<dim;j++)z-=gram[j][i]*m[j];
   m[i]=z/gram[i][i];
  }
 }
 return {cells,center,weights:means,examples};
}
export function predictLooks(model,t){
 const {cells,center,weights}=model;
 const scores=new Float64Array(weights.length);
 for(const [x,y] of [[0,0],[0,-3],[0,3],[-3,0],[3,0]]){
  const z=descriptor(t,cells,x,y);
  for(let i=0;i<z.length;i++)z[i]-=center[i];
  weights.forEach((w,i)=>{scores[i]+=dot(z,w)});
 }
 const rms=Math.sqrt(dot(scores,scores)/scores.length);
 return scores.map(v=>rms>1e-7?v/rms:0);
}

// Shared convolutional encoder trained on DAT projections, separately per slot.
// 12x12x3 -> 3x3 convolution -> ReLU -> 2x2 mean pool -> unit embedding.
const channels=10,patch=27,dimensions=25*channels;
function cnnImage(f,grid,dx,dy,light){
 const image=new Float32Array(432);
 for(let j=0;j<144;j++){
  const c=grid[j]+128*dy+dx;
  let y=0,u=0,v=0,n=0;
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
   const i=c+b*128+a;
   if(!f.y[i])continue;
   y+=f.y[i];u+=f.u[i];v+=f.v[i];n++;
  }
  if(n){
   image[j*3]=(y/n-245+light)/42;
   image[j*3+1]=u/n/14;
   image[j*3+2]=v/n/14;
  }
 }
 const patches=new Float32Array(100*patch);
 for(let y=0;y<10;y++)for(let x=0;x<10;x++){
  let k=(y*10+x)*patch;
  for(let row=0;row<3;row++){
   const start=((y+row)*12+x)*3;
   for(let z=0;z<9;z++)patches[k++]=image[start+z];
  }
 }
 return patches;
}
function encodeCNN(input,w){
 const z=new Float32Array(dimensions),active=new Uint8Array(100*channels);
 for(let p=0;p<100;p++){
  const pool=(Math.floor(p/20)*5+((p%10)>>1))*channels;
  for(let c=0;c<channels;c++){
   let h=0;
   for(let k=0;k<patch;k++)h+=input[p*patch+k]*w[c*patch+k];
   if(h>0){active[p*channels+c]=1;z[pool+c]+=h*.25}
  }
 }
 const norm=Math.sqrt(dot(z,z)+1e-6);
 for(let i=0;i<dimensions;i++)z[i]/=norm;
 return {z,norm,input,active};
}
function convBackward({z,norm,input,active},other,scale,g){
 const parallel=dot(z,other);
 for(let p=0;p<100;p++){
  const pool=(Math.floor(p/20)*5+((p%10)>>1))*channels;
  for(let c=0;c<channels;c++)if(active[p*channels+c]){
   const j=pool+c,d=scale*.25*(other[j]-parallel*z[j])/norm;
   for(let k=0;k<patch;k++)g[c*patch+k]+=d*input[p*patch+k];
  }
 }
}
export function trainCNN(groups){
 const counts=new Uint32Array(128*128);
 for(const views of groups)for(const v of views)for(let i=0;i<v.length;i+=5)counts[v[i]+128*v[i+1]]++;
 const xs=[],ys=[];
 for(let i=0;i<counts.length;i++)if(counts[i]>=Math.max(1,groups.length*.15)){xs.push(i&127);ys.push(i>>7)}
 if(!xs.length)return null;
 const axis=a=>{
  a.sort((x,y)=>x-y);
  const lo=a[Math.floor(a.length*.04)],hi=a[Math.floor(a.length*.96)];
  return j=>Math.max(4,Math.min(123,Math.round(lo+(hi-lo)*(j+.5)/12)));
 };
 const x=axis(xs),y=axis(ys),grid=Array.from({length:144},(_,i)=>128*y(Math.floor(i/12))+x(i%12));
 const sets=groups.map(views=>views.filter(v=>v.length).flatMap(v=>{
  const f=reference(v);
  return [cnnImage(f,grid,0,0,6),cnnImage(f,grid,1,-1,-7),cnnImage(f,grid,-1,1,19)];
 }));
 return fitEncoder(sets,grid,3);
}
function fitEncoder(sets,grid,epochs){
 if(sets.length<2||sets.some(s=>!s.length))return null;
 let seed=17;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const w=Float32Array.from({length:channels*patch},()=>.65*(rnd()-.5));
 const g=new Float32Array(w.length),velocity=new Float32Array(w.length);
 // Triplet hinge loss: 0.2 + cosine(anchor,negative) - cosine(anchor,positive).
 for(let epoch=0;epoch<epochs;epoch++){
  for(let i=0;i<sets.length;i++){
   const same=sets[i],different=sets[(i+1+Math.floor(rnd()*(sets.length-1)))%sets.length];
   const index=Math.floor(rnd()*same.length);
   const a=encodeCNN(same[index],w);
   const b=encodeCNN(same[(index+1+Math.floor(rnd()*(same.length-1)))%same.length],w);
   const n=encodeCNN(different[Math.floor(rnd()*different.length)],w);
   if(dot(a.z,b.z)>=dot(a.z,n.z)+.2)continue;
   g.fill(0);
   convBackward(a,b.z,-1,g);convBackward(b,a.z,-1,g);
   convBackward(a,n.z,1,g);convBackward(n,a.z,1,g);
   const rate=.08/Math.max(1,Math.sqrt(dot(g,g)));
   for(let j=0;j<w.length;j++){
    velocity[j]=.8*velocity[j]+rate*g[j];
    w[j]-=velocity[j];
   }
  }
 }
 const vectors=sets.map(s=>s.filter((_,i)=>i%3===0).map(input=>encodeCNN(input,w).z));
 return {grid,w,vectors,examples:sets.reduce((n,s)=>n+s.length,0)};
}
export function predictCNN(model,target){
 const {grid,w,vectors}=model;
 const queries=[[0,0],[-2,0],[2,0],[0,2],[0,-2]].map(([x,y])=>encodeCNN(cnnImage(target,grid,x,y,0),w).z);
 const values=vectors.map(set=>Math.max(...set.map(v=>Math.max(...queries.map(q=>dot(q,v))))));
 const mean=values.reduce((x,y)=>x+y,0)/values.length;
 const std=Math.sqrt(values.reduce((x,y)=>x+(y-mean)**2,0)/values.length);
 return values.map(v=>(v-mean)/Math.max(std,.001));
}

// Compose an entire 128px frame in log-luminance / opponent-colour space.
// Keep only one reusable training canvas and the compact convolution inputs.
let scenes;
async function trainingScenes(){
 if(scenes)return scenes;
 const img=new Image();
 img.src=new URL('./landscapes.png',import.meta.url).href;
 await img.decode();
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 const w=img.width/2,h=img.height/2;
 scenes=Array.from({length:4},(_,i)=>{
  ctx.drawImage(img,i%2*w+3,(i>>1)*h+3,w-6,h-6,0,0,128,128);
  return targetFeatures(ctx.getImageData(0,0,128,128).data);
 });
 return scenes;
}
function sceneInput(canvas,frame,samples,grid,back,light,dx,dy){
 canvas.y.set(back.y);canvas.u.set(back.u);canvas.v.set(back.v);
 // Ground shadow and three lighting presets (neutral, dusk, warm side light).
 for(let y=106;y<119;y++)for(let x=36;x<92;x++){
  canvas.y[y*128+x]-=20*Math.max(0,1-((x-64)/28)**2-((y-112)/6)**2);
 }
 for(let j=0;j<samples.length;j+=5){
  const x=samples[j],y=samples[j+1],i=128*y+x;
  const side=(x-64)/32;
  canvas.y[i]=frame.y[i]+[6,-14,16][light]+[0,-12,13][light]*side-(y-64)*.07;
  canvas.u[i]=frame.u[i]+[0,-3,4][light];
  canvas.v[i]=frame.v[i]+[0,5,-5][light];
 }
 return cnnImage(canvas,grid,dx,dy,0);
}
export async function outfitCNN(groups,target,race,cancelled){
 const backgrounds=await trainingScenes(),canvas=features(),updates=[];
 let count=0;
 for(const group of groups){
  if(cancelled())return 0;
  const slot=group[0].item.slot;
  if(group.some(row=>row.angles?.length!==3||row.angles.some(v=>!v.length)))continue;
  const mask=visibleMask(group.map(row=>dressedFrame(row.full)),slot,race);
  if(mask.length<20)continue;
  // Sample only areas where changing this slot changes the dressed image.
  const axis=values=>{
   values.sort((a,b)=>a-b);
   const lo=values[Math.floor(values.length*.03)],hi=values[Math.floor(values.length*.97)];
   return j=>values[Math.floor((j+.5)*values.length/12)]*.65+(lo+(hi-lo)*(j+.5)/12)*.35;
  };
  const x=axis(mask.map(i=>i&127)),y=axis(mask.map(i=>i>>7));
  const safe=n=>Math.max(4,Math.min(123,Math.round(n)));
  const grid=Array.from({length:144},(_,k)=>128*safe(y(k/12|0))+safe(x(k%12)));
  const sets=group.map(row=>row.angles.flatMap(samples=>{
   const f=dressedFrame(samples);
   return backgrounds.flatMap((bg,b)=>[0,1,2].map(l=>
    sceneInput(canvas,f,samples,grid,bg,l,[0,-1,1,0][b],[0,1,-1][l])));
  }));
  const model=fitEncoder(sets,grid,18);
  if(!model)continue;
  count+=model.examples;
  const scores=predictCNN(model,target);
  if(!scores.every(Number.isFinite))throw Error('Invalid outfit embedding');
  group.forEach((row,i)=>updates.push([row,Math.max(-2,Math.min(3,scores[i]))]));
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(!cancelled())for(const [row,score] of updates)row.score-=score*1.25;
 return count;
}
