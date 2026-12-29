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
 close(){if(this.readyState==="closed")return;this.readyState="closed";const p=this.peer;queueMicrotask(()=>{this.onclose?.();if(p&&p.readyState!=="closed"){p.readyState="closed";p.onclose?.();}});}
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
// Pairing regression harness: actual session create/join/finish against simulated ICE.
// It intentionally does not claim a real browser/network connection.
const realRTC=globalThis.RTCPeerConnection,realSetTimeout=globalThis.setTimeout,realClearTimeout=globalThis.clearTimeout;
const {CONNECT_TTL}=await import("../lib/bece-drop.ts");
const template=t.sdp;
let candidate=true,throwNative=false,instances=[],timeoutCallbacks=new Map(),seq=0;
class FakePC{
 iceGatheringState="complete";iceConnectionState="new";connectionState="new";localDescription=null;remoteDescription=null;channel=null;
 constructor(){instances.push(this);}
 createDataChannel(){this.channel=new Channel();return this.channel;}
 async createOffer(){return {type:"offer",sdp:candidate?template:template.replace(/^a=candidate:[^\r\n]+\r?\n/m,"")};}
 async createAnswer(){return {type:"answer",sdp:candidate?template:template.replace(/^a=candidate:[^\r\n]+\r?\n/m,"")};}
 async setLocalDescription(d){this.localDescription=d;}
 async setRemoteDescription(d){if(throwNative)throw Error("RAW TOKEN MUST NOT BE SHOWN");this.remoteDescription=d;}
 close(){this.connectionState="closed";}
}
globalThis.RTCPeerConnection=FakePC;
globalThis.setTimeout=(fn,ms,...args)=>{if(ms===CONNECT_TTL){const key={id:++seq};timeoutCallbacks.set(key,fn);return key;}return realSetTimeout(fn,ms,...args);};
globalThis.clearTimeout=(key)=>{if(timeoutCallbacks.has(key)){timeoutCallbacks.delete(key);return;}return realClearTimeout(key);};
try{
 candidate=false;let zero=new DropSession(()=>{});await zero.create();assert.equal(zero.state.phase,"closed");assert.equal(zero.state.token,"");assert.match(zero.state.error,/Tidak ada kandidat jaringan lokal/);
 candidate=true;let A=new DropSession(()=>{}),B=new DropSession(()=>{});await A.create();assert.equal(A.state.phase,"invitation");assert.match(A.state.message,/pindai kembali/);await B.join(A.state.token);assert.equal(B.state.phase,"answer");assert.match(B.state.message,/WAJIB pindai/);assert.equal(B.state.ready,false);assert.equal(timeoutCallbacks.size,0);
 await A.finish(B.state.token);assert.equal(A.state.phase,"connecting");assert.equal(A.state.code,B.state.code);assert.equal(A.state.token,"");assert.equal(timeoutCallbacks.size,1);assert.match(A.state.message,/35 detik/);
 // Simulate successful transport and mutual explicit verification.
 const pa=instances.at(-2),pb=instances.at(-1),rc=new Channel();pa.channel.peer=rc;rc.peer=pa.channel;pb.ondatachannel({channel:rc});pa.channel.onopen();rc.onopen();assert.equal(timeoutCallbacks.size,0);assert.equal(A.state.phase,"verify");assert.equal(B.state.phase,"verify");A.verify();B.verify();await wait(()=>A.state.ready&&B.state.ready);assert.equal(A.state.phase,"ready");assert.equal(B.state.phase,"ready");A.close();B.close();
 A=new DropSession(()=>{});B=new DropSession(()=>{});await A.create();await B.join(A.state.token);await A.finish(B.state.token);assert.equal(timeoutCallbacks.size,1);[...timeoutCallbacks.values()][0]();assert.equal(A.state.phase,"closed");assert.equal(A.state.code,"");assert.equal(A.state.token,"");assert.match(A.state.error,/Koneksi langsung tidak terbentuk/);B.close();
 A=new DropSession(()=>{});B=new DropSession(()=>{});await A.create();await B.join(A.state.token);const q=instances.at(-1);q.iceConnectionState="failed";q.oniceconnectionstatechange();assert.equal(B.state.phase,"closed");assert.match(B.state.error,/QR jawaban belum dipindai/);A.close();
 A=new DropSession(()=>{});B=new DropSession(()=>{});await A.create();candidate=false;await B.join(A.state.token);assert.equal(B.state.phase,"closed");assert.match(B.state.error,/Tidak ada kandidat jaringan lokal/);A.close();candidate=true;
 A=new DropSession(()=>{});B=new DropSession(()=>{});await A.create();throwNative=true;await B.join(A.state.token);assert.equal(B.state.phase,"closed");assert.doesNotMatch(B.state.error,/RAW TOKEN/);A.close();throwNative=false;
 console.log("PASS: pairing zero candidates in offer and answer, two-way QR step, matching verification code, 35-second timeout arming/cancel, simulated success, ICE failure diagnostics, no native raw error leak.");
}finally{globalThis.RTCPeerConnection=realRTC;globalThis.setTimeout=realSetTimeout;globalThis.clearTimeout=realClearTimeout;}
