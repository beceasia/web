/* Local scanner worker. No fetch, network, persistence, telemetry, or document logging. */
import { outputSize, processPixels, detectPaperPixels } from "./engine-v1.mjs";
const MAX_PIXELS=24_500_000;
const makeCanvas=(w,h)=>new OffscreenCanvas(w,h);
const ctx=c=>{const d=c.getContext("2d",{willReadFrequently:true});if(!d)throw Error("Worker canvas unsupported");return d;};
const cleanup=c=>{if(c){c.width=1;c.height=1;}};
async function decode(blob){
  if(typeof createImageBitmap!=="function"||typeof OffscreenCanvas!=="function")throw Error("Worker decode unsupported");
  const image=await createImageBitmap(blob,{imageOrientation:"from-image"});
  if(!image.width||!image.height||image.width*image.height>MAX_PIXELS||Math.max(image.width,image.height)>12000){image.close();throw Error("Resolusi terlalu besar.");}
  return image;
}
function detect(source){
  const s=Math.min(1,320/Math.max(source.width,source.height)),w=Math.max(1,Math.round(source.width*s)),h=Math.max(1,Math.round(source.height*s));
  if(w<2||h<2)return null;
  const c=makeCanvas(w,h);
  try{const d=ctx(c);d.drawImage(source,0,0,w,h);return detectPaperPixels(d.getImageData(0,0,w,h).data,w,h);}finally{cleanup(c);}
}
async function normalize(job){
  const image=await decode(job.blob);let c;
  try{
    const scale=Math.min(1,2200/Math.max(image.width,image.height));
    c=makeCanvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
    const d=ctx(c);d.fillStyle="#fff";d.fillRect(0,0,c.width,c.height);d.drawImage(image,0,0,c.width,c.height);image.close();
    const q=detect(c),blob=await c.convertToBlob({type:"image/jpeg",quality:.9});
    if(blob.type!=="image/jpeg")throw Error("Worker encode unsupported");
    return {blob,width:c.width,height:c.height,corners:q||[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],detected:!!q};
  }finally{image.close();cleanup(c);}
}
async function scan(job){
  const image=await decode(job.blob);let source,out,rot;
  try{
    const sw=image.width,sh=image.height;
    if(sw>2200||sh>2200)throw Error("Worker source too large");
    const {w,h}=outputSize(sw,sh,job.q,Math.min(1800,job.max||1800));
    source=makeCanvas(sw,sh);const sd=ctx(source);sd.drawImage(image,0,0);image.close();
    const input=sd.getImageData(0,0,sw,sh).data;cleanup(source);
    const data=await processPixels(input,sw,sh,job.q,w,h,job.filter);
    out=makeCanvas(w,h);ctx(out).putImageData(new ImageData(data,w,h),0,0);
    const r=((job.rotation%360)+360)%360;
    let final=out;
    if(r){rot=makeCanvas(r===90||r===270?h:w,r===90||r===270?w:h);const rd=ctx(rot);rd.translate(rot.width/2,rot.height/2);rd.rotate(r*Math.PI/180);rd.drawImage(out,-w/2,-h/2);cleanup(out);final=rot;}
    const blob=await final.convertToBlob({type:job.type,quality:job.quality});
    if(blob.type!==job.type)throw Error("Worker encode unsupported");
    return {blob,width:final.width,height:final.height};
  }finally{image.close();cleanup(source);cleanup(out);cleanup(rot);}
}
let busy=false;
self.onmessage=async event=>{
  const {id,job}=event.data||{};
  if(busy||!Number.isSafeInteger(id)||!job||!(job.blob instanceof Blob)||job.blob.size<=0||job.blob.size>12*1024*1024||!["normalize","scan"].includes(job.kind)){
    self.postMessage({id,ok:false});return;
  }
  busy=true;
  try{const result=await(job.kind==="normalize"?normalize(job):scan(job));self.postMessage({id,ok:true,result});}
  catch{self.postMessage({id,ok:false});}
  finally{busy=false;}
};
