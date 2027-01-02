/* BECE scanner engine. Independent pure raster implementation; no I/O or storage. */
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const area=q=>Math.abs(q.reduce((a,p,i)=>a+p.x*q[(i+1)%4].y-p.y*q[(i+1)%4].x,0))/2;
function valid(q){
  return Array.isArray(q)&&q.length===4&&q.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)&&area(q)>=.012
    &&q.every((p,i)=>{const b=q[(i+1)%4],c=q[(i+2)%4];return(b.x-p.x)*(c.y-b.y)-(b.y-p.y)*(c.x-b.x)>.002;});
}
function coeff(q){
  const [a,b,c,d]=q,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
  const den=dx1*dy2-dx2*dy1;
  if(Math.abs(den)<1e-8)throw Error("Sudut tidak valid.");
  const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
  if(Math.min(1,1+g,1+h,1+g+h)<=1e-6)throw Error("Sudut tidak valid.");
  return [b.x-a.x+g*b.x,d.x-a.x+h*d.x,a.x,b.y-a.y+g*b.y,d.y-a.y+h*d.y,a.y,g,h];
}
export function outputSize(sw,sh,q,max=1800){
  const p=q.map(v=>({x:v.x*(sw-1),y:v.y*(sh-1)}));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const w=Math.max(dist(p[0],p[1]),dist(p[3],p[2])),h=Math.max(dist(p[0],p[3]),dist(p[1],p[2]));
  const scale=Math.min(1,max/Math.max(w,h));
  return {w:Math.max(16,Math.round(w*scale)),h:Math.max(16,Math.round(h*scale))};
}
/** Warp and filter. Browser fallback calls cooperative yield; worker runs off main thread.
 *  Allocation is one correctly bounded output + optional B/W integral/luminance; inputs never stored.
 */
export async function processPixels(input,sw,sh,q,w,h,filter,cooperate=undefined){
  if(!valid(q)||!Number.isInteger(sw)||!Number.isInteger(sh)||sw<1||sh<1||sw*sh>24_500_000||input.length!==sw*sh*4||!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w>1800||h>1800||!["original","clean","gray","bw"].includes(filter))throw Error("Dimensi atau filter tidak valid.");
  const data=new Uint8ClampedArray(w*h*4),[A,B,C,D,E,F,G,H]=coeff(q);
  const invw=1/(w-1),invh=1/(h-1),sw1=sw-1,sh1=sh-1;
  for(let y=0;y<h;y++){
    if(cooperate&&y%90===0)await cooperate();
    const v=y*invh,xrow=B*v+C,yrow=E*v+F,zrow=1+H*v;
    for(let x=0;x<w;x++){
      const u=x*invw,z=G*u+zrow;
      const sx=clamp((A*u+xrow)/z)*sw1,sy=clamp((D*u+yrow)/z)*sh1;
      const ix=Math.floor(sx),iy=Math.floor(sy),nx=Math.min(ix+1,sw1),ny=Math.min(iy+1,sh1),fx=sx-ix,fy=sy-iy,o=4*(y*w+x);
      const a=4*(iy*sw+ix),b=4*(iy*sw+nx),c=4*(ny*sw+ix),d=4*(ny*sw+nx);
      const x0=1-fx,y0=1-fy,ab=x0*y0,bb=fx*y0,cb=x0*fy,db=fx*fy;
      data[o]=input[a]*ab+input[b]*bb+input[c]*cb+input[d]*db;
      data[o+1]=input[a+1]*ab+input[b+1]*bb+input[c+1]*cb+input[d+1]*db;
      data[o+2]=input[a+2]*ab+input[b+2]*bb+input[c+2]*cb+input[d+2]*db;
      data[o+3]=255;
    }
  }
  if(cooperate)await cooperate();
  if(filter==="original")return data;
  const hist=new Uint32Array(256),n=w*h;
  if(filter!=="bw"){
    for(let y=0;y<h;y++){
      if(cooperate&&y%128===0)await cooperate();
      for(let j=y*w*4;j<(y+1)*w*4;j+=4)hist[Math.round(.299*data[j]+.587*data[j+1]+.114*data[j+2])]++;
    }
    let low=0,high=255,s=0;while(low<180&&(s+=hist[low])<n*.015)low++;
    s=0;while(high>80&&(s+=hist[high])<n*.03)high--;
    const contrast=high-low>35?(255/(high-low)):1;
    for(let y=0;y<h;y++){
      if(cooperate&&y%128===0)await cooperate();
      for(let j=y*w*4;j<(y+1)*w*4;j+=4){
        if(filter==="gray"){const g=clamp((.299*data[j]+.587*data[j+1]+.114*data[j+2]-low)*contrast,0,255);data[j]=data[j+1]=data[j+2]=g;}
        else{data[j]=clamp((data[j]-low)*contrast,0,255);data[j+1]=clamp((data[j+1]-low)*contrast,0,255);data[j+2]=clamp((data[j+2]-low)*contrast,0,255);}
      }
    }
  }else{
    // B/W uses only the integral luminance, not the unused histogram pass.
    const stride=w+1,integ=new Uint32Array(stride*(h+1)),lums=new Uint8Array(n);
    for(let y=0;y<h;y++){
      if(cooperate&&y%128===0)await cooperate();
      let row=0;for(let x=0;x<w;x++){const j=y*w+x,k=j*4,l=Math.round(.299*data[k]+.587*data[k+1]+.114*data[k+2]);lums[j]=l;row+=l;integ[(y+1)*stride+x+1]=integ[y*stride+x+1]+row;}
    }
    const rad=Math.max(8,Math.round(Math.min(w,h)*.022));
    for(let y=0;y<h;y++){
      if(cooperate&&y%128===0)await cooperate();
      const y0=Math.max(0,y-rad),y1=Math.min(h,y+rad+1),r0=y0*stride,r1=y1*stride,dy=y1-y0;
      for(let x=0;x<w;x++){
        const x0=Math.max(0,x-rad),x1=Math.min(w,x+rad+1),mean=(integ[r1+x1]-integ[r0+x1]-integ[r1+x0]+integ[r0+x0])/((x1-x0)*dy);
        const j=y*w+x,v=lums[j]<Math.min(220,mean-13)?0:255,k=j*4;data[k]=data[k+1]=data[k+2]=v;
      }
    }
  }
  if(cooperate)await cooperate();
  return data;
}
/** Conservative paper candidate: connected bright sheet + independent evidence at every edge.
 * No confidence = null (manual full-image fallback). Never silently clip documents.
 */
export function detectPaperPixels(rgba,w,h){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w>320||h>320||rgba.length!==w*h*4)return null;
  const n=w*h,lum=new Uint8Array(n),hist=new Uint32Array(256);
  for(let j=0;j<n;j++){const k=j*4,v=Math.round(.299*rgba[k]+.587*rgba[k+1]+.114*rgba[k+2]);lum[j]=v;hist[v]++;}
  let sum=0;for(let v=0;v<256;v++)sum+=v*hist[v];
  let total=0,part=0,best=0,cut=128;
  for(let v=0;v<255;v++){total+=hist[v];part+=v*hist[v];if(total===0||total===n)continue;const delta=part/total-(sum-part)/(n-total),score=total*(n-total)*delta*delta;if(score>best){best=score;cut=v;}}
  let ambiguous=false;
  const candidate=threshold=>{
    const seen=new Uint8Array(n),queue=new Int32Array(n);let bestCount=0,runnerUp=0,bestQ=null;
    for(let j=0;j<n;j++){
      if(seen[j]||lum[j]<threshold)continue;
      let head=0,tail=1;queue[0]=j;seen[j]=1;
      let tl=j,tr=j,br=j,bl=j,minSum=Infinity,maxSum=-Infinity,minDiff=Infinity,maxDiff=-Infinity;
      while(head<tail){
        const k=queue[head++],x=k%w,y=(k/w)|0,s=x+y,t=x-y;
        if(s<minSum){minSum=s;tl=k;}if(s>maxSum){maxSum=s;br=k;}if(t>maxDiff){maxDiff=t;tr=k;}if(t<minDiff){minDiff=t;bl=k;}
        if(x>0&&!seen[k-1]&&lum[k-1]>=threshold){seen[k-1]=1;queue[tail++]=k-1;}
        if(x<w-1&&!seen[k+1]&&lum[k+1]>=threshold){seen[k+1]=1;queue[tail++]=k+1;}
        if(y>0&&!seen[k-w]&&lum[k-w]>=threshold){seen[k-w]=1;queue[tail++]=k-w;}
        if(y<h-1&&!seen[k+w]&&lum[k+w]>=threshold){seen[k+w]=1;queue[tail++]=k+w;}
      }
      if(tail>bestCount){runnerUp=bestCount;bestCount=tail;bestQ=[tl,tr,br,bl].map(k=>({x:(k%w)/(w-1),y:((k/w)|0)/(h-1)}));}else if(tail>runnerUp)runnerUp=tail;
    }
    if(runnerUp>=bestCount*.65&&runnerUp>=n*.10){ambiguous=true;return null;}
    if(!bestQ||!valid(bestQ)||bestCount/n<.12||bestCount/n>.91||area(bestQ)<.15||area(bestQ)>.93||bestCount/(area(bestQ)*n)<.44)return null;
    if(bestQ.some(p=>p.x<.012||p.y<.012||p.x>.988||p.y>.988))return null;
    // Test boundary evidence 12 times per edge, inside vs outside at 3–5 pixels.
    // Long consistent contrast on all four edges; avoid accepting a disconnected bright patch.
    const p=bestQ.map(v=>({x:v.x*(w-1),y:v.y*(h-1)}));
    const at=(x,y)=>x<0||y<0||x>=w||y>=h?null:lum[Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x)))];
    let weakest=Infinity;
    for(let e=0;e<4;e++){
      const a=p[e],b=p[(e+1)%4],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
      if(L<24)return null;
      const nx=-dy/L,ny=dx/L,offset=Math.max(3,Math.min(5,L*.045));
      const contrast=[];
      for(let i=1;i<=12;i++){
        const f=i/13,x=a.x+dx*f,y=a.y+dy*f,inside=at(x+nx*offset,y+ny*offset),outside=at(x-nx*offset,y-ny*offset);
        if(inside!==null&&outside!==null)contrast.push(inside-outside);
      }
      if(contrast.length<9)return null;
      contrast.sort((a,b)=>a-b);
      const med=contrast[Math.floor(contrast.length/2)],support=contrast.filter(x=>x>=12).length/contrast.length;
      if(med<18||support<.67)return null;
      weakest=Math.min(weakest,med);
    }
    return {q:bestQ,score:weakest};
  };
  // Keep existing high contrast path, try lower adaptive threshold only when unsafe/no result.
  const primary=Math.max(132,cut+8),lower=Math.max(70,cut+5),shadowProbe=Math.max(55,Math.floor(cut*.65));
  const results=[...new Set([primary,lower,shadowProbe])].map(candidate).filter(Boolean);
  if(ambiguous||!results.length)return null;
  const first=results[0];
  // Compare a lower shadow-sensitive threshold against primary; a markedly larger/different sheet
  // means the bright component could only be the lit portion. Do not auto-suggest that cropped patch.
  for(const other of results.slice(1)){
    const drift=Math.max(...first.q.map((p,i)=>Math.hypot(p.x-other.q[i].x,p.y-other.q[i].y)));
    if(drift>.045)return null;
  }
  return first.q;
}
