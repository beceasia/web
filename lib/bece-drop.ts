/** Independent WebRTC transport. No signaling service, trackers, STUN/TURN or storage. */
export const MAX_FILE=64*1024*1024, CHUNK=16*1024, HIGH=512*1024, LOW=128*1024;
export const PAIR_TTL=5*60*1000, CONNECT_TTL=35000;
const LOCAL_HINT="Pastikan kedua perangkat memakai Wi-Fi/hotspot pribadi yang sama, buka browser langsung, dan tetap aktif. Jaringan tamu/kantor bisa mengisolasi perangkat; jangan nonaktifkan firewall.";
const LOCAL_FAILED="Koneksi langsung tidak terbentuk. "+LOCAL_HINT;
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=(u:Uint8Array)=>btoa(Array.from(u,b=>String.fromCharCode(b)).join("")).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
export const newId=()=>b64(crypto.getRandomValues(new Uint8Array(16)));
export type PairToken={v:1;id:string;expires:number;type:"offer"|"answer";sdp:string};
export type FileInfo={id:string;name:string;size:number;mime:string};
export type PairPhase="idle"|"gathering"|"invitation"|"answer"|"connecting"|"verify"|"ready"|"closed";
export type DropState={status:string;phase:PairPhase;token:string;code:string;localVerified:boolean;peerVerified:boolean;ready:boolean;incoming:FileInfo|null;outgoing:FileInfo|null;progress:number;direction:"send"|"receive"|null;received:{info:FileInfo;blob:Blob}|null;message:string;error:string};
export const initialState=():DropState=>({status:"idle",phase:"idle",token:"",code:"",localVerified:false,peerVerified:false,ready:false,incoming:null,outgoing:null,progress:0,direction:null,received:null,message:"",error:""});
export function safeName(n:string){return n.normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]/g,"_").replace(/^\.+/,"").trim().slice(0,180)||"file";}
export function safeMime(m:string){return /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i.test(m)&&m.length<=120?m:"application/octet-stream";}
class PairInputError extends Error {}
function checkedToken(t:unknown):PairToken{
 if(typeof t!=="object"||!t)throw new PairInputError("Kode pasangan tidak valid.");
 const x=t as PairToken;
 if(x.v!==1||!["offer","answer"].includes(x.type)||!/^[-_A-Za-z0-9]{22}$/.test(x.id)||!Number.isSafeInteger(x.expires)||x.expires<Date.now()||x.expires>Date.now()+PAIR_TTL+30000||typeof x.sdp!=="string"||x.sdp.length>16000||!x.sdp.startsWith("v=0"))throw new PairInputError("Kode pasangan tidak valid atau sudah kedaluwarsa.");
 const lines=x.sdp.split(/\r?\n/),media=lines.filter(l=>l.startsWith("m="));
 if(!lines.some(l=>l.startsWith("a=candidate:")&&/\btyp host\b/.test(l)))throw new PairInputError("Tidak ada kandidat jaringan lokal dari browser. Gunakan Safari/Chrome/Edge terbaru pada Wi-Fi atau hotspot pribadi yang sama dan diizinkan; izin jaringan lokal jika diminta.");
 if(media.length!==1||!/^m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel\s*$/.test(media[0])||!/^a=fingerprint:sha-256 (?:[A-Fa-f0-9]{2}:){31}[A-Fa-f0-9]{2}\r?$/m.test(x.sdp)||x.sdp.split(/\r?\n/).some(l=>l.startsWith("a=candidate:")&&!/\btyp host\b/.test(l)))throw new PairInputError("Tipe jaringan tidak didukung.");
 return x;
}
async function cappedStream(stream:ReadableStream<Uint8Array>,max:number){
 const reader=stream.getReader();let total=0;const chunks:Uint8Array[]=[];
 try{while(true){const r=await reader.read();if(r.done)break;total+=r.value.length;if(total>max)throw new PairInputError("Kode terlalu besar.");chunks.push(r.value);}}
 finally{await reader.cancel().catch(()=>{});}
 const out=new Uint8Array(total);let p=0;for(const c of chunks){out.set(c,p);p+=c.length;}return out;
}
export async function encodeToken(t:PairToken){
 const bytes=enc.encode(JSON.stringify(t));
 if(typeof CompressionStream!=="undefined"){
  const z=await cappedStream(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),20000);
  return "BD1Z."+b64(z);
 }
 return "BD1."+b64(bytes);
}
export async function decodeToken(input:string){
 const s=input.trim();if(s.length>24000||!/^BD1Z?\.[A-Za-z0-9_-]+$/.test(s))throw new PairInputError("Kode pasangan tidak valid.");
 let b=unb64(s.slice(s.indexOf(".")+1));
 if(s.startsWith("BD1Z.")){
  if(typeof DecompressionStream==="undefined")throw new PairInputError("Browser tidak mendukung kode ini. Gunakan browser terbaru.");
  b=await cappedStream(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip")),20000);
 }
 if(b.length>20000)throw new PairInputError("Kode terlalu besar.");
 return checkedToken(JSON.parse(dec.decode(b)));
}
export function validateFileInfo(x:unknown):FileInfo{
 if(typeof x!=="object"||!x)throw Error("Metadata file salah.");
 const m=x as FileInfo;
 if(typeof m.id!=="string"||!/^[-_A-Za-z0-9]{22}$/.test(m.id)||typeof m.name!=="string"||m.name.length>250||typeof m.mime!=="string"||m.mime.length>120||!Number.isSafeInteger(m.size)||m.size<0||m.size>MAX_FILE)throw Error("Metadata file tidak valid.");
 return {id:m.id,name:safeName(m.name),size:m.size,mime:safeMime(m.mime)};
}
async function fingerprint(a:PairToken,b:PairToken){
 const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(a.id+"\n"+a.sdp+"\n"+b.sdp)));
 return Array.from(hash.slice(0,4),x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();
}
function gather(pc:RTCPeerConnection){return new Promise<void>((resolve,reject)=>{
 if(pc.iceGatheringState==="complete")return resolve();
 const cleanup=()=>{clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",check);};
 const check=()=>{if(pc.iceGatheringState==="complete"){cleanup();resolve();}};
 const timer=setTimeout(()=>{cleanup();reject(new PairInputError("Pembuatan kode jaringan lokal melewati batas waktu. Pastikan browser mendukung WebRTC dan jaringan lokal diizinkan. Coba Wi-Fi/hotspot pribadi lain."));},12000);
 pc.addEventListener("icegatheringstatechange",check);
});}
export class DropSession{
 state=initialState();private pc:RTCPeerConnection|null=null;private dc:RTCDataChannel|null=null;
 private offer:PairToken|null=null;private answer:PairToken|null=null;private timer:ReturnType<typeof setTimeout>|undefined;private file:File|null=null;
 private recv:FileInfo|null=null;private chunks:ArrayBuffer[]=[];private count=0;private sending=false;private sentEnd=false;private closed=false;
 private update:(state:DropState)=>void;constructor(update:(state:DropState)=>void){this.update=update;}
 private patch(p:Partial<DropState>){this.state={...this.state,...p};this.update(this.state);}
 private fail(message:string){this.close(message);}
 private arm(ms=60000,message="Waktu tunggu habis. Sambungkan ulang perangkat."){clearTimeout(this.timer);this.timer=setTimeout(()=>this.fail(message),ms);}
 private networkFailure(){if(this.closed)return;this.fail(this.state.status==="connected"?"Koneksi langsung terputus. "+LOCAL_HINT:this.state.phase==="answer"?"QR jawaban belum dipindai pada perangkat pertama, atau jaringan langsung diblokir. "+LOCAL_HINT:LOCAL_FAILED);}
 private connecting(code:string){this.patch({phase:"connecting",code,token:"",message:"QR jawaban diterima. Menguji koneksi langsung antar perangkat (maks. 35 detik)..."});this.arm(CONNECT_TTL,LOCAL_FAILED);}
 private disarm(){clearTimeout(this.timer);}
 private setup(){
  if(this.pc||this.closed)throw new PairInputError("Putus sambungan lama terlebih dahulu.");
  const pc=new RTCPeerConnection({iceServers:[],iceTransportPolicy:"all",bundlePolicy:"max-bundle"});this.pc=pc;
  this.patch({status:"pairing",phase:"gathering",error:"",message:"Menyiapkan kandidat jaringan lokal..."});
  pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(pc.connectionState)&&!this.closed)this.networkFailure();};
  pc.oniceconnectionstatechange=()=>{if(pc.iceConnectionState==="failed"&&!this.closed)this.networkFailure();};
  pc.ondatachannel=(e)=>{if(this.dc||e.channel.label!=="bece-drop-v1"){e.channel.close();this.fail("Kanal tidak dikenal.");return;}this.bind(e.channel);};
  this.arm(PAIR_TTL);
  return pc;
 }
 private bind(dc:RTCDataChannel){
  this.dc=dc;dc.binaryType="arraybuffer";dc.bufferedAmountLowThreshold=LOW;
  dc.onopen=()=>{if(this.closed)return;this.patch({status:"connected",phase:"verify",message:"Koneksi langsung terbentuk. Cocokkan kode dan tekan verifikasi pada KEDUA layar."});this.arm(PAIR_TTL);this.ready();};
  dc.onclose=()=>{if(!this.closed)this.fail("Koneksi terputus.");};
  dc.onerror=()=>{if(!this.closed)this.fail("Kesalahan kanal data.");};
  dc.onmessage=(e)=>{try{this.message(e.data);}catch{this.fail("Pesan tidak valid. Koneksi ditutup demi keamanan.");}};
 }
 async create(){
  try{const pc=this.setup();this.bind(pc.createDataChannel("bece-drop-v1",{ordered:true}));await pc.setLocalDescription(await pc.createOffer());await gather(pc);
   this.offer=checkedToken({v:1,id:newId(),expires:Date.now()+PAIR_TTL,type:"offer",sdp:pc.localDescription!.sdp});const token=await encodeToken(this.offer);if(!this.closed)this.patch({phase:"invitation",token,message:"Langkah 1: pindai undangan ini di perangkat kedua. Setelah QR jawaban muncul di sana, pindai kembali pada perangkat pertama."});
  }catch(e){this.fail(e instanceof PairInputError?e.message:"Gagal membuat undangan lokal. "+LOCAL_HINT);}
 }
 async join(input:string){
  try{const offer=await decodeToken(input);if(offer.type!=="offer")throw new PairInputError("Masukkan kode undangan, bukan jawaban.");const pc=this.setup();this.offer=offer;await pc.setRemoteDescription({type:"offer",sdp:offer.sdp});await pc.setLocalDescription(await pc.createAnswer());await gather(pc);
   this.answer=checkedToken({v:1,id:offer.id,expires:offer.expires,type:"answer",sdp:pc.localDescription!.sdp});const token=await encodeToken(this.answer),code=await fingerprint(offer,this.answer);if(!this.closed)this.patch({phase:this.state.status==="connected"?"verify":"answer",token,code,message:this.state.status==="connected"?"Cocokkan kode pada kedua layar.":"Langkah 2: QR jawaban siap. WAJIB pindai QR ini pada perangkat pertama, lalu tekan Sambungkan di sana."});
  }catch(e){this.fail(e instanceof PairInputError?e.message:"Kode undangan tidak dapat diproses atau koneksi lokal tidak tersedia. "+LOCAL_HINT);}
 }
 async finish(input:string){
  try{if(!this.pc||!this.offer||this.answer||this.closed)throw new PairInputError("Belum ada undangan aktif.");const answer=await decodeToken(input);if(answer.type!=="answer"||answer.id!==this.offer.id||answer.expires!==this.offer.expires)throw new PairInputError("Jawaban tidak sesuai undangan ini.");
   this.answer=answer;const code=await fingerprint(this.offer,answer);if(this.closed)return;this.connecting(code);await this.pc.setRemoteDescription({type:"answer",sdp:answer.sdp});
  }catch(e){this.fail(e instanceof PairInputError?e.message:"Kode jawaban tidak dapat diproses atau koneksi langsung gagal. "+LOCAL_HINT);}
 }
 private control(x:object){if(!this.dc||this.dc.readyState!=="open")throw Error("Koneksi belum siap.");this.dc.send(JSON.stringify(x));}
 verify(){if(!this.state.code||this.state.status!=="connected"||this.state.localVerified)return;try{this.control({t:"verify"});this.patch({localVerified:true});this.ready();}catch{this.fail("Verifikasi gagal.");}}
 private ready(){if(this.state.status==="connected"&&this.state.localVerified&&this.state.peerVerified){this.disarm();this.patch({phase:"ready",ready:true,token:"",message:"Perangkat terverifikasi. Siap mengirim atau menerima file."});}}
 send(file:File){
  if(!this.state.ready||this.state.incoming||this.state.outgoing||this.recv||this.state.received)return false;
  if(file.size>MAX_FILE){this.patch({error:"Batas 64 MiB per file."});return false;}
  try{const info=validateFileInfo({id:newId(),name:safeName(file.name),size:file.size,mime:safeMime(file.type)});this.file=file;this.sentEnd=false;this.patch({outgoing:info,direction:"send",progress:0,error:"",message:"Menunggu persetujuan penerima..."});this.control({t:"offer",info});this.arm();return true;}
  catch{this.fail("Gagal menawarkan file.");return false;}
 }
 accept(){const info=this.state.incoming;if(!this.state.ready||!info||this.state.outgoing||this.state.received||this.recv)return;
  try{this.recv=info;this.chunks=[];this.count=0;this.control({t:"accept",id:info.id});this.patch({incoming:null,direction:"receive",progress:0,message:"Menerima file...",error:""});this.arm();}catch{this.fail("Gagal menerima file.");}
 }
 reject(){const info=this.state.incoming;if(!info)return;try{this.control({t:"reject",id:info.id});this.patch({incoming:null,message:"File ditolak."});this.disarm();}catch{this.fail("Gagal menolak file.");}}
 clearReceived(){this.patch({received:null,progress:0,direction:null,message:"Siap untuk file berikutnya."});}
 private message(data:unknown){
  if(data instanceof ArrayBuffer){
   if(!this.state.ready||!this.recv||data.byteLength<1||data.byteLength!==Math.min(CHUNK,this.recv.size-this.count))throw Error("invalid chunk");
   this.chunks.push(data);this.count+=data.byteLength;this.patch({progress:this.recv.size?this.count/this.recv.size:1});this.arm();return;
  }
  if(typeof data!=="string"||data.length>2048)throw Error("invalid message");
  const x=JSON.parse(data);if(!x||typeof x!=="object"||typeof x.t!=="string")throw Error("invalid control");
  if(x.t==="verify"){if(this.state.peerVerified)throw Error("duplicate verify");this.patch({peerVerified:true});this.ready();return;}
  if(!this.state.ready)throw Error("unverified");
  if(x.t==="offer"){
   const info=validateFileInfo(x.info);
   if(this.state.incoming||this.state.outgoing||this.recv||this.state.received){this.control({t:"reject",id:info.id});return;}
   this.patch({incoming:info,message:"Periksa nama dan ukuran sebelum menerima."});this.arm();return;
  }
  if(x.t==="accept"&&this.state.outgoing&&this.state.outgoing.id===x.id&&!this.sending&&!this.sentEnd){void this.transmit();return;}
  if(x.t==="reject"&&this.state.outgoing&&this.state.outgoing.id===x.id&&!this.sending&&!this.sentEnd){this.file=null;this.patch({outgoing:null,direction:null,progress:0,message:"Penerima menolak file."});this.disarm();return;}
  if(x.t==="end"&&this.recv&&this.recv.id===x.id&&this.count===this.recv.size){
   const info=this.recv;const blob=new Blob(this.chunks,{type:"application/octet-stream"});this.recv=null;this.chunks=[];this.count=0;this.control({t:"done",id:info.id});this.disarm();this.patch({received:{info,blob},progress:1,message:"File lengkap. Unduh atau simpan sekarang."});return;
  }
  if(x.t==="done"&&this.state.outgoing&&this.state.outgoing.id===x.id&&this.sentEnd){this.file=null;this.sentEnd=false;this.disarm();this.patch({outgoing:null,progress:1,message:"Perangkat penerima mengonfirmasi file lengkap."});return;}
  throw Error("unexpected control");
 }
 private async transmit(){
  const file=this.file,dc=this.dc,info=this.state.outgoing;if(!file||!dc||!info)return this.fail("File tidak tersedia.");
  this.sending=true;this.patch({message:"Mengirim file..."});
  try{for(let i=0;i<file.size;i+=CHUNK){
    while(dc.bufferedAmount>HIGH){await new Promise(r=>setTimeout(r,20));if(this.closed||dc.readyState!=="open")return;}
    if(this.closed)return;const chunk=await file.slice(i,i+CHUNK).arrayBuffer();if(this.closed)return;dc.send(chunk);
    this.patch({progress:Math.min(1,(i+chunk.byteLength)/file.size)});this.arm();
   }
   if(this.closed)return;this.sending=false;this.sentEnd=true;this.control({t:"end",id:info.id});this.arm();this.patch({message:"Menunggu konfirmasi file lengkap..."});
  }catch{this.fail("Transfer gagal. Sambungkan ulang.");}
  finally{this.sending=false;}
 }
 close(error=""){
  if(this.closed)return;this.closed=true;this.disarm();if(this.dc){this.dc.onclose=null;this.dc.close();}if(this.pc){this.pc.onconnectionstatechange=null;this.pc.oniceconnectionstatechange=null;this.pc.close();}
  this.file=null;this.recv=null;this.chunks=[];this.offer=null;this.answer=null;this.dc=null;this.pc=null;this.state={...initialState(),status:"closed",phase:"closed",error,message:error?"":"Koneksi ditutup."};this.update(this.state);
 }
}
