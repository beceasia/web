"use client";
import { useEffect, useState } from "react";
import { Download, Info, Smartphone, CheckCircle2, WifiOff } from "lucide-react";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function ScannerInstall({legacy=false}:{legacy?:boolean}) {
  const [prompt, setPrompt] = useState<InstallEvent|null>(null);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  useEffect(() => {
    const media=window.matchMedia("(display-mode: standalone)");
    const check=()=>setInstalled(media.matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
    const before=(event:Event)=>{event.preventDefault();setPrompt(event as InstallEvent);};
    const complete=()=>{setInstalled(true);setPrompt(null);setShowHelp(false);};
    check();
    media.addEventListener?.("change",check);
    window.addEventListener("beforeinstallprompt",before);
    window.addEventListener("appinstalled", complete);
    let mounted=true;
    const config=legacy
      ? {scope:"/scanner",script:"/scanner-sw.js",cache:"bece-scanner-shell-v1"}
      : {scope:"/apps/scanner",script:"/apps/scanner-sw.js",cache:"bece-apps-scanner-shell-v1"};
    if ("serviceWorker" in navigator && location.pathname.replace(/\/$/,"")===config.scope) {
      void navigator.serviceWorker.register(config.script,{scope:config.scope,updateViaCache:"none"})
        .then(()=>navigator.serviceWorker.ready).then(async registration=>{
          const shell=await caches.match(config.scope,{cacheName:config.cache});
          if(mounted && registration.scope===location.origin+config.scope && shell) setOfflineReady(true);
        }).catch(()=>{ /* Online scanner remains fully functional. */ });
    }
    return ()=>{mounted=false;media.removeEventListener?.("change",check);window.removeEventListener("beforeinstallprompt",before);window.removeEventListener("appinstalled",complete);};
  },[legacy]);
  async function install() {
    if (!prompt) { setShowHelp(v=>!v);return; }
    try { await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==="accepted") setInstalled(true); }
    catch {setShowHelp(true);}
    finally {setPrompt(null);}
  }
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-end gap-2">
      {offlineReady&&<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800"><WifiOff size={15}/> Siap offline</span>}
      {installed?<span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800"><CheckCircle2 size={16}/> Terpasang</span>:<button type="button" onClick={()=>void install()} aria-expanded={showHelp} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white focus-visible:ring-2"><Download size={18}/> {prompt?"Pasang aplikasi":"Cara pasang"}</button>}
    </div>
    {showHelp&&!installed&&<div role="region" aria-label="Panduan pemasangan" className="max-w-md rounded-xl border border-teal/20 bg-white p-4 text-xs leading-6 text-slate-700 shadow-sm">
      <h2 className="flex items-center gap-2 font-bold text-navy"><Smartphone size={16}/> Pasang di perangkat Anda</h2>
      <p><strong>iPhone/iPad:</strong> buka halaman ini di Safari, ketuk Bagikan, pilih Tambah ke Layar Utama (Edit Tindakan bila tidak terlihat), aktifkan Buka sebagai App Web bila tersedia, lalu Tambah.</p>
      <p><strong>Android:</strong> buka Chrome, ketuk menu ⋮, pilih Pasang aplikasi atau Tambahkan ke layar utama.</p>
      <p><strong>Windows/Mac:</strong> buka Chrome/Edge, klik ikon instal di bilah alamat atau menu aplikasi bila tersedia.</p>
      <p className="mt-1 flex items-start gap-1.5 text-slate-500"><Info size={16} className="mt-1 shrink-0"/> Menu bergantung browser. Jika dibuka dari Instagram atau WhatsApp, gunakan Safari atau Chrome.</p>
    </div>}
  </div>;
}
