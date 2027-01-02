// Independent browser scanner; no upstream code or image assets reused.
export type Point = {x:number;y:number};
export type Quad = [Point,Point,Point,Point]; // top-left, top-right, bottom-right, bottom-left
export type ScanFilter = "original" | "clean" | "gray" | "bw";
export type PageSize = "a4" | "original";
export const MAX_PAGES=12, MAX_FILE=12*1024*1024, MAX_BATCH=60*1024*1024;
export const MAX_PIXELS=24_500_000, MAX_SOURCE=2200, MAX_EXPORT=1800;
export const fullQuad=():Quad=>[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v));
export function quadArea(q:Quad){return Math.abs(q.reduce((a,p,i)=>a+p.x*q[(i+1)%4].y-p.y*q[(i+1)%4].x,0))/2;}
export function validQuad(q:Quad){
  if(q.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)||quadArea(q)<.012)return false;
  return q.every((p,i)=>{const b=q[(i+1)%4],c=q[(i+2)%4];return (b.x-p.x)*(c.y-b.y)-(b.y-p.y)*(c.x-b.x)>.002;});
}
export function moveCorner(q:Quad,index:number,p:Point):Quad {
  const next=q.map((a,i)=>i===index?{x:clamp(p.x),y:clamp(p.y)}:a) as Quad;
  return validQuad(next)?next:q;
}
export function safeFilename(name:string){
  return name.replace(/\.[^.]+$/,"").replace(/[^\p{L}\p{N} _.-]/gu,"_").replace(/^\.+/,"").trim().slice(0,70)||"dokumen";
}

/** Read raster dimensions before decode; no SVG, animated GIF, PDF, HTML or URLs. */
export function rasterHeader(b:Uint8Array):{width:number;height:number;type:string}|null {
  const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
  if(b.length>=24&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x)&&String.fromCharCode(...b.slice(12,16))==="IHDR")
    return {width:dv.getUint32(16),height:dv.getUint32(20),type:"image/png"};
  if(b.length>=12&&b[0]===255&&b[1]===216){
    let i=2;
    while(i+8<b.length){
      if(b[i++]!==255)return null;
      while(b[i]===255)i++;
      const m=b[i++];
      if(m===0xd9||m===0xda)return null;
      if(m===0x01||(m>=0xd0&&m<=0xd7))continue;
      const len=dv.getUint16(i);
      if(len<2||i+len>b.length)return null;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m)&&len>=7)
        return {width:dv.getUint16(i+5),height:dv.getUint16(i+3),type:"image/jpeg"};
      i+=len;
    }
  }
  if(b.length>=30&&String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP"){
    const chunk=String.fromCharCode(...b.slice(12,16));
    if(chunk==="VP8X") {
      if(b[20]&2)return null; // animation
      return {width:1+b[24]+256*b[25]+65536*b[26],height:1+b[27]+256*b[28]+65536*b[29],type:"image/webp"};
    }
    if(chunk==="VP8 "&&b[23]===157&&b[24]===1&&b[25]===42)return {width:dv.getUint16(26,true)&0x3fff,height:dv.getUint16(28,true)&0x3fff,type:"image/webp"};
    if(chunk==="VP8L"&&b[20]===47){
      const packed=dv.getUint32(21,true);return {width:1+(packed&0x3fff),height:1+((packed>>>14)&0x3fff),type:"image/webp"};
    }
  }
  return null;
}
export function canvas(w:number,h:number){
  const c=document.createElement("canvas");c.width=w;c.height=h;return c;
}
export function ctx(c:HTMLCanvasElement){const x=c.getContext("2d",{willReadFrequently:true});if(!x)throw Error("Canvas tidak tersedia.");return x;}
export function toBlob(c:HTMLCanvasElement,type="image/jpeg",quality=.85){
  return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("Gagal menyimpan gambar.")),type,quality));
}
export async function loadImage(url:string){
  const i=new Image();i.src=url;await i.decode();if(!i.naturalWidth||!i.naturalHeight)throw Error("Gambar tidak terbaca.");return i;
}
export async function importRaster(file:File){
  if(file.size===0||file.size>MAX_FILE)throw Error("Batas setiap gambar 12 MB.");
  const h=rasterHeader(new Uint8Array(await file.slice(0,1024*1024).arrayBuffer()));
  if(!h)throw Error("Format tidak didukung/rusak. Gunakan JPG, PNG atau WebP (HEIC: ubah ke JPG).");
  if(h.width<16||h.height<16||h.width*h.height>MAX_PIXELS||Math.max(h.width,h.height)>12000)throw Error("Resolusi gambar terlalu besar/kecil (maks. 24 MP).");
  // Explicit safe raster MIME; browser honours EXIF orientation when decoding.
  const url=URL.createObjectURL(new Blob([file],{type:h.type}));
  try{
    const im=await loadImage(url);
    if(im.naturalWidth*im.naturalHeight>MAX_PIXELS)throw Error("Resolusi terlalu besar.");
    const scale=Math.min(1,MAX_SOURCE/Math.max(im.naturalWidth,im.naturalHeight));
    const c=canvas(Math.max(1,Math.round(im.naturalWidth*scale)),Math.max(1,Math.round(im.naturalHeight*scale)));
    const d=ctx(c);d.fillStyle="#fff";d.fillRect(0,0,c.width,c.height);d.drawImage(im,0,0,c.width,c.height);
    const detected=detectPaper(c);
    const blob=await toBlob(c,"image/jpeg",.9);
    const width=c.width,height=c.height;c.width=1;c.height=1;
    return {blob,width,height,corners:detected??fullQuad(),detected:!!detected};
  }finally{URL.revokeObjectURL(url);}
}
/** Conservative bright-sheet suggestion; manual correction is always available. */
export function detectPaper(source:HTMLCanvasElement):Quad|null {
  const scale=Math.min(1,320/Math.max(source.width,source.height)),w=Math.max(1,Math.round(source.width*scale)),h=Math.max(1,Math.round(source.height*scale));
  if(w<2||h<2)return null;
  const c=canvas(w,h),d=ctx(c);d.drawImage(source,0,0,w,h);
  const arr=d.getImageData(0,0,w,h).data,n=w*h,lum=new Uint8Array(n),hist=new Uint32Array(256);
  for(let j=0;j<n;j++){let v=Math.round(.299*arr[j*4]+.587*arr[j*4+1]+.114*arr[j*4+2]);lum[j]=v;hist[v]++;}
  let sum=0;for(let v=0;v<256;v++)sum+=v*hist[v];
  let total=0,part=0,best=0,cut=128;
  for(let v=0;v<255;v++){total+=hist[v];part+=v*hist[v];if(total===0||total===n)continue;const delta=part/total-(sum-part)/(n-total);const score=total*(n-total)*delta*delta;if(score>best){best=score;cut=v;}}
  const threshold=Math.max(132,cut+8),seen=new Uint8Array(n),queue=new Int32Array(n);
  let bestCount=0,bestQ:Quad|null=null;
  for(let j=0;j<n;j++){
    if(seen[j]||lum[j]<threshold)continue;
    let head=0,tail=1;queue[0]=j;seen[j]=1;
    let tl=j,tr=j,br=j,bl=j;let minSum=Infinity,maxSum=-Infinity,minDiff=Infinity,maxDiff=-Infinity;
    while(head<tail){
      const k=queue[head++],x=k%w,y=(k/w)|0,s=x+y,t=x-y;
      if(s<minSum){minSum=s;tl=k;}if(s>maxSum){maxSum=s;br=k;}if(t>maxDiff){maxDiff=t;tr=k;}if(t<minDiff){minDiff=t;bl=k;}
      for(const nk of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1]){
        if(nk>=0&&!seen[nk]&&lum[nk]>=threshold){seen[nk]=1;queue[tail++]=nk;}
      }
    }
    if(tail>bestCount){
      bestCount=tail;
      bestQ=[tl,tr,br,bl].map(k=>({x:(k%w)/(w-1),y:((k/w)|0)/(h-1)})) as Quad;
    }
  }
  c.width=1;c.height=1;
  if(!bestQ||!validQuad(bestQ)||bestCount/n<.12||bestCount/n>.91||quadArea(bestQ)<.15||quadArea(bestQ)>.93)return null;
  const border=bestQ.some(p=>p.x<.012||p.y<.012||p.x>.988||p.y>.988);
  if(border||bestCount/(quadArea(bestQ)*n)<.44)return null;
  // Suggest corners only for distinct sheet/background; no detector claim on ambiguous scenes.
  return bestQ;
}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
/** Map output unit square onto source quadrilateral using independent projective homography. */
export function perspective(q:Quad){
  const [a,b,c,d]=q,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
  const den=dx1*dy2-dx2*dy1;
  if(Math.abs(den)<1e-8)throw Error("Sudut tidak valid.");
  const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
  const A=b.x-a.x+g*b.x,B=d.x-a.x+h*d.x,D=b.y-a.y+g*b.y,E=d.y-a.y+h*d.y;
  return (u:number,v:number):Point=>{const z=1+g*u+h*v;return {x:(A*u+B*v+a.x)/z,y:(D*u+E*v+a.y)/z};};
}
export async function scanPage(url:string,q:Quad,rotation:number,filter:ScanFilter,max=MAX_EXPORT,cancelled:()=>boolean=()=>false){
  if(!validQuad(q))throw Error("Perbaiki empat sudut sebelum menyimpan.");
  const im=await loadImage(url),sw=im.naturalWidth,sh=im.naturalHeight;
  if(cancelled())throw Error("Scan cancelled");
  const pixel=q.map(p=>({x:p.x*(sw-1),y:p.y*(sh-1)})) as Quad;
  let w=Math.max(dist(pixel[0],pixel[1]),dist(pixel[3],pixel[2])),h=Math.max(dist(pixel[0],pixel[3]),dist(pixel[1],pixel[2]));
  const scale=Math.min(1,max/Math.max(w,h));w=Math.max(16,Math.round(w*scale));h=Math.max(16,Math.round(h*scale));
  const source=canvas(sw,sh),sd=ctx(source);sd.drawImage(im,0,0);
  const input=sd.getImageData(0,0,sw,sh).data,out=canvas(w,h),od=ctx(out),image=od.createImageData(w,h),data=image.data;
  const map=perspective(q);
  for(let y=0;y<h;y++){
    if(y>0&&y%180===0){await new Promise(r=>setTimeout(r,0));if(cancelled()){source.width=1;source.height=1;out.width=1;out.height=1;throw Error("Scan cancelled");}}
    for(let x=0;x<w;x++){
    const p=map(x/(w-1),y/(h-1)),sx=clamp(p.x)* (sw-1),sy=clamp(p.y)*(sh-1);
    const ix=Math.floor(sx),iy=Math.floor(sy),nx=Math.min(ix+1,sw-1),ny=Math.min(iy+1,sh-1),fx=sx-ix,fy=sy-iy,o=4*(y*w+x);
    const a=4*(iy*sw+ix),b=4*(iy*sw+nx),c=4*(ny*sw+ix),d=4*(ny*sw+nx);
    for(let k=0;k<3;k++)data[o+k]=input[a+k]*(1-fx)*(1-fy)+input[b+k]*fx*(1-fy)+input[c+k]*(1-fx)*fy+input[d+k]*fx*fy;
    data[o+3]=255;
  }}
  source.width=1;source.height=1;
  if(cancelled()){out.width=1;out.height=1;throw Error("Scan cancelled");}
  if(filter!=="original"){
    const hist=new Uint32Array(256);for(let j=0;j<data.length;j+=4)hist[Math.round(.299*data[j]+.587*data[j+1]+.114*data[j+2])]++;
    const n=w*h;let low=0,high=255,s=0;while(low<180&&(s+=hist[low])<n*.015)low++;
    s=0;while(high>80&&(s+=hist[high])<n*.03)high--;
    const contrast=high-low>35?(255/(high-low)):1;
    if(filter==="bw"){
      // Local adaptive threshold: box average from integral luminance.
      const stride=w+1,integ=new Uint32Array(stride*(h+1)),lums=new Uint8Array(n);
      for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){const j=y*w+x,k=j*4;const l=Math.round(.299*data[k]+.587*data[k+1]+.114*data[k+2]);lums[j]=l;row+=l;integ[(y+1)*stride+x+1]=integ[y*stride+x+1]+row;}}
      const rad=Math.max(8,Math.round(Math.min(w,h)*.022));
      for(let y=0;y<h;y++){const y0=Math.max(0,y-rad),y1=Math.min(h,y+rad+1);for(let x=0;x<w;x++){
        const x0=Math.max(0,x-rad),x1=Math.min(w,x+rad+1),mean=(integ[y1*stride+x1]-integ[y0*stride+x1]-integ[y1*stride+x0]+integ[y0*stride+x0])/((x1-x0)*(y1-y0));
        const j=y*w+x,v=lums[j]<Math.min(220,mean-13)?0:255;data[j*4]=data[j*4+1]=data[j*4+2]=v;
      }}
    }else for(let j=0;j<data.length;j+=4){
      if(filter==="gray"){const g=clamp((.299*data[j]+.587*data[j+1]+.114*data[j+2]-low)*contrast,0,255);data[j]=data[j+1]=data[j+2]=g;}
      else for(let k=0;k<3;k++)data[j+k]=clamp((data[j+k]-low)*contrast,0,255);
    }
  }
  od.putImageData(image,0,0);
  const r=((rotation%360)+360)%360;if(!r)return out;
  const rot=canvas(r===90||r===270?h:w,r===90||r===270?w:h),rd=ctx(rot);rd.translate(rot.width/2,rot.height/2);rd.rotate(r*Math.PI/180);rd.drawImage(out,-w/2,-h/2);out.width=1;out.height=1;return rot;
}
/** Minimal PDF 1.4 writer: each page embeds a locally re-encoded JPEG, no metadata or text layer. */
export type PdfImage={jpeg:Uint8Array;width:number;height:number};
export function makePdf(images:PdfImage[],size:PageSize):Blob{
  if(images.length<1||images.length>MAX_PAGES)throw Error("Jumlah halaman tidak valid.");
  const parts:ArrayBuffer[]=[],offsets:number[]=[0];let offset=0;const enc=new TextEncoder();
  function append(a:string|Uint8Array){const b=typeof a==="string"?enc.encode(a):a;const copy=new Uint8Array(b.length);copy.set(b);parts.push(copy.buffer);offset+=b.length;}
  function start(id:number){offsets[id]=offset;append(id+" 0 obj\n");}
  function end(){append("\nendobj\n");}
  append("%PDF-1.4\n%");append(new Uint8Array([226,227,207,211]));append("\n");
  start(1);append("<< /Type /Catalog /Pages 2 0 R >>");end();
  start(2);append("<< /Type /Pages /Count "+images.length+" /Kids ["+images.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");end();
  images.forEach((im,i)=>{
    if(im.jpeg.length<4||im.width<1||im.height<1||im.jpeg[0]!==255||im.jpeg[1]!==216)throw Error("JPEG tidak valid.");
    const page=3+i*3,img=page+1,content=page+2,land=im.width>im.height;
    const pw=size==="a4"?(land?841.89:595.28):im.width*.48,ph=size==="a4"?(land?595.28:841.89):im.height*.48;
    const m=size==="a4"?18:0,s=Math.min((pw-m*2)/im.width,(ph-m*2)/im.height),w=im.width*s,h=im.height*s,x=(pw-w)/2,y=(ph-h)/2;
    start(page);append(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(3)} ${ph.toFixed(3)}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>`);end();
    start(img);append(`<< /Type /XObject /Subtype /Image /Width ${im.width} /Height ${im.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n`);append(im.jpeg);append("\nendstream");end();
    const stream=`q\n${w.toFixed(3)} 0 0 ${h.toFixed(3)} ${x.toFixed(3)} ${y.toFixed(3)} cm\n/Im0 Do\nQ\n`;
    start(content);append(`<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}endstream`);end();
  });
  const xref=offset,count=3+images.length*3;append(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for(let i=1;i<count;i++)append(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
  append(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"});
}
