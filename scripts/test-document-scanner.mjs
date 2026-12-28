import assert from "node:assert/strict";
import { fullQuad, validQuad, moveCorner, perspective, rasterHeader, safeFilename, makePdf } from "../lib/document-scanner.ts";
const full=fullQuad();
assert(validQuad(full));
assert.equal(moveCorner(full,0,{x:.9,y:.9}),full);
assert.equal(moveCorner(full,1,{x:-1,y:.5}),full);
const q=[{x:.2,y:.1},{x:.8,y:.04},{x:.86,y:.9},{x:.13,y:.94}];
assert(validQuad(q));
const map=perspective(q);
for(const [i,[u,v]] of [[0,[0,0]],[1,[1,0]],[2,[1,1]],[3,[0,1]]]){
 const p=map(u,v);assert(Math.abs(p.x-q[i].x)<1e-9&&Math.abs(p.y-q[i].y)<1e-9);
}
const png=new Uint8Array(24);png.set([137,80,78,71,13,10,26,10]);png.set([73,72,68,82],12);
new DataView(png.buffer).setUint32(16,800);new DataView(png.buffer).setUint32(20,900);
assert.deepEqual(rasterHeader(png),{width:800,height:900,type:"image/png"});
const jpeg=new Uint8Array([255,216,255,192,0,11,8,0,100,0,200,1,1,17,0,255,217]);
assert.deepEqual(rasterHeader(jpeg),{width:200,height:100,type:"image/jpeg"});
const webp=new Uint8Array(30);webp.set(new TextEncoder().encode("RIFF"),0);webp.set(new TextEncoder().encode("WEBPVP8X"),8);webp[24]=99;webp[27]=199;
assert.deepEqual(rasterHeader(webp),{width:100,height:200,type:"image/webp"});
webp[20]=2;assert.equal(rasterHeader(webp),null);
assert.equal(rasterHeader(new TextEncoder().encode("<svg>")),null);
assert.equal(rasterHeader(new TextEncoder().encode("%PDF-1.4")),null);
assert.equal(safeFilename("../Dokumen Ékspor.jpg"),"_Dokumen Ékspor");
assert.throws(()=>makePdf([], "a4"));
assert.throws(()=>makePdf([{jpeg:new Uint8Array([1,2]),width:10,height:10}], "a4"));
const pdf=makePdf([{jpeg,width:200,height:100},{jpeg,width:200,height:100}],"a4");
const text=new TextDecoder().decode(await pdf.arrayBuffer());
assert(text.startsWith("%PDF-1.4")&&text.includes("/Count 2")&&text.includes("%%EOF"));
console.log("Scanner unit assertions PASS (geometry, raster signatures, safe name, PDF structure).");
