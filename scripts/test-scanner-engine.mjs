import assert from "node:assert/strict";
import { detectPaperPixels, outputSize, processPixels } from "../public/scanner-assets/engine-v1.mjs";

const W=246,H=320;
let seed=20270102;
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function pointIn(x,y,q){return q.every((p,i)=>{const b=q[(i+1)%4];return (b.x-p.x)*(y-p.y)-(b.y-p.y)*(x-p.x)>=0})}
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function raster(qs,{paper=230,background=40,noise=5,gradient=0,whiteBorder=false,shadow=false}={}){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let val=background+noise*(rnd()-.5);
   for(const q of qs)if(pointIn(x,y,q)){
     val=paper+gradient*(x/W-.5)+noise*(rnd()-.5);
     // Internal horizontal lines approximate text, while retaining a ≥12px page margin.
     const top=(q[0].y+q[1].y)/2,bottom=(q[2].y+q[3].y)/2;
     const row=(y-top)/(bottom-top);
     if(row>.15&&row<.88&&Math.floor(row*20)%2===0&&row*20%1<.15){
       const l=lerp(q[0],q[3],row),r=lerp(q[1],q[2],row);
       if(x>l.x+14&&x<r.x-14)val=45;
     }
     if(shadow&&x>W*.50) val-=100;
   }
   if(whiteBorder&&x<12)val=240;
   const k=(y*W+x)*4;data[k]=data[k+1]=data[k+2]=Math.max(0,Math.min(255,val));data[k+3]=255;
 }
 return data;
}
const good=[];
for(let i=0;i<20;i++){
 const left=25+Math.floor(rnd()*18),right=205-Math.floor(rnd()*14),top=24+Math.floor(rnd()*18),bottom=292-Math.floor(rnd()*18);
 const q=[{x:left+Math.floor(rnd()*10),y:top+Math.floor(rnd()*15)},{x:right,y:top+Math.floor(rnd()*18)},{x:right-Math.floor(rnd()*16),y:bottom},{x:left-Math.floor(rnd()*9),y:bottom-Math.floor(rnd()*14)}];
 good.push({name:"good-"+i,q,options:{paper:155+Math.floor(rnd()*90),background:25+Math.floor(rnd()*45),noise:7,gradient:15}});
}
good.push({name:"narrow-receipt",q:[{x:78,y:22},{x:168,y:27},{x:163,y:295},{x:73,y:286}],options:{paper:235,background:37}});
good.push({name:"low-light-clear",q:[{x:35,y:34},{x:215,y:44},{x:200,y:285},{x:34,y:276}],options:{paper:123,background:28,noise:2}});
const rect=(x0,y0,x1,y1)=>[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
const uncertain=[
 {name:"white-on-white",qs:[rect(35,35,205,285)],options:{paper:242,background:238,noise:5}},
 {name:"clipped-left",qs:[rect(-12,40,180,285)],options:{paper:225,background:25}},
 {name:"clipped-top",qs:[rect(40,-15,200,270)],options:{paper:225,background:25}},
 {name:"clipped-bottom",qs:[rect(30,50,215,340)],options:{paper:230,background:20}},
 {name:"two-sheets",qs:[rect(12,32,112,282),rect(132,36,232,286)],options:{paper:230,background:30}},
 {name:"two-unequal-sheets",qs:[rect(14,30,112,286),rect(132,54,226,270)],options:{paper:230,background:28}},
 {name:"flat-gray",qs:[],options:{paper:150,background:150,noise:3}},
 {name:"low-contrast",qs:[rect(36,40,210,284)],options:{paper:130,background:123,noise:3}},
 {name:"severe-shadow",qs:[rect(30,35,218,290)],options:{paper:230,background:40,shadow:true}},
];
let accepted=0,maxError=0;
for(const x of good){
 const found=detectPaperPixels(raster([x.q],x.options),W,H);
 if(!found){console.log(x.name,"manual");continue;}
 const err=Math.max(...found.map((p,i)=>Math.hypot(p.x-x.q[i].x/(W-1),p.y-x.q[i].y/(H-1))));
 assert(err<=.04,x.name+" unsafe corner drift "+err);
 accepted++;maxError=Math.max(maxError,err);console.log(x.name,"ok",err.toFixed(4));
}
for(const x of uncertain){const found=detectPaperPixels(raster(x.qs,x.options),W,H);assert.equal(found,null,x.name+" should use manual fallback");console.log(x.name,"manual OK");}
assert(accepted>=Math.ceil(good.length*.9),"good-capture recall below 90%");
console.log("EDGE PASS",{good:good.length,accepted,uncertain:uncertain.length,maxError});
// Golden checks: identity warp on full frame, exact channels; grayscale / B&W output and cancellation.
const sw=40,sh=60,full=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
const input=new Uint8ClampedArray(sw*sh*4);
for(let i=0;i<input.length;i+=4){input[i]=i%256;input[i+1]=(i*3)%256;input[i+2]=(i*7)%256;input[i+3]=255;}
const identity=await processPixels(input,sw,sh,full,sw,sh,"original");assert.deepEqual(identity,input);
const {w,h}=outputSize(2200,1800,full);assert(w<=1800&&h<=1800);
const gray=await processPixels(input,sw,sh,full,sw,sh,"gray");assert(gray.every((v,i)=>i%4===3?v===255:i%4===0?gray[i+1]===v&&gray[i+2]===v:true));
const bw=await processPixels(input,sw,sh,full,sw,sh,"bw");assert(bw.every((x,i)=>i%4===3?x===255:x===0||x===255));
await assert.rejects(processPixels(input,sw,sh,full,sw,sh,"clean",async()=>{throw Error("Scan cancelled")}),/cancelled/);
console.log("RASTER PASS (identity, gray/BW, bounds, cooperative cancellation)");
