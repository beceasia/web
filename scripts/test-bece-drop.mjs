import assert from "node:assert/strict";
import { encodeToken,decodeToken,newId,validateFileInfo,safeName,safeMime,MAX_FILE,PAIR_TTL } from "../lib/bece-drop.ts";
const id=newId();
assert.match(id,/^[A-Za-z0-9_-]{22}$/);
const t={v:1,id,expires:Date.now()+PAIR_TTL,type:"offer",sdp:"v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=fingerprint:sha-256 "+Array(32).fill("AB").join(":")+"\r\na=candidate:1 1 UDP 1 192.168.1.2 12345 typ host\r\n"};
assert.deepEqual(await decodeToken(await encodeToken(t)),t);
for(const bad of [{...t,expires:Date.now()-1},{...t,id:"bad"},{...t,v:2},{...t,sdp:t.sdp+"m=video 9 UDP/TLS/RTP/SAVPF 96\r\n"},{...t,sdp:t.sdp.replace("typ host","typ relay")}]) await assert.rejects(async()=>decodeToken(await encodeToken(bad)));
await assert.rejects(()=>decodeToken("BD1.!!!"));
await assert.rejects(()=>decodeToken("BD1."+"A".repeat(24000)));
assert.equal(safeName("../a<b>\u0000.txt"),"_a_b__.txt");
assert.equal(safeMime("text/html;script"),"application/octet-stream");
const m={id,name:"File Indonesia-é.txt",size:MAX_FILE,mime:"text/plain"};
assert.deepEqual(validateFileInfo(m),m);
for(const bad of [{...m,size:-1},{...m,size:MAX_FILE+1},{...m,size:0.5},{...m,id:"bad"},{...m,name:"A".repeat(251)}])assert.throws(()=>validateFileInfo(bad));
console.log("PASS: token round-trip, expiration, invalid ID/version/media/relay, malformed/oversize token, filename/MIME, bounds and size validation.");
// Synthetic transport-only harness tests state machine independently of OS ICE.
// Real network QA remains a separate browser/device check.
const {DropSession,CHUNK}=await import("../lib/bece-drop.ts");
class Channel{
 readyState="open";bufferedAmount=0;bufferedAmountLowThreshold=0;binaryType="arraybuffer";peer=null;label="bece-drop-v1";
 send(d){if(this.readyState!=="open")throw Error("closed");const copy=typeof d==="string"?d:d.slice(0);queueMicrotask(()=>{if(this.peer.readyState==="open")this.peer.onmessage?.({data:copy});});}
 close(){if(this.readyState==="closed")return;this.readyState="closed";const p=this.peer;queueMicrotask(()=>{this.onclose?.();if(p.readyState!=="closed"){p.readyState="closed";p.onclose?.();}});}
}
function paired(){const a=new DropSession(()=>{}),b=new DropSession(()=>{}),l=new Channel(),r=new Channel();l.peer=r;r.peer=l;a.bind(l);b.bind(r);for(const s of [a,b])s.patch({status:"connected",code:"ABCDEF12"});a.verify();b.verify();return {a,b,l,r};}
const wait=async f=>{for(let i=0;i<1000;i++){if(f())return;await new Promise(r=>setTimeout(r,5));}throw Error("test timeout");};
let {a,b,l}=paired();await wait(()=>a.state.ready&&b.state.ready);
let file=new File([new Uint8Array(16*1024*1024).map((_,i)=>i%251)],"synthetic.bin",{type:"application/octet-stream"});
assert.equal(a.send(file),true);await wait(()=>b.state.incoming!==null);assert.equal(b.state.received,null);b.reject();await wait(()=>a.state.outgoing===null);assert.equal(b.state.received,null);
assert.equal(a.send(file),true);await wait(()=>b.state.incoming!==null);b.accept();await wait(()=>b.state.received!==null&&a.state.outgoing===null);
assert.deepEqual(new Uint8Array(await b.state.received.blob.arrayBuffer()),new Uint8Array(await file.arrayBuffer()));b.clearReceived();
assert.equal(b.send(new File([],"empty.txt",{type:"text/plain"})),true);await wait(()=>a.state.incoming!==null);a.accept();await wait(()=>a.state.received!==null&&b.state.outgoing===null);assert.equal(a.state.received.blob.size,0);a.clearReceived();
l.send(JSON.stringify({t:"offer",info:{id:"bad",name:"x",size:MAX_FILE+1,mime:"text/plain"}}));await wait(()=>b.state.status==="closed"&&a.state.status==="closed");
({a,b,l}=paired());await wait(()=>a.state.ready&&b.state.ready);a.send(file);await wait(()=>b.state.incoming!==null);a.close("Cancelled");await wait(()=>b.state.status==="closed");assert.equal(b.state.received,null);
({a,b,l}=paired());await wait(()=>a.state.ready&&b.state.ready);l.send(JSON.stringify({t:"offer",info:{id:newId(),name:"malformed.bin",size:CHUNK,mime:"application/octet-stream"}}));await wait(()=>b.state.incoming!==null);b.accept();l.send(new ArrayBuffer(1));await wait(()=>b.state.status==="closed");assert.equal(b.state.received,null);
console.log("PASS: synthetic channel state machine, 16MiB byte equality, empty file, rejection, cancellation, oversized metadata and undersized malicious chunk fail closed.");
