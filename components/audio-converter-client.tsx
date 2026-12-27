"use client";
import { useEffect, useRef, useState } from "react";
import type { FFmpeg } from "@ffmpeg/ffmpeg";
import { Download, FileAudio, ShieldCheck, X, Music2 } from "lucide-react";
import type { Locale } from "@/data/apps";
import { ENGINE_PATH, MAX_INPUT, MOBILE_INPUT, MAX_SECONDS, MAX_OUTPUT, conversionArgs, extension, formats, inputs, safeName, type Format } from "@/lib/audio-converter";

const field = "mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900";
const mb = (n: number) => (n / 1024 / 1024).toFixed(2) + " MB";
type Output = { url: string; name: string; size: number };
type Probe = { streams?: Array<{codec_type?:string;duration?:string}>; format?:{duration?:string} };

async function probe(engine:FFmpeg, input:string, demux?:string):Promise<number> {
  const result=await engine.ffprobe(["-v","error","-protocol_whitelist","file,pipe",...(demux?["-f",demux]:[]),"-show_entries","stream=codec_type,duration:format=duration","-of","json",input,"-o","probe.json"],30000);
  if(result!==0) throw Error("File rusak atau codec tidak didukung.");
  const raw=await engine.readFile("probe.json","utf8");
  await engine.deleteFile("probe.json");
  const p=JSON.parse(String(raw)) as Probe;
  const audio=p.streams?.find(x=>x.codec_type==="audio");
  if(!audio) throw Error("Tidak ditemukan track audio.");
  const d=Number(audio.duration || p.format?.duration);
  if(!Number.isFinite(d)||d<=0)throw Error("Durasi tidak dapat dibaca dengan aman.");
  return d;
}

export function AudioConverterClient({locale}: {locale:Locale}) {
  const id=locale==="id";
  const tr=(a:string,b:string)=>id?a:b;
  const [file,setFile]=useState<File|null>(null);
  const [format,setFormat]=useState<Format>("mp3");
  const [bitrate,setBitrate]=useState(192);
  const [rate,setRate]=useState(44100);
  const [channels,setChannels]=useState<1|2>(2);
  const [start,setStart]=useState("0");
  const [end,setEnd]=useState("");
  const [busy,setBusy]=useState(false);
  const [phase,setPhase]=useState("");
  const [progress,setProgress]=useState(0);
  const [error,setError]=useState("");
  const [result,setResult]=useState<Output|null>(null);
  const [duration,setDuration]=useState<number|null>(null);
  const engineRef=useRef<FFmpeg|null>(null), serial=useRef(0), outputRef=useRef<string|null>(null);
  const inputRef=useRef<HTMLInputElement|null>(null);
  const running=useRef(false);
  const f=formats[format];

  const clearResult=()=>{if(outputRef.current) URL.revokeObjectURL(outputRef.current);outputRef.current=null;setResult(null);};
  useEffect(()=>()=>{serial.current++;engineRef.current?.terminate();if(outputRef.current) URL.revokeObjectURL(outputRef.current);},[]);
  const clear=()=>{if(running.current)return;clearResult();setFile(null);setDuration(null);setError("");setPhase("");setProgress(0);if(inputRef.current)inputRef.current.value="";};
  const choose=(next:File|null)=>{
    if(running.current)return;
    clearResult();setFile(null);setDuration(null);setError("");setPhase("");setProgress(0);
    if(!next)return;
    const max=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||navigator.maxTouchPoints>1?MOBILE_INPUT:MAX_INPUT;
    if(!Object.hasOwn(inputs,extension(next.name))){setError(tr("Ekstensi file tidak didukung. Pilih file audio/video lokal.","Unsupported extension. Select a local audio/video file."));return;}
    if(next.size<1||next.size>max){setError(tr("File kosong atau melebihi batas ","Empty file or above limit ")+mb(max));return;}
    setFile(next);
  };
  const cancel=()=>{if(!running.current)return;serial.current++;engineRef.current?.terminate();engineRef.current=null;running.current=false;setBusy(false);setProgress(0);setPhase(tr("Dibatalkan. Tidak ada hasil yang disimpan.","Cancelled. No result saved."));};
  const convert=async()=>{
    if(!file||running.current)return;
    const a=Number(start),b=end.trim()===""?null:Number(end);
    if(start.trim()===""||!Number.isFinite(a)||a<0||a>=MAX_SECONDS||(b!==null&&(!Number.isFinite(b)||b<=a||b>MAX_SECONDS))){setError(tr("Isi detik awal dan akhir yang valid.","Enter valid start and end seconds."));return;}
    if(typeof WebAssembly==="undefined"||typeof Worker==="undefined"){setError(tr("Browser tidak mendukung WebAssembly/Worker.","This browser does not support WebAssembly/Worker."));return;}
    running.current=true;const token=++serial.current;
    const current=()=>serial.current===token;
    const check=()=>{if(!current())throw Error("cancelled");};
    setBusy(true);setError("");clearResult();setProgress(0);setPhase(tr("Memuat mesin lokal (unduhan awal ±35 MB)…","Loading local engine (initial download ~35 MB)…"));
    let engine:FFmpeg|null=null;
    const timer=window.setTimeout(()=>{if(current()){cancel();setError(tr("Waktu proses melebihi 5 menit. Coba file lebih kecil.","Processing exceeded 5 minutes. Try a smaller file."));}},300000);
    try{
      const {FFmpeg}=await import("@ffmpeg/ffmpeg");check();
      engine=new FFmpeg();engineRef.current=engine;
      const base=location.origin+ENGINE_PATH;
      await engine.load({coreURL:base+"/ffmpeg-core.js",wasmURL:base+"/ffmpeg-core.wasm",classWorkerURL:base+"/worker.js"});check();
      setProgress(12);setPhase(tr("Membaca file di perangkat…","Reading file on your device…"));
      const bytes=new Uint8Array(await file.arrayBuffer());check();await engine.writeFile("input.media",bytes);check();
      const demux=inputs[extension(file.name)];
      const d=await probe(engine,"input.media",demux);check();setDuration(d);
      const settings={format,bitrate,rate:format==="opus"?48000:rate,channels,start:a,end:b};
      const args=conversionArgs(demux,settings,d);
      const length=(b??d)-a;
      engine.on("progress",({time})=>{
        if(current()&&Number.isFinite(time))setProgress(p=>Math.max(p,Math.min(92,18+74*(time/1e6)/length)));
      });
      setProgress(18);setPhase(tr("Mengonversi audio…","Converting audio…"));
      const exit=await engine.exec(args,240000);check();
      if(exit!==0)throw Error(tr("Konversi gagal. Codec file mungkin tidak didukung.","Conversion failed. Source codec may not be supported."));
      setPhase(tr("Memeriksa hasil…","Checking result…"));setProgress(94);
      const path="output."+f.ext;
      const actual=await probe(engine,path);check();
      if(Math.abs(actual-length)>Math.max(0.35,length*.03))throw Error(tr("Durasi hasil berbeda. Coba format lain atau trim lebih pendek.","Output duration differs. Try another format or shorter trim."));
      const data=await engine.readFile(path);check();
      if(typeof data==="string"||data.byteLength===0||data.byteLength>=MAX_OUTPUT)throw Error(tr("Hasil kosong atau terlalu besar.","Empty or oversized output."));
      const blob=new Blob([new Uint8Array(data)],{type:f.mime});const url=URL.createObjectURL(blob);
      outputRef.current=url;setResult({url,name:safeName(file.name)+(a>0||b!==null?"-trim":"")+"-"+format+"."+f.ext,size:blob.size});
      setProgress(100);setPhase(tr("Selesai. Unduh hasil di bawah.","Done. Download the result below."));
    }catch(e){
      if(current()){setError(e instanceof Error?e.message:tr("Proses gagal. Coba file lain.","Process failed. Try another file."));setPhase("");setProgress(0);}
    }finally{
      window.clearTimeout(timer);
      // Discard all media and encoder memory; no persistent storage.
      if(engineRef.current===engine){engine?.terminate();engineRef.current=null;}
      if(current()){running.current=false;setBusy(false);}
    }
  };

  return <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
    <div className="mb-6">
      <div className="flex items-center gap-2 text-sm font-bold text-teal"><Music2 size={20}/> BECE ASIA • {tr("ALAT MEDIA","MEDIA TOOL")} <span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">BETA</span></div>
      <h1 className="mt-3 text-3xl font-black tracking-tight text-navy sm:text-5xl">Audio Converter</h1>
      <p className="mt-3 max-w-2xl text-slate-600">{tr("Ubah format audio, ambil suara dari video, atau potong bagian yang Anda perlukan. Tanpa iklan tambahan, login atau watermark.","Convert audio formats, extract audio from video or trim a section. No added ads, login or watermark.")}</p>
    </div>
    <div className="rounded-2xl border border-teal/20 bg-teal/5 p-4 text-sm leading-6 text-slate-700 flex gap-3"><ShieldCheck className="shrink-0 text-teal" size={22}/><p><strong>{tr("File tidak diunggah.","Your file is not uploaded.")}</strong> {tr("Pemrosesan berlangsung di browser; mesin konversi diunduh dari BECE Asia (~35 MB) saat mulai. Gunakan hanya file milik Anda atau yang diizinkan. Tidak ada pengunduh YouTube atau tautan eksternal.","Processing runs in your browser; the conversion engine downloads from BECE Asia (~35 MB) on demand. Use only files you own or are authorized to use. No YouTube downloader or external URL support.")}</p></div>
    <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <h2 className="text-xl font-bold text-navy">1. {tr("Pilih file","Choose file")}</h2>
      <label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files[0]??null);}} className="mt-4 flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-teal/40 bg-slate-50 p-5 text-center hover:border-teal">
        <FileAudio className="text-teal" size={36}/><span className="font-bold text-navy">{tr("Klik atau seret file audio/video","Click or drop an audio/video file")}</span>
        <input ref={inputRef} aria-label={tr("Pilih file audio/video","Choose audio/video file")} type="file" accept={Object.keys(inputs).map(x=>"."+x).join(",")+",audio/*,video/*"} disabled={busy} onChange={e=>choose(e.target.files?.[0]??null)} className="block max-w-full text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-navy file:px-4 file:py-2 file:font-bold file:text-white"/>
        <span className="text-xs text-slate-500">64 MB desktop • 32 MB mobile • {tr("maks. 15 menit","max. 15 min")}</span>
      </label>
      {file&&<div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-100 p-3"><span className="min-w-0 break-all text-sm font-medium">{file.name} · {mb(file.size)}{duration!==null?" · "+duration.toFixed(2)+" s":""}</span><button aria-label={tr("Hapus file","Remove file")} type="button" onClick={clear} disabled={busy}><X size={20}/></button></div>}
      <h2 className="mt-7 text-xl font-bold text-navy">2. {tr("Atur hasil","Output settings")}</h2>
      <fieldset disabled={busy} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Format<select className={field} value={format} onChange={e=>{const next=e.target.value as Format;setFormat(next);setBitrate(next==="opus"?128:192);if(next==="opus")setRate(48000);clearResult();}}>{Object.entries(formats).map(([key,value])=><option key={key} value={key}>{value.label}</option>)}</select></label>
        <label className="text-sm font-semibold">{tr("Kualitas / bitrate","Quality / bitrate")}<select className={field} value={f.lossy?bitrate:0} disabled={!f.lossy||busy} onChange={e=>{setBitrate(+e.target.value);clearResult();}}>{f.lossy?f.rates.map(x=><option key={x} value={x}>{x} kbps</option>):<option value={0}>Lossless / PCM</option>}</select></label>
        <label className="text-sm font-semibold">Sample rate<select className={field} value={format==="opus"?48000:rate} disabled={format==="opus"||busy} onChange={e=>{setRate(+e.target.value);clearResult();}}>{[22050,24000,32000,44100,48000].map(x=><option key={x} value={x}>{x/1000} kHz</option>)}</select></label>
        <label className="text-sm font-semibold">{tr("Kanal audio","Audio channels")}<select className={field} value={channels} onChange={e=>{setChannels(+e.target.value as 1|2);clearResult();}}><option value={2}>Stereo</option><option value={1}>Mono</option></select></label>
        <label className="text-sm font-semibold">{tr("Mulai (detik)","Start (seconds)")}<input className={field} type="number" min="0" step="0.01" value={start} onChange={e=>{setStart(e.target.value);clearResult();}}/></label>
        <label className="text-sm font-semibold">{tr("Akhir (detik, opsional)","End (seconds, optional)")}<input className={field} type="number" min="0" step="0.01" value={end} placeholder={tr("Sampai akhir","Until end")} onChange={e=>{setEnd(e.target.value);clearResult();}}/></label>
      </fieldset>
      <p className="mt-3 text-xs leading-5 text-slate-500">{tr("Output WAV/AIFF berukuran besar; batas hasil 96 MB. Format lossless tidak mengembalikan kualitas yang sebelumnya hilang. Hanya track audio pertama diproses.","WAV/AIFF outputs are large; output limit 96 MB. Lossless cannot restore previously lost quality. Only the first audio track is converted.")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" disabled={!file||busy} onClick={convert} className="rounded-xl bg-navy px-6 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{tr("Konversi sekarang","Convert now")}</button>
        {busy&&<button type="button" onClick={cancel} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold">{tr("Batalkan","Cancel")}</button>}
        {!busy&&file&&<button type="button" onClick={clear} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold">Reset</button>}
      </div>
      {(busy||phase)&&<div role="status" className="mt-4 text-sm font-medium text-slate-700"><p>{phase}</p>{(busy||progress===100)&&<progress className="mt-2 h-3 w-full accent-teal" max={100} value={progress} aria-label={tr("Progres perkiraan","Estimated progress")}/>}</div>}
      {error&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {result&&<div className="mt-5 rounded-2xl bg-emerald-50 p-4">
        <h3 className="font-bold text-emerald-900">{tr("Hasil siap diunduh","Result ready to download")}</h3><p className="my-2 break-all text-sm">{result.name} · {mb(result.size)}</p>
        <audio controls preload="metadata" src={result.url} className="w-full" aria-label={tr("Pratinjau audio","Audio preview")}/><p className="mt-1 text-xs text-slate-600">{tr("Pratinjau bergantung pada dukungan codec browser; unduhan tetap tersedia.","Preview depends on browser codec support; download remains available.")}</p>
        <a download={result.name} href={result.url} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white"><Download size={18}/>{tr("Unduh audio","Download audio")}</a>
      </div>}
    </section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600">
      <h2 className="font-bold text-navy">{tr("Format & batasan","Formats & limits")}</h2>
      <p>{tr("Input yang dapat dicoba: MP3, WAV, FLAC, M4A, AAC, OGG/Opus, WMA, AIFF, AMR, MP4, MOV, MKV, WebM, AVI, dan beberapa format lain. Ekstensi saja bukan jaminan codec terbaca; DRM dan video tanpa track audio tidak didukung.","Accepted input candidates: MP3, WAV, FLAC, M4A, AAC, OGG/Opus, WMA, AIFF, AMR, MP4, MOV, MKV, WebM, AVI, and several others. Extension alone does not guarantee codec support; DRM and videos without audio tracks are unsupported.")}</p>
      <p className="mt-2">{tr("Perangkat dengan memori sedikit mungkin gagal. Gunakan file lebih kecil, tutup tab lain, atau coba desktop. File dan hasil tidak disimpan oleh alat dan hilang saat halaman ditutup/reset.","Memory-constrained devices may fail. Use a smaller file, close other tabs, or try desktop. Files/results are not retained by the tool and disappear when the page closes or resets.")}</p>
      <p className="mt-3 text-xs">Engine: FFmpeg.wasm 0.13.0 (MIT wrapper; GPL-2.0-or-later core). <a className="underline" href="https://github.com/ffmpegwasm/ffmpeg.wasm/releases/tag/v0.13.0" target="_blank" rel="noreferrer">Source &amp; notices</a> · <a href={ENGINE_PATH+"/LICENSE-wrapper.txt"} className="underline">MIT</a> · <a href="/audio-engine-license.txt" className="underline">GPL / build sources</a>.</p>
    </section>
  </main>;
}
