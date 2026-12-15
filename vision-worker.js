/* TCG Master RC19 — on-device picture recognition.
 * Models used unmodified from HanClinto/CollectorVision (AGPL-3.0).
 * Model source: https://huggingface.co/HanClinto/milo and /cornelius
 * Catalog vectors: https://github.com/HanClinto/CollectorVisionCatalog
 * This integration code is independent; no photos are uploaded.
 */
'use strict';
const CDN='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const ASSETS={
 detector:['https://huggingface.co/HanClinto/cornelius/resolve/9280009f5a66f75f952820d9dadb894909b759b7/cornelius-2.12.onnx','650da3cc3e9ac778c6951de631f824ec1e63bdabf3aaa39a35d7435af625612e',4407545],
 model:['https://huggingface.co/HanClinto/milo/resolve/9bcc5e809e936b8c5630d1e7101aae1de1e76621/model.onnx','bd13d8d60383c69da04dce261f32e93fdaeaa8fd618fbc991e7385f71b3d45df',5191100],
 vectors:['https://hanclinto.github.io/CollectorVisionCatalog/catalog-v2/tcgplayer-yugioh/version/70/base/embeddings.f16.gz','2650aa66aead20c247ce73d6c8aa2377c3b32d0d887ea998837bc0ef9676b26e',10681273],
 records:['https://hanclinto.github.io/CollectorVisionCatalog/catalog-v2/tcgplayer-yugioh/version/70/base/records.jsonl.gz','109daa44c77032eecc569dec8eeaf968b53489d77462ad70c13e0e1a2807a2a6',818460]
};
let ready,model,detector,records,vectors;
function progress(message){self.postMessage({type:'progress',message})}
async function asset([url,hash,size]){
 let c,r;try{c=await caches.open('tcg-ygo-vision-milo1-v70');r=await c.match(url)}catch{}
 const verify=async b=>b.byteLength===size&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')===hash;
 if(r){const b=await r.arrayBuffer();if(await verify(b))return b;try{await c.delete(url)}catch{}}
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),90000);
 try{r=await fetch(url,{signal:abort.signal,mode:'cors'});if(!r.ok)throw Error('Bildindex HTTP '+r.status);const b=await r.arrayBuffer();if(!await verify(b))throw Error('Bildindex nicht vollständig');try{await c?.put(url,new Response(b))}catch{}return b}finally{clearTimeout(timer)}
}
async function unzip(b){return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
function half(x){const s=x&0x8000?-1:1,e=(x>>>10)&31,f=x&1023;return e===0?s*f*2**-24:e===31?NaN:s*(1+f/1024)*2**(e-15)}
async function setup(){
 if(ready)return ready;
 ready=(async()=>{
  progress('Bilderkennung wird einmalig geladen (ca. 30 MB) …');
  importScripts(CDN+'ort.wasm.min.js');
  ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=CDN;
  const [d,m,v,r]=await Promise.all(Object.values(ASSETS).map(asset));
  progress('Bildindex wird vorbereitet …');
  const [vraw,rraw]=await Promise.all([unzip(v),unzip(r)]);
  const raw=new Uint16Array(vraw),lut=new Float32Array(65536);for(let i=0;i<65536;i++)lut[i]=half(i);
  vectors=new Float32Array(raw.length);for(let i=0;i<raw.length;i++)vectors[i]=lut[raw[i]];
  records=new TextDecoder().decode(rraw).split('\n').filter(Boolean).map(line=>{const r=JSON.parse(line);return {name:r.name,code:r.metadata?.collector_number||'',set:r.metadata?.set||''}});
  if(records.length!==45351||vectors.length!==records.length*128)throw Error('Bildindex passt nicht zum Modell');
  detector=await ort.InferenceSession.create(d,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  model=await ort.InferenceSession.create(m,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  progress('Bilderkennung bereit · '+records.length.toLocaleString('de-AT')+' Referenzausgaben');
 })().catch(e=>{ready=null;throw e});return ready
}
function raster(im,w,h){
 const c=new OffscreenCanvas(w,h),cx=c.getContext('2d',{willReadFrequently:true});cx.imageSmoothingQuality='high';cx.drawImage(im,0,0,w,h);return c
}
function tensor(im,n){
 const c=raster(im,n,n),rgba=c.getContext('2d').getImageData(0,0,n,n).data,plane=n*n,out=new Float32Array(plane*3),mean=[.485,.456,.406],sd=[.229,.224,.225];for(let i=0;i<plane;i++)for(let ch=0;ch<3;ch++)out[ch*plane+i]=(rgba[4*i+ch]/255-mean[ch])/sd[ch];
 return new ort.Tensor('float32',out,[1,3,n,n]);
}
function corners(v){
 const pts=[];for(let i=0;i<8;i+=2)pts.push([Math.max(0,Math.min(1,v[i])),Math.max(0,Math.min(1,v[i+1]))]);
 // Order the four corners around their centre, then start with the upper left.
 const cx=pts.reduce((a,p)=>a+p[0],0)/4,cy=pts.reduce((a,p)=>a+p[1],0)/4;
 pts.sort((a,b)=>Math.atan2(a[1]-cy,a[0]-cx)-Math.atan2(b[1]-cy,b[0]-cx));
 const start=pts.reduce((best,p,i)=>p[0]+p[1]<pts[best][0]+pts[best][1]?i:best,0),q=pts.map((_,i)=>pts[(start+i)%4]);
 let area=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];area+=a[0]*b[1]-a[1]*b[0]}return Math.abs(area)>.20?q:null
}
function homography(q){
 // Solve an eight-parameter projective transform, target unit square -> source.
 const a=[],unit=[[0,0],[1,0],[1,1],[0,1]];
 for(let i=0;i<4;i++){const [x,y]=unit[i],[u,v]=q[i];a.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])}
 for(let i=0;i<8;i++){let p=i;for(let j=i+1;j<8;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;[a[p],a[i]]=[a[i],a[p]];let z=a[i][i];if(Math.abs(z)<1e-8)return null;for(let k=i;k<9;k++)a[i][k]/=z;for(let j=0;j<8;j++)if(j!==i){z=a[j][i];for(let k=i;k<9;k++)a[j][k]-=z*a[i][k]}}
 return a.map(row=>row[8])
}
function rectify(im,q,bilinear=false){
 const source=raster(im,im.width,im.height),a=source.getContext('2d').getImageData(0,0,source.width,source.height).data,w=source.width,h=source.height;
 const d=new OffscreenCanvas(327,477),ctx=d.getContext('2d'),out=ctx.createImageData(d.width,d.height),H=homography(q);if(!H)return source;
 for(let y=0;y<d.height;y++)for(let x=0;x<d.width;x++){
  const u=x/(d.width-1),v=y/(d.height-1),z=H[6]*u+H[7]*v+1;
  const f=k=>q[0][k]*(1-u)*(1-v)+q[1][k]*u*(1-v)+q[2][k]*u*v+q[3][k]*(1-u)*v;const sx=Math.max(0,Math.min(w-1,(bilinear?f(0):(H[0]*u+H[1]*v+H[2])/z)*(w-1))),sy=Math.max(0,Math.min(h-1,(bilinear?f(1):(H[3]*u+H[4]*v+H[5])/z)*(h-1)));
  const ix=Math.floor(sx),iy=Math.floor(sy),jx=Math.min(w-1,ix+1),jy=Math.min(h-1,iy+1),fx=sx-ix,fy=sy-iy,i=(y*d.width+x)*4;
  for(let c=0;c<3;c++)out.data[i+c]=(a[(iy*w+ix)*4+c]*(1-fx)+a[(iy*w+jx)*4+c]*fx)*(1-fy)+(a[(jy*w+ix)*4+c]*(1-fx)+a[(jy*w+jx)*4+c]*fx)*fy;out.data[i+3]=255;
 }
 ctx.putImageData(out,0,0);return d
}
async function embed(im){
 const v=(await model.run({[model.inputNames[0]]:tensor(im,448)}))[model.outputNames[0]].data;
 const norm=Math.hypot(...v)||1;return Float32Array.from(v,x=>x/norm)
}
function search(v){
 const a=[];for(let i=0;i<records.length;i++){let score=0,base=i*128;for(let j=0;j<128;j++)score+=vectors[base+j]*v[j];if(score>=.40)a.push({i,score})}
 a.sort((x,y)=>y.score-x.score);return a.slice(0,100).map(x=>({...records[x.i],score:x.score}))
}
async function recognize(bitmap){
 await setup();progress('Kartenbild wird mit dem Bildindex verglichen …');
 const input=raster(bitmap,Math.max(1,Math.round(bitmap.width*Math.min(1,1000/Math.max(bitmap.width,bitmap.height)))),Math.max(1,Math.round(bitmap.height*Math.min(1,1000/Math.max(bitmap.width,bitmap.height)))));
 bitmap.close();const out=await detector.run({[detector.inputNames[0]]:tensor(input,384)}),q=corners(out.corners.data);
 // Sharpness is deliberately not a hard gate: sleeves, foil and small photos can lower it.
 let crop=q?rectify(input,q):input,hits=search(await embed(crop));if(q&&hits[0]?.score<.78){const alternative=rectify(input,q,true),other=search(await embed(alternative));if(other[0]?.score>(hits[0]?.score||0)){hits=other;crop=alternative}}
 if(!hits.length||hits[0].score<.63){
  const rotated=new OffscreenCanvas(crop.width,crop.height),cx=rotated.getContext('2d');cx.translate(crop.width,crop.height);cx.rotate(Math.PI);cx.drawImage(crop,0,0);const other=search(await embed(rotated));if(other[0]?.score>(hits[0]?.score||0)){hits=other;crop=rotated}
 }
 return hits
}
// Image-to-template comparison for the short, known list of printings of a recognized card.
function gray(c){const d=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height).data,a=new Float32Array(c.width*c.height);for(let i=0;i<a.length;i++)a[i]=d[i*4]*.299+d[i*4+1]*.587+d[i*4+2]*.114;return a}
function gaussian(a,w,h,sigma){
 const r=Math.ceil(3*sigma),k=Array.from({length:2*r+1},(_,i)=>Math.exp(-((i-r)**2)/(2*sigma*sigma))),s=k.reduce((x,y)=>x+y,0);for(let i=0;i<k.length;i++)k[i]/=s;
 const b=new Float32Array(a.length),c=new Float32Array(a.length);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=a[y*w+Math.max(0,Math.min(w-1,x+i))]*k[i+r];b[y*w+x]=v}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=b[Math.max(0,Math.min(h-1,y+i))*w+x]*k[i+r];c[y*w+x]=v}return c
}
function ink(a,w,h){const b=gaussian(a,w,h,2.4);return Float32Array.from(a,(v,i)=>Math.max(0,b[i]-v))}
function makeTemplate(code,size){
 const measure=new OffscreenCanvas(1,1).getContext('2d');measure.font=size+'px "Times New Roman", "Liberation Serif", serif';const m=measure.measureText(code),l=Math.ceil(m.actualBoundingBoxLeft),r=Math.ceil(m.actualBoundingBoxRight),up=Math.ceil(m.actualBoundingBoxAscent),down=Math.ceil(m.actualBoundingBoxDescent);
 const c=new OffscreenCanvas(Math.max(1,l+r+6),Math.max(1,up+down+6)),ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.font=measure.font;ctx.fillStyle='black';ctx.fillText(code,l+3,up+3);
 const a=ink(gaussian(gray(c),c.width,c.height,.7),c.width,c.height);let energy=0;const points=[];for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const v=a[y*c.width+x];energy+=v*v;if(v>2)points.push([x,y,v])}
 return {w:c.width,h:c.height,points,energy}
}
function numberRank(bitmap,codes){
 const c=raster(bitmap,210,Math.max(20,Math.round(bitmap.height*210/bitmap.width))),a=ink(gray(c),c.width,c.height);bitmap.close();
 const w=c.width,h=Math.floor(c.height*.72),x0=Math.floor(w*.12),integral=new Float64Array((w+1)*(h+1));
 for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){sum+=a[y*w+x]**2;integral[(y+1)*(w+1)+x+1]=integral[y*(w+1)+x+1]+sum}}
 const box=(x,y,W,H)=>integral[(y+H)*(w+1)+x+W]-integral[y*(w+1)+x+W]-integral[(y+H)*(w+1)+x]+integral[y*(w+1)+x];
 function find(t,step,range){let best={score:0,x:0,y:0};if(!t.energy)return best;const loX=range?Math.max(x0,range.x-4):x0,hiX=range?Math.min(w-t.w,range.x+4):w-t.w,loY=range?Math.max(0,range.y-4):0,hiY=range?Math.min(h-t.h,range.y+4):h-t.h;
  const offsets=t.points.map(p=>[p[1]*w+p[0],p[2]]),N=offsets.length;
  for(let y=loY;y<=hiY;y+=step)for(let x=loX;x<=hiX;x+=step){const e=box(x,y,t.w,t.h);if(e<1)continue;let dot=0,base=y*w+x;for(let i=0;i<N;i++)dot+=a[base+offsets[i][0]]*offsets[i][1];const score=dot/Math.sqrt(t.energy*e);if(score>best.score)best={score,x,y}}
  return best
 }
 const result=[];
 for(const code of [...new Set(codes)].slice(0,65)){
  let best={score:0,x:0,y:0,size:18};
  for(let size=12;size<=26;size++){const t=makeTemplate(code,size),coarse=find(t,2,null),m=find(t,1,coarse);if(m.score>best.score)best={...m,size}}
  result.push({code,score:best.score})
 }
 return result.sort((a,b)=>b.score-a.score)
}
self.onmessage=async e=>{
 const {id,kind,bitmap,codes}=e.data;try{
  const result=kind==='warm'?(await setup(),true):kind==='recognize'?await recognize(bitmap):kind==='numbers'?numberRank(bitmap,codes):null;
  self.postMessage({type:'result',id,result})
 }catch(err){try{bitmap?.close()}catch{}self.postMessage({type:'error',id,message:String(err?.message||err)})}
};
