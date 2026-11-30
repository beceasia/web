import Link from "next/link";
import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { articleCategories, formatArticleDate, getArticleCategory, getArticles, type Article } from "@/lib/articles";

export const metadata: Metadata = {
 title:"Berita Perdagangan Asia | Artikel Terbaru",
 description:"Berita terbaru ekspor, impor, perdagangan, logistik, UMKM dan ekonomi Asia. Baca berita utama, artikel terbaru dan arsip BECE Asia.",
 alternates:{canonical:"/artikel"}
};

function ArticleCard({article:a}:{article:Article}) {
 return <Link href={`/artikel/${a.slug}`} className="group flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-teal">
   <span className="text-xs font-bold uppercase tracking-wider text-teal">{getArticleCategory(a.category)?.label}</span>
   <h3 className="mt-3 text-xl font-black leading-snug text-navy group-hover:underline">{a.title}</h3>
   <p className="mt-3 flex-1 text-sm leading-7 text-slate-600">{a.excerpt}</p>
   <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500"><time dateTime={a.publishedAt}>{formatArticleDate(a.publishedAt)}</time><span className="font-bold text-navy">Baca artikel →</span></div>
 </Link>;
}

export default async function ArtikelPage({searchParams}:{searchParams:Promise<{kategori?:string}>}) {
 const {kategori}=await searchParams;
 const selected=articleCategories.find(c=>c.slug===kategori);
 const all=getArticles();
 const entries=selected?all.filter(a=>a.category===selected.slug):all;
 const lead=entries[0];
 const latest=entries.slice(1,5);
 const archive=entries.slice(5);
 const dates=[...new Set(archive.map(a=>a.publishedAt))];
 return <PageShell locale="id" currentPath="/artikel">
  <section className="bg-navy px-4 py-12 text-white sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl">
    <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal">BECE UPDATE · ASIA TRADE</p>
    <h1 className="mt-3 text-4xl font-black leading-tight sm:text-5xl">Berita perdagangan Asia</h1>
    <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-200">Fakta terbaru, dampak bisnis dan langkah praktis ekspor-impor.</p>
    {lead&&<p className="mt-4 text-xs text-slate-300">Edisi terbaru: {formatArticleDate(lead.publishedAt)} · {entries.length} artikel</p>}
  </div></section>
  <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <nav aria-label="Kategori artikel" className="flex flex-wrap gap-2">
       <Link href="/artikel" className={`rounded-full border px-4 py-2 text-sm font-semibold ${!selected?"border-navy bg-navy text-white":"border-slate-200 bg-white text-navy"}`}>Semua</Link>
       {articleCategories.map(c=><Link key={c.slug} href={`/artikel/kategori/${c.slug}`} className={`rounded-full border px-4 py-2 text-sm font-semibold ${selected?.slug===c.slug?"border-navy bg-navy text-white":"border-slate-200 bg-white text-navy hover:border-teal"}`}>{c.label}</Link>)}
    </nav>
    {lead?<><section className="mt-8" aria-label="Berita utama dan terbaru">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl font-black text-navy">{selected?selected.label:"Berita utama"}</h2><a href="#arsip" className="text-sm font-bold text-navy">Lihat arsip ↓</a></div>
      <div className="grid gap-5 lg:grid-cols-2">
       <Link href={`/artikel/${lead.slug}`} className="group flex flex-col justify-between rounded-3xl bg-navy p-7 text-white sm:p-10">
        <div><span className="text-xs font-bold uppercase tracking-wider text-teal">{getArticleCategory(lead.category)?.label}</span><h3 className="mt-5 text-3xl font-black leading-tight group-hover:underline sm:text-4xl">{lead.title}</h3><p className="mt-5 text-base leading-8 text-slate-200">{lead.excerpt}</p></div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4"><time className="text-sm text-slate-300" dateTime={lead.publishedAt}>{formatArticleDate(lead.publishedAt)}</time><span className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-navy">Baca selengkapnya →</span></div>
       </Link>
       <div className="rounded-3xl border border-slate-200 bg-white px-5 py-5 sm:px-7">
        <h3 className="text-lg font-black text-navy">Artikel terbaru</h3>
        <div className="mt-2 divide-y divide-slate-100">{latest.map(a=><Link key={a.slug} href={`/artikel/${a.slug}`} className="group block py-4"><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs"><span className="font-bold text-teal">{getArticleCategory(a.category)?.label}</span><time className="text-slate-500" dateTime={a.publishedAt}>{formatArticleDate(a.publishedAt)}</time></div><h4 className="mt-2 text-lg font-bold leading-snug text-navy group-hover:underline">{a.title}</h4></Link>)}</div>
       </div>
      </div>
    </section><section id="arsip" className="mt-12 scroll-mt-24">
      <div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-black text-navy">Arsip artikel</h2><span className="text-sm text-slate-500">{entries.length} artikel keseluruhan</span></div>
      {archive.length===0?<p className="mt-4 text-sm text-slate-600">Semua artikel sudah ditampilkan di atas.</p>:dates.map(date=><div key={date} className="mt-8"><h3 className="border-b border-slate-200 pb-3 text-base font-bold text-navy">{formatArticleDate(date)}</h3><div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{archive.filter(a=>a.publishedAt===date).map(a=><ArticleCard key={a.slug} article={a}/>)}</div></div>)}
    </section></>:<p className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600">Belum ada artikel dalam kategori ini.</p>}
    <p className="mt-10 text-sm leading-7 text-slate-500">BECE adalah portal independen. Periksa sumber resmi sebelum mengambil keputusan bisnis atau kepabeanan.</p>
  </div>
 </PageShell>;
}
