"use client";
import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { Camera, ImagePlus, ShieldCheck, ScanLine, RotateCcw, RotateCw, ArrowUp, ArrowDown, Trash2, Download, FileImage, FileText, Check, Crop, RefreshCw, Share2, ArrowLeft, ChevronDown } from "lucide-react";
import { ScannerInstall } from "@/components/scanner-install";
import type { Locale } from "@/data/apps";
import { MAX_PAGES, MAX_FILE, MAX_BATCH, fullQuad, moveCorner, importRaster, detectPaper, canvas, ctx, loadImage, scanRaster, makePdf, safeFilename, type Quad, type ScanFilter, type PageSize, type PdfImage } from "@/lib/document-scanner";

type Page={id:string;name:string;url:string;blob:Blob;width:number;height:number;corners:Quad;detected:boolean;rotation:number;filter:ScanFilter};
type Result={url:string;name:string;bytes:number;blob:Blob};
const field="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm";
const btn="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-navy hover:bg-slate-50 disabled:opacity-40";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white disabled:opacity-40";
const cornerNames=["Kiri atas","Kanan atas","Kanan bawah","Kiri bawah"];
const cornerEn=["Top left","Top right","Bottom right","Bottom left"];

export function DocumentScannerClient({locale,standaloneApp=false,legacyRoute=false}:{locale:Locale;standaloneApp?:boolean;legacyRoute?:boolean}){
  const id=locale==="id",t=(a:string,b:string)=>id?a:b;
  const [pages,setPages]=useState<Page[]>([]);
  const [selected,setSelected]=useState<string|null>(null);
  const [mode,setMode]=useState<"crop"|"scan">("crop");
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[exportError,setExportError]=useState("");
  const [statusArea,setStatusArea]=useState<"import"|"edit"|"export">("import");
  const [preview,setPreview]=useState<string|null>(null),[previewBusy,setPreviewBusy]=useState(false);
  const [result,setResult]=useState<Result|null>(null),[shareSupported,setShareSupported]=useState(false);
  const [size,setSize]=useState<PageSize>("a4"),[quality,setQuality]=useState(.85),[name,setName]=useState("dokumen-scan");
  const pageRef=useRef<Page[]>([]),urls=useRef(new Set<string>()),resultRef=useRef<string|null>(null),alive=useRef(true),running=useRef(false),cancelRun=useRef(false);
  const photoRef=useRef<HTMLInputElement>(null),filesRef=useRef<HTMLInputElement>(null),surface=useRef<HTMLDivElement>(null);
  const editRef=useRef<HTMLElement>(null),saveRef=useRef<HTMLElement>(null),dragOffset=useRef({x:0,y:0});
  const cancelledRun=()=>cancelRun.current||!alive.current;
  const selectedPage=pages.find(p=>p.id===selected)??pages[0];
  const filterChoices:Array<[ScanFilter,string,string]>=[["original","Asli","Original"],["clean","Warna bersih","Clean color"],["gray","Abu-abu","Grayscale"],["bw","Hitam putih","Black & white"]];
  const clearResult=()=>{setExportError("");if(statusArea==="export")setMessage("");if(resultRef.current)URL.revokeObjectURL(resultRef.current);resultRef.current=null;setResult(null);};
  const save=(p:Page[])=>{pageRef.current=p;setPages(p);clearResult();};
  const edit=(key:string,change:Partial<Page>)=>{if(running.current)return;save(pageRef.current.map(p=>p.id===key?{...p,...change}:p));};
  const release=(url:string)=>{URL.revokeObjectURL(url);urls.current.delete(url);};
  useEffect(()=>{alive.current=true;const ownedUrls=urls.current;return()=>{alive.current=false;ownedUrls.forEach(URL.revokeObjectURL);ownedUrls.clear();if(resultRef.current)URL.revokeObjectURL(resultRef.current);};},[]);
  useEffect(()=>{
    if(!selectedPage||mode!=="scan"||busy){return;}
    let cancelled=false,own:string|null=null;
    // Asynchronous preview is generated only when requested, never during pointer drag.
    const run=async()=>{
      setPreviewBusy(true);setPreview(null);
      try{
        const {blob:b}=await scanRaster(selectedPage.blob,selectedPage.url,selectedPage.corners,selectedPage.rotation,selectedPage.filter,"image/jpeg",.85,1000,()=>cancelled);
        if(!cancelled){own=URL.createObjectURL(b);setPreview(own);}
      }catch{if(!cancelled){setStatusArea("edit");setMessage("");setError(id?"Pratinjau gagal. Periksa sudut gambar.":"Preview failed. Check document corners.");}}
      finally{if(!cancelled)setPreviewBusy(false);}
    };
    void run();return()=>{cancelled=true;if(own)URL.revokeObjectURL(own);};
  },[selectedPage,mode,id,busy]);
  useEffect(()=>{
    if(!result||typeof navigator.canShare!=="function"){setShareSupported(false);return;}
    try{setShareSupported(navigator.canShare({files:[new File([result.blob],result.name,{type:result.blob.type})]}));}catch{setShareSupported(false);}
  },[result]);

  async function add(input:FileList|File[]){
    if(running.current)return;
    const files=Array.from(input);setStatusArea("import");if(photoRef.current)photoRef.current.value="";if(filesRef.current)filesRef.current.value="";setError("");setMessage("");
    if(!files.length)return;
    if(files.length+pageRef.current.length>MAX_PAGES){setError(t("Maksimal 12 halaman per dokumen. Kurangi pilihan file.","Maximum 12 pages per document. Select fewer files."));return;}
    if(files.some(f=>f.size>MAX_FILE)||files.reduce((a,f)=>a+f.size,0)>MAX_BATCH){setError(t("Batas 12 MB per gambar / 60 MB per batch.","Limit 12 MB per image / 60 MB per batch."));return;}
    cancelRun.current=false;running.current=true;setBusy(true);clearResult();
    const added:Page[]=[],failed:string[]=[];
    try{
      for(let i=0;i<files.length;i++){
        const f=files[i];if(cancelledRun())break;
        setMessage(t("Membaca gambar ","Reading image ")+(i+1)+"/"+files.length);
        // Let browser paint progress before local decode.
        await new Promise(r=>setTimeout(r,0));
        try{const v=await importRaster(f,cancelledRun);if(cancelledRun())break;const url=URL.createObjectURL(v.blob);urls.current.add(url);added.push({id:crypto.randomUUID(),name:safeFilename(f.name),url,blob:v.blob,width:v.width,height:v.height,corners:v.corners,detected:v.detected,rotation:0,filter:"clean"});}
        catch(e){if(cancelledRun())break;failed.push(safeFilename(f.name)+": "+(e instanceof Error?e.message:t("Gagal dibaca","Could not read")));}
      }
      if(!alive.current)return;
      if(added.length){save([...pageRef.current,...added]);setSelected(added[0].id);setMode("crop");setMessage(t("Gambar ditambahkan: ","Images added: ")+added.length+t(". Periksa empat sudut sebelum ekspor.",". Check the four corners before export."));}
      else setMessage("");
      if(cancelRun.current)setMessage(t("Impor dibatalkan. Halaman yang sudah ditambahkan tetap tersedia.","Import cancelled. Pages already added are retained."));
      if(failed.length)setError(failed.join("\n"));
    }finally{cancelRun.current=false;running.current=false;if(alive.current)setBusy(false);if(photoRef.current)photoRef.current.value="";if(filesRef.current)filesRef.current.value="";}
  }
  function remove(key:string){
    if(running.current)return;
    const p=pageRef.current.find(x=>x.id===key);if(!p)return;
    if(!window.confirm(t("Hapus halaman ini dari dokumen? File asli tidak berubah.","Remove this page? Original file remains unchanged.")))return;
    const index=pageRef.current.findIndex(x=>x.id===key);const rest=pageRef.current.filter(x=>x.id!==key);
    release(p.url);save(rest);setSelected(rest[Math.min(index,rest.length-1)]?.id??null);setMode("crop");
  }
  function reorder(key:string,direction:number){
    const p=[...pageRef.current],i=p.findIndex(x=>x.id===key),j=i+direction;if(running.current||j<0||j>=p.length)return;
    [p[i],p[j]]=[p[j],p[i]];save(p);
  }
  function reset(){
    if(running.current||!window.confirm(t("Hapus semua halaman dan hasil?","Clear all pages and downloads?")))return;
    pageRef.current.forEach(p=>release(p.url));save([]);setSelected(null);setMode("crop");setMessage("");setError("");
  }
  async function auto(){
    if(!selectedPage||running.current)return;cancelRun.current=false;running.current=true;setBusy(true);setStatusArea("edit");setError("");setMessage("");
    try{const im=await loadImage(selectedPage.url);const c=canvas(im.naturalWidth,im.naturalHeight);ctx(c).drawImage(im,0,0);const q=detectPaper(c);c.width=1;c.height=1;
      if(!alive.current)return;
      if(q){save(pageRef.current.map(p=>p.id===selectedPage.id?{...p,corners:q,detected:true}:p));setMessage(t("Saran sudut ditemukan. Periksa dan sesuaikan.","Corner suggestion found. Review and adjust."));}
      else setMessage(t("Sudut belum dapat dikenali dengan yakin. Geser manual.","No confident corner suggestion. Adjust manually."));
      setMode("crop");
    }catch{setError(t("Deteksi gagal; gunakan sudut manual.","Detection failed; adjust manually."));}
    finally{running.current=false;if(alive.current)setBusy(false);}
  }
  const adjust=(index:number,x:number,y:number)=>{
    const p=pageRef.current.find(p=>p.id===selectedPage?.id);if(!p)return;const q=moveCorner(p.corners,index,{x,y});if(q!==p.corners)edit(p.id,{corners:q,detected:false});
  };
  function pointer(e:PointerEvent<HTMLButtonElement>,index:number,initial=false){
    if(!surface.current||!selectedPage)return;
    const rect=surface.current.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
    if(initial){dragOffset.current={x:x-selectedPage.corners[index].x,y:y-selectedPage.corners[index].y};return;}
    adjust(index,x-dragOffset.current.x,y-dragOffset.current.y);
  }
  function key(e:KeyboardEvent<HTMLButtonElement>,index:number){
    if(!selectedPage||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
    e.preventDefault();const p=selectedPage.corners[index],step=e.shiftKey?.03:.008;
    adjust(index,p.x+(e.key==="ArrowLeft"?-step:e.key==="ArrowRight"?step:0),p.y+(e.key==="ArrowUp"?-step:e.key==="ArrowDown"?step:0));
  }
  async function exportResult(kind:"pdf"|"jpg"|"png"){
    if(running.current||!selectedPage)return;cancelRun.current=false;running.current=true;setBusy(true);setStatusArea("export");setError("");setMessage("");clearResult();
    try{
      let blob:Blob;const filename=safeFilename(name);
      if(kind==="pdf"){
        const images:PdfImage[]=[];
        for(let i=0;i<pageRef.current.length;i++){
          const p=pageRef.current[i];setMessage(t("Menyiapkan halaman ","Preparing page ")+(i+1)+"/"+pageRef.current.length);
          await new Promise(r=>setTimeout(r,0));if(cancelledRun())throw Error("Scan cancelled");
          const r=await scanRaster(p.blob,p.url,p.corners,p.rotation,p.filter,"image/jpeg",quality,undefined,cancelledRun);
          images.push({jpeg:new Uint8Array(await r.blob.arrayBuffer()),width:r.width,height:r.height});
        }
        if(cancelledRun())throw Error("Scan cancelled");
        blob=makePdf(images,size);
      }else{
        setMessage(t("Menyiapkan gambar…","Preparing image…"));
        const r=await scanRaster(selectedPage.blob,selectedPage.url,selectedPage.corners,selectedPage.rotation,selectedPage.filter,kind==="jpg"?"image/jpeg":"image/png",quality,undefined,cancelledRun);
        blob=r.blob;
      }
      if(cancelledRun())throw Error("Scan cancelled");const url=URL.createObjectURL(blob);resultRef.current=url;setResult({url,name:filename+(kind==="pdf"?"":"-"+(pages.findIndex(p=>p.id===selectedPage.id)+1))+"."+kind,bytes:blob.size,blob});setMessage(t("Hasil siap. Klik unduh di bawah.","Result ready. Click download below."));
    }catch(e){if(alive.current){if(cancelRun.current){setMessage(t("Ekspor dibatalkan. Halaman kerja tetap tersedia.","Export cancelled. Working pages are retained."));}else{setExportError(e instanceof Error?e.message:t("Ekspor gagal","Export failed"));setMessage("");}}}
    finally{cancelRun.current=false;running.current=false;if(alive.current)setBusy(false);}
  }

  async function shareResult(){
    if(!result||!shareSupported)return;
    try{await navigator.share({files:[new File([result.blob],result.name,{type:result.blob.type})],title:result.name});}
    catch(e){if(!(e instanceof DOMException&&e.name==="AbortError"))setExportError(t("Bagikan tidak tersedia. Gunakan Unduh hasil.","Sharing unavailable. Use Download result."));}
  }
  const privacyCard=<div className="mt-4 flex gap-3 rounded-2xl border border-teal/20 bg-teal/5 p-3 text-sm leading-6 text-slate-700"><ShieldCheck className="shrink-0 text-[#00786e]" size={23}/><p><strong>{t("Proses lokal di perangkat.","Processing stays on your device.")}</strong> {t("Foto tidak diunggah. Halaman kerja hilang jika ditutup atau dimuat ulang. Simpan hasil sebelum keluar.","Photos are not uploaded. Working pages are lost if the app is closed or reloaded. Save your result first.")}</p></div>;
  return <main className={"mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 "+(standaloneApp?"pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]":"py-8")}>
    {standaloneApp&&<header className="mb-4 flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center gap-3">
        <img src="/scanner-assets/icon-192.png" width="44" height="44" alt="" className="rounded-xl"/>
        <div><p className="flex flex-wrap items-center gap-2 font-black text-navy">BECE Scanner <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800">BETA</span></p><a href="/apps" onClick={e=>{if(pages.length&&!window.confirm(t("Halaman kerja belum tersimpan. Keluar dari pemindai?","Working pages will be lost. Leave scanner?")))e.preventDefault();}} className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-slate-600"><ArrowLeft size={14}/> BECE Asia Tools</a></div>
      </div>
      <ScannerInstall legacy={legacyRoute}/>
    </header>}
    {legacyRoute&&<p className="mb-4 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-6 text-slate-600">Alamat utama baru: <a href="/apps/scanner" onClick={e=>{if(pages.length&&!window.confirm("Halaman kerja belum tersimpan. Buka alamat baru?"))e.preventDefault();}} className="font-bold text-[#00786e] underline underline-offset-2">bece.asia/apps/scanner</a>. Aplikasi dan pintasan lama tetap dapat digunakan.</p>}
    {!standaloneApp&&<div className="mb-4 flex justify-end"><a href="/apps/scanner" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-teal/30 bg-white px-4 text-sm font-bold text-navy"><Download size={18}/>{t("Pasang BECE Scanner","Install BECE Scanner")}</a></div>}
    {!standaloneApp&&<div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#00786e]"><ScanLine size={20}/> BECE ASIA • {t("TATA NASKAH","DOCUMENT TOOLS")} <span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">BETA</span></div>}
    <h1 className="mt-2 text-3xl font-black tracking-tight text-navy sm:text-4xl">{t("Pemindai Dokumen","Document Scanner")}</h1>
    <p className="mt-3 max-w-3xl text-slate-600">{t("Foto dokumen → luruskan → PDF. Gratis, tanpa akun dan watermark.","Turn document photos into straight, clean pages and multi-page PDFs. Free, no account, watermark or file upload.")}</p>
    {!standaloneApp&&privacyCard}
    <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold text-navy">1. {t("Tambahkan halaman","Add pages")}</h2><span className="text-sm font-semibold text-slate-500">{pages.length}/{MAX_PAGES} {t("halaman","pages")}</span></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button type="button" disabled={busy||pages.length>=MAX_PAGES} onClick={()=>photoRef.current?.click()} className={primary+" min-h-14 text-base"}><Camera size={21}/> {t("Ambil foto","Take photo")}</button>
        <button type="button" disabled={busy||pages.length>=MAX_PAGES} onClick={()=>filesRef.current?.click()} className={btn+" min-h-14 border-teal text-[#00786e]"}><ImagePlus size={21}/> {t("Pilih dari galeri","Choose images (multi)")}</button>
        <input ref={photoRef} type="file" accept="image/*" capture="environment" className="sr-only" aria-label={t("Input kamera","Camera input")} disabled={busy} onChange={e=>{if(e.target.files)void add(e.target.files);}}/>
        <input ref={filesRef} type="file" accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label={t("Input gambar","Image input")} disabled={busy} onChange={e=>{if(e.target.files)void add(e.target.files);}}/>
      </div>
      {standaloneApp&&privacyCard}
      <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(e.dataTransfer.files);}} className="mt-3 rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs leading-6 text-slate-500">{t("JPG, PNG, WebP • seret file ke sini • 12 MB/gambar, 24 MP • HEIC belum didukung.","JPG, PNG & WebP • drop images here • max 12 MB/image, 24 MP. Camera follows device picker.")}</div>
      {!pages.length&&<p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{t("Mulai dengan satu foto. Tambahkan halaman lain untuk membuat PDF. Jika kamera tidak tersedia, pilih gambar dari galeri.","Start with one photo; add more pages for a PDF. If camera is unavailable, choose images from your gallery.")}</p>}
      {pages.length>0&&<div className="mt-3 flex flex-wrap gap-2"><button type="button" className={btn} onClick={()=>editRef.current?.scrollIntoView({block:"start"})}>{t("Atur halaman","Edit pages")} <ChevronDown size={15}/></button><button type="button" className={btn} onClick={()=>saveRef.current?.scrollIntoView({block:"start"})}>{t("Simpan dokumen","Save document")} <ChevronDown size={15}/></button></div>}
      {busy&&statusArea==="import"&&<button type="button" className={btn+" mt-3"} onClick={()=>{cancelRun.current=true;}}>{t("Batalkan impor","Cancel import")}</button>}
      {statusArea==="import"&&message&&<p role="status" className="mt-4 text-sm font-medium text-[#00786e]">{message}</p>}
      {statusArea==="import"&&error&&<p role="alert" className="mt-3 whitespace-pre-line break-words rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </section>
    {selectedPage&&<>
      <section ref={editRef} className="mt-6 scroll-mt-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-xl font-bold text-navy">2. {t("Atur halaman","Edit page")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("Pilih halaman; geser empat sudut agar tepat pada tepi kertas.","Choose a page; drag the four handles to the paper edges.")}</p>
        {statusArea==="edit"&&message&&<p role="status" className="mt-3 text-sm font-medium text-[#00786e]">{message}</p>}
        {statusArea==="edit"&&error&&<p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {pages.map((p,i)=><div key={p.id} className={"shrink-0 rounded-xl border p-1 "+(p.id===selectedPage.id?"border-[#00786e] bg-teal/5":"border-slate-200")}>
            <button type="button" disabled={busy} aria-pressed={p.id===selectedPage.id} aria-label={t("Pilih halaman ","Select page ")+(i+1)} onClick={()=>{if(selectedPage.id!==p.id)clearResult();setSelected(p.id);setMode("crop");}} className="block min-h-11 w-20 rounded-lg"><img src={p.url} alt="" className="h-20 w-20 rounded-lg object-contain bg-slate-100"/><span className="block py-1 text-xs font-bold text-navy">{i+1}. {p.id===selectedPage.id?<Check size={13} className="inline"/>:null}</span></button>
          </div>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className={btn} disabled={busy||pages[0]?.id===selectedPage.id} onClick={()=>reorder(selectedPage.id,-1)}><ArrowUp size={16}/>{t("Naik","Move up")}</button>
          <button type="button" className={btn} disabled={busy||pages.at(-1)?.id===selectedPage.id} onClick={()=>reorder(selectedPage.id,1)}><ArrowDown size={16}/>{t("Turun","Move down")}</button>
          <button type="button" className={btn+" text-red-700"} disabled={busy} onClick={()=>remove(selectedPage.id)}><Trash2 size={16}/>{t("Hapus","Delete")}</button>
          <button type="button" className={btn} disabled={busy} onClick={reset}><RefreshCw size={16}/>{t("Reset semua","Clear all")}</button>
        </div>
        <p className="mt-3 break-all text-xs text-slate-500">{t("Halaman ","Page ")}{pages.findIndex(p=>p.id===selectedPage.id)+1}: {selectedPage.name}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" aria-pressed={mode==="crop"} onClick={()=>setMode("crop")} disabled={busy} className={mode==="crop"?primary:btn}><Crop size={17}/>{t("Foto & sudut","Photo & corners")}</button>
          <button type="button" aria-pressed={mode==="scan"} onClick={()=>setMode("scan")} disabled={busy} className={mode==="scan"?primary:btn}><ScanLine size={17}/>{t("Hasil scan","Scan result")}</button>
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 rounded-2xl bg-slate-100 p-6">
            {mode==="crop"?<div ref={surface} className="relative mx-auto max-h-[580px]" style={{aspectRatio:selectedPage.width+"/"+selectedPage.height,width:"min(100%, "+Math.round(580*selectedPage.width/selectedPage.height)+"px)"}}>
              <img src={selectedPage.url} alt={t("Foto dokumen","Document photo")} className="block h-full w-full select-none object-fill" draggable={false}/>
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                <polygon points={selectedPage.corners.map(p=>p.x*1000+","+p.y*1000).join(" ")} fill="#00a99d" fillOpacity=".09" stroke="#00786e" strokeWidth="5" vectorEffect="non-scaling-stroke"/>
              </svg>
              {selectedPage.corners.map((p,i)=><button type="button" key={i} disabled={busy} aria-label={(id?cornerNames:cornerEn)[i]} className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full border-2 border-white bg-[#00786e] text-sm font-black text-white shadow-md focus-visible:ring-4 focus-visible:ring-navy" style={{left:p.x*100+"%",top:p.y*100+"%"}} onPointerDown={e=>{e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);pointer(e,i,true);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pointer(e,i);}} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onKeyDown={e=>key(e,i)}>{i+1}</button>)}
            </div>:<div className="flex min-h-56 items-center justify-center">{previewBusy?<p role="status" className="text-sm text-slate-600">{t("Membuat pratinjau…","Preparing preview…")}</p>:preview?<img src={preview} alt={t("Hasil pemindaian","Scan preview")} className="max-h-[580px] max-w-full rounded-md bg-white object-contain shadow"/>:<p className="text-sm text-slate-500">{t("Belum ada pratinjau","No preview")}</p>}</div>}
          </div>
          <div className="min-w-0 space-y-4">
            <div>
              <h3 className="font-bold text-navy">{t("Sudut & orientasi","Corners & orientation")}</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">{selectedPage.detected?t("Saran otomatis: periksa kembali semua sudut.","Automatic suggestion: review all corners."):t("Sudut manual. Deteksi hanya membantu untuk kertas terang.","Manual corners. Detection assists with bright paper.")}</p>
              <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={()=>void auto()} disabled={busy} className={btn}>{t("Deteksi","Detect")}</button><button type="button" onClick={()=>{edit(selectedPage.id,{corners:fullQuad(),detected:false});setMode("crop");}} disabled={busy} className={btn}>{t("Sudut penuh","Full image")}</button></div>
              <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" aria-label={t("Putar kiri","Rotate left")} disabled={busy} onClick={()=>{edit(selectedPage.id,{rotation:(selectedPage.rotation+270)%360});setMode("scan");}} className={btn}><RotateCcw size={18}/> 90°</button><button type="button" aria-label={t("Putar kanan","Rotate right")} disabled={busy} onClick={()=>{edit(selectedPage.id,{rotation:(selectedPage.rotation+90)%360});setMode("scan");}} className={btn}><RotateCw size={18}/> 90°</button></div>
              <details className="mt-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"><summary className="cursor-pointer font-semibold">{t("Atur koordinat sudut","Corner coordinates")}</summary><div className="mt-2 space-y-2">{selectedPage.corners.map((p,i)=><div key={i} className="grid grid-cols-2 gap-2"><label>{(id?cornerNames:cornerEn)[i]} X<input className={field+" !py-2"} type="number" min="0" max="100" step="1" value={Math.round(p.x*100)} disabled={busy} onChange={e=>adjust(i,Number(e.target.value)/100,p.y)}/></label><label>Y<input aria-label={(id?cornerNames:cornerEn)[i]+" Y"} className={field+" !py-2"} type="number" min="0" max="100" step="1" value={Math.round(p.y*100)} disabled={busy} onChange={e=>adjust(i,p.x,Number(e.target.value)/100)}/></label></div>)}</div></details>
            </div>
            <div><h3 className="font-bold text-navy">{t("Filter tampilan","Appearance filter")}</h3><div className="mt-2 grid grid-cols-2 gap-2">{filterChoices.map(([value,a,b])=><button type="button" key={value} aria-pressed={selectedPage.filter===value} disabled={busy} onClick={()=>{edit(selectedPage.id,{filter:value});setMode("scan");}} className={selectedPage.filter===value?primary:btn}>{t(a,b)}</button>)}</div></div>
          </div>
        </div>
      </section>
      <section ref={saveRef} className="mt-6 scroll-mt-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-xl font-bold text-navy">3. {t("Simpan dokumen","Save document")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("PDF mencakup semua halaman; JPG/PNG hanya halaman terpilih. Jika diedit, buat hasil baru.","PDF includes all pages; JPG/PNG saves the selected page only. After editing, create a fresh result.")}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-semibold">{t("Nama file","Filename")}<input className={field} value={name} disabled={busy} onChange={e=>{setName(e.target.value);clearResult();}} maxLength={70}/></label>
          <label className="text-sm font-semibold">{t("Ukuran kertas PDF","PDF paper size")}<select className={field} value={size} disabled={busy} onChange={e=>{setSize(e.target.value as PageSize);clearResult();}}><option value="a4">A4</option><option value="original">{t("Proporsi asli","Original aspect")}</option></select></label>
          <label className="text-sm font-semibold">{t("Kualitas JPEG/PDF","JPEG/PDF quality")}<select className={field} value={quality} disabled={busy} onChange={e=>{setQuality(+e.target.value);clearResult();}}><option value={.72}>{t("Hemat ukuran","Compact")}</option><option value={.85}>{t("Seimbang","Balanced")}</option><option value={.94}>{t("Tinggi","High")}</option></select></label>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <button type="button" disabled={busy} className={primary} onClick={()=>void exportResult("pdf")}><FileText size={20}/>{t("Buat PDF ","Create PDF ")}({pages.length})</button>
          <button type="button" disabled={busy} className={btn} onClick={()=>void exportResult("jpg")}><FileImage size={18}/> JPG {t("terpilih","selected")}</button>
          <button type="button" disabled={busy} className={btn} onClick={()=>void exportResult("png")}><FileImage size={18}/> PNG {t("terpilih","selected")}</button>
        </div>
        {exportError&&<p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{exportError}</p>}
        {busy&&statusArea==="export"&&<button type="button" className={btn+" mt-3"} onClick={()=>{cancelRun.current=true;}}>{t("Batalkan ekspor","Cancel export")}</button>}
        {statusArea==="export"&&message&&<p role="status" className="mt-3 text-sm font-medium text-[#00786e]">{message}</p>}
        {result&&<div className="mt-4 rounded-xl bg-emerald-50 p-4"><p className="break-all text-sm font-semibold text-emerald-900">{result.name} · {(result.bytes/1024).toFixed(0)} KB</p><a href={result.url} download={result.name} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white"><Download size={18}/>{t("Unduh hasil","Download result")}</a>{shareSupported&&<button type="button" onClick={()=>void shareResult()} className={btn+" mt-3 ml-2"}><Share2 size={18}/>{t("Bagikan / simpan","Share / save")}</button>}<p className="mt-2 text-xs text-slate-600">{t("Di iPhone, jika file terbuka dalam pratinjau, gunakan Bagikan → Simpan ke File.","On iPhone, if the file opens in preview, use Share → Save to Files.")}</p></div>}
      </section>
    </>}
    <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600">
      <summary className="cursor-pointer font-bold text-navy">{t("Catatan & batasan","Notes & limits")}</summary>
      <p>{t("Deteksi sudut adalah perkiraan berdasarkan kontras kertas, bukan AI; cek manual setiap halaman. Scan hasil diperkecil hingga sisi panjang 1.800 piksel. PDF berisi gambar (belum OCR / teks yang dapat dicari). Tidak mendukung PDF masuk, HEIC langsung, atau dokumen tersimpan permanen.","Corner detection is a contrast-based estimate, not AI; check each page manually. Scans are resized to a maximum 1,800 px long side. PDF contains images (no OCR/searchable text yet). No PDF input, HEIC directly, or permanent document storage.")}</p>
      <p className="mt-2">{t("Inspirasi fitur: OpenScan (Android, Apache-2.0). Implementasi web independen BECE Asia; tidak menggunakan merek atau kode OpenScan.","Feature inspiration: OpenScan (Android, Apache-2.0). Independent BECE Asia web implementation; no OpenScan branding or code used.")}</p>
    </details>
  </main>;
}
