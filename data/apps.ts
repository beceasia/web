export type Locale = "en" | "id" | "zh";
export type Localized<T> = Record<"en" | "id", T> & Partial<Record<"zh", T>>;
export type AppStatus = "active" | "beta" | "maintenance" | "experimental" | "archived";

export type AppItem = {
  slug: string;
  name: Localized<string>;
  tagline: Localized<string>;
  description: Localized<string>;
  category: string;
  status: AppStatus;
  region: string;
  scope: string;
  url: string;
  embedUrl?: string;
  featured: boolean;
  tags: string[];
  utilities: Localized<string[]>;
  lastUpdated: string;
  officialStatus: "community-built";
};

export const apps: AppItem[] = [
  {
    slug: "bece-drop",
    name: { en: "BECE Drop", id: "BECE Drop", zh: "BECE Drop" },
    tagline: { en: "Send files directly between devices on the same network.", id: "Kirim file langsung antar perangkat di jaringan yang sama.", zh: "在同一网络中直接传输文件。" },
    description: { en: "Private QR pairing and encrypted browser-to-browser file transfer. No file server or account.", id: "Pasangan QR pribadi dan transfer file terenkripsi antar browser. Tanpa server file atau akun.", zh: "私密二维码配对及浏览器间加密文件传输，无需账号或文件服务器。" },
    category: "Productivity", status: "beta", region: "Global", scope: "Local File Transfer",
    url: "/apps/bece-drop", featured: false,
    tags: ["file","transfer","drop","QR","WebRTC","iPhone","Windows","AirDrop","kirim file"],
    utilities: { en: ["Private QR pairing","Direct transfer","No server storage"], id: ["Pasangan QR pribadi","Transfer langsung","Tanpa penyimpanan server"], zh: ["私密二维码配对","直接传输","无服务器存储"] },
    lastUpdated: "2026-12-28", officialStatus: "community-built"
  },
  {
    slug: "document-scanner",
    name: { en: "Document Scanner", id: "Pemindai Dokumen", zh: "文档扫描器" },
    tagline: { en: "Straighten document photos and create multi-page PDFs locally.", id: "Luruskan foto dokumen dan buat PDF multi-halaman secara lokal.", zh: "本地矫正文档照片并生成多页 PDF。" },
    description: { en: "Local image import, perspective crop, rotate, filter and export to PDF or JPEG/PNG. No file uploads.", id: "Impor atau ambil foto, crop perspektif, rotasi, filter dan ekspor PDF/JPG/PNG tanpa unggah.", zh: "本地导入图片、透视裁剪、旋转、滤镜和导出，无需上传。" },
    category: "Document Workflow",
    status: "beta",
    region: "Global",
    scope: "Document Utility",
    url: "/apps/document-scanner",
    featured: false,
    tags: ["scanner","document","photo","PDF","scan","pindai","crop","JPEG","PNG"],
    utilities: { en: ["Perspective correction","Multi-page PDF","Local image filters"], id: ["Crop perspektif","PDF multi-halaman","Filter gambar lokal"], zh: ["透视矫正","多页 PDF","本地滤镜"] },
    lastUpdated: "2026-12-28",
    officialStatus: "community-built"
  },

  {
    slug: "audio-converter",
    name: { en: "Audio Converter", id: "Audio Converter", zh: "音频转换器" },
    tagline: { en: "Convert audio and extract it from local videos.", id: "Konversi audio dan ambil suara dari video lokal.", zh: "转换音频与提取本地视频音轨。" },
    description: { en: "Browser-local audio conversion, trimming, quality and channel settings. No file upload.", id: "Konversi audio di browser, potong durasi, atur kualitas dan kanal. Tanpa unggah file.", zh: "浏览器本地转换、裁剪、质量及声道设置，无需上传文件。" },
    category: "Productivity",
    status: "beta",
    region: "Global",
    scope: "Local Media Utility",
    url: "/apps/audio-converter",
    featured: false,
    tags: ["audio", "video", "converter", "mp3", "wav", "flac", "m4a", "extract audio", "konversi", "potong audio"],
    utilities: { en: ["Convert audio", "Extract audio", "Trim"], id: ["Konversi audio", "Ambil audio video", "Potong durasi"], zh: ["音频转换", "提取音频", "裁剪"] },
    lastUpdated: "2026-12-28",
    officialStatus: "community-built"
  },

  {
    slug: "procurement-workflow",
    name: { en: "Procurement Workflow", id: "Aplikasi Pengadaan" },
    tagline: { en: "Document numbering, procurement filing, and automated document generation.", id: "Penomoran, arsip dokumen, dan generate dokumen pengadaan otomatis." },
    description: { en: "A lightweight workflow tool for procurement administration, document control, filing, and template-based document generation.", id: "Aplikasi ringan untuk administrasi pengadaan, kontrol dokumen, pengarsipan, dan pembuatan dokumen berbasis template." },
    category: "Procurement",
    status: "beta",
    region: "Indonesia",
    scope: "General Workflow",
    url: "/apps/procurement-workflow",
    featured: true,
    tags: ["procurement", "documents", "numbering", "workflow"],
    utilities: { en: ["Auto numbering", "Document generation", "Drive filing", "Sheet backend"], id: ["Penomoran otomatis", "Generate dokumen", "Arsip Drive", "Backend Sheet"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "travel-duty-planner",
    name: { en: "Travel Duty Planner", id: "Perjadin" },
    tagline: { en: "Plan trips, monitor budget use, and keep team availability visible.", id: "Rencanakan perjalanan, pantau anggaran, dan jaga ketersediaan tim." },
    description: { en: "A planning workspace for travel scenarios, budget visibility, team coverage, and activity recap.", id: "Workspace perencanaan perjalanan, visibilitas anggaran, ketersediaan tim, dan rekap kegiatan." },
    category: "Administration",
    status: "beta",
    region: "Indonesia",
    scope: "Team Productivity",
    url: "/apps/travel-duty-planner",
    featured: true,
    tags: ["travel", "budget", "planning"],
    utilities: { en: ["Budget check", "Scenario planning", "Team availability"], id: ["Cek anggaran", "Skenario kegiatan", "Pantauan tim"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "export-clinic-workbench",
    name: { en: "Export Clinic Workbench", id: "Workbench Klinik Ekspor" },
    tagline: { en: "A workbench for MSME export assistance and stakeholder coordination.", id: "Workbench untuk asistensi ekspor UMKM dan koordinasi lintas pihak." },
    description: { en: "Collect MSME profiles, track assistance, map readiness, and coordinate export support activities in one lightweight workspace.", id: "Kelola profil UMKM, pantau asistensi, petakan kesiapan, dan koordinasikan dukungan ekspor dalam satu workspace ringan." },
    category: "Export Assistance",
    status: "experimental",
    region: "Indonesia",
    scope: "Trade Facilitation",
    url: "/apps/export-clinic-workbench",
    featured: true,
    tags: ["MSME", "export", "trade", "coordination"],
    utilities: { en: ["Readiness scoring", "Assistance records", "Export pipeline"], id: ["Skor kesiapan", "Riwayat asistensi", "Pipeline ekspor"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "learning-monitoring",
    name: { en: "Learning Monitoring", id: "Monitoring Pembelajaran" },
    tagline: { en: "Monitor cohorts, teams, mentors, evidence, and learning progress.", id: "Pantau cohort, tim, mentor, bukti, dan progres pembelajaran." },
    description: { en: "A general monitoring workspace for learning programs with team progress, evidence collection, coaching signals, and performance recap.", id: "Workspace monitoring umum untuk program pembelajaran dengan progres tim, pengumpulan bukti, sinyal pendampingan, dan rekap kinerja." },
    category: "Learning",
    status: "beta",
    region: "Indonesia",
    scope: "Learning Program",
    url: "/apps/learning-monitoring",
    featured: true,
    tags: ["learning", "monitoring", "cohort", "dashboard"],
    utilities: { en: ["Cohort dashboard", "Evidence log", "Progress radar"], id: ["Dashboard cohort", "Log bukti", "Radar progres"] },
    lastUpdated: "2026-07-10",
    officialStatus: "community-built"
  },
  {
    slug: "english-day",
    name: { en: "English Day", id: "English Day" },
    tagline: { en: "A learning game for workplace English practice.", id: "Game pembelajaran untuk latihan bahasa Inggris di tempat kerja." },
    description: { en: "A gamified English learning app for adult learners, quizzes, progress tracking, and practice sessions.", id: "Aplikasi belajar bahasa Inggris berbasis game untuk peserta dewasa, kuis, progres, dan sesi latihan." },
    category: "Learning",
    status: "active",
    region: "Indonesia",
    scope: "Training",
    url: "/apps/english-day",
    featured: false,
    tags: ["learning", "english", "game"],
    utilities: { en: ["Quizzes", "Levels", "Progress"], id: ["Kuis", "Level", "Progres"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "research-workbench",
    name: { en: "Research Workbench", id: "Research Workbench" },
    tagline: { en: "A general workspace for research questions, sources, evidence, and insights.", id: "Workspace umum untuk pertanyaan riset, sumber, evidence, dan insight." },
    description: { en: "A public-safe research workspace for managing projects, source libraries, evidence matrices, methodology notes, insight synthesis, and exportable research briefs.", id: "Workspace riset public-safe untuk mengelola proyek, pustaka sumber, matriks evidence, catatan metodologi, sintesis insight, dan brief penelitian yang bisa diekspor." },
    category: "Research",
    status: "experimental",
    region: "Global",
    scope: "Research Operations",
    url: "/apps/research-workbench",
    featured: true,
    tags: ["research", "evidence", "sources", "analysis", "brief"],
    utilities: { en: ["Research brief", "Source library", "Evidence matrix", "Insight synthesis"], id: ["Research brief", "Pustaka sumber", "Matriks evidence", "Sintesis insight"] },
    lastUpdated: "2026-07-10",
    officialStatus: "community-built"
  },
  {
    slug: "reminder",
    name: { en: "Reminder", id: "Reminder" },
    tagline: { en: "A good-habit reminder for tiny daily acts of kindness.", id: "Pengingat kebiasaan baik untuk aksi kebaikan kecil setiap hari." },
    description: { en: "A public-safe daily reminder workspace inspired by micro-habit principles: cue, tiny action, reward, identity, reflection, and local progress tracking.", id: "Workspace reminder harian public-safe yang terinspirasi prinsip micro-habit: pemicu, aksi kecil, reward, identitas, refleksi, dan pelacakan progres lokal." },
    category: "Productivity",
    status: "beta",
    region: "Global",
    scope: "Personal Growth",
    url: "/apps/reminder",
    featured: true,
    tags: ["reminder", "habits", "kindness", "reflection", "productivity"],
    utilities: { en: ["Good habit loops", "Tiny action tracker", "Reflection journal"], id: ["Loop kebiasaan baik", "Tracker aksi kecil", "Jurnal refleksi"] },
    lastUpdated: "2026-07-10",
    officialStatus: "community-built"
  },
  {
    slug: "frontdesk",
    name: { en: "FrontDesk", id: "FrontDesk" },
    tagline: { en: "A service desk utility for intake and tracking.", id: "Utilitas service desk untuk penerimaan dan pelacakan layanan." },
    description: { en: "A service intake and tracking interface for simple public service workflows.", id: "Antarmuka penerimaan dan pelacakan layanan untuk alur kerja layanan sederhana." },
    category: "Public Service",
    status: "beta",
    region: "Indonesia",
    scope: "Service Desk",
    url: "/apps/frontdesk",
    featured: false,
    tags: ["frontdesk", "service", "ticket"],
    utilities: { en: ["Service intake", "Queue view", "Tracking"], id: ["Penerimaan layanan", "Pantauan antrean", "Pelacakan"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "chm-documentation-viewer",
    name: { en: "CHM Documentation Viewer", id: "CHM Documentation Viewer" },
    tagline: { en: "Convert legacy CHM documentation into modern searchable HTML.", id: "Ubah dokumentasi CHM lama menjadi HTML modern yang mudah dicari." },
    description: { en: "A documentation conversion concept for extracting, restructuring, and presenting legacy help files in a modern web interface.", id: "Konsep konversi dokumentasi untuk mengekstrak, menyusun ulang, dan menyajikan file bantuan lama dalam antarmuka web modern." },
    category: "Document Workflow",
    status: "experimental",
    region: "Global",
    scope: "Documentation",
    url: "/apps/chm-documentation-viewer",
    featured: false,
    tags: ["documentation", "CHM", "HTML"],
    utilities: { en: ["Content extraction", "Search", "Sidebar navigation"], id: ["Ekstraksi konten", "Pencarian", "Navigasi sidebar"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "ocr-translate-pdf",
    name: { en: "OCR Translate PDF", id: "OCR Translate PDF" },
    tagline: { en: "Turn scanned PDFs into searchable and translated documents.", id: "Ubah PDF scan menjadi dokumen searchable dan terjemahan." },
    description: { en: "A document utility concept for OCR, text extraction, translation, and quality control of technical PDFs.", id: "Konsep utilitas dokumen untuk OCR, ekstraksi teks, terjemahan, dan kontrol kualitas PDF teknis." },
    category: "Document Workflow",
    status: "experimental",
    region: "Global",
    scope: "Documentation",
    url: "/apps/ocr-translate-pdf",
    featured: false,
    tags: ["OCR", "PDF", "translation"],
    utilities: { en: ["OCR", "Translation", "Searchable PDF"], id: ["OCR", "Terjemahan", "PDF searchable"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "risk-management-tool",
    name: { en: "Risk Management Tool", id: "Manajemen Risiko Tool" },
    tagline: { en: "Map risks, controls, indicators, and mitigation plans.", id: "Petakan risiko, pengendalian, indikator, dan rencana mitigasi." },
    description: { en: "A structured workspace for risk registers, control mapping, residual risk targets, and key risk indicators.", id: "Workspace terstruktur untuk register risiko, pemetaan pengendalian, target risiko residual, dan indikator risiko utama." },
    category: "Administration",
    status: "experimental",
    region: "Indonesia",
    scope: "Governance",
    url: "/apps/risk-management-tool",
    featured: false,
    tags: ["risk", "controls", "mitigation"],
    utilities: { en: ["Risk register", "Control map", "KRI"], id: ["Register risiko", "Peta pengendalian", "IRU"] },
    lastUpdated: "2026-07-04",
    officialStatus: "community-built"
  },
  {
    slug: "btki-smart-search",
    name: { en: "Export Product Intelligence", id: "Export Product Intelligence", zh: "出口产品情报" },
    tagline: { en: "Discover products, compare market opportunities, and open complete BTKI references.", id: "Temukan produk, bandingkan peluang pasar, dan buka referensi BTKI lengkap.", zh: "发现产品、比较市场机会并查询完整BTKI参考。" },
    description: { en: "An AI-style export discovery workspace combining product intelligence, market ranking, buyer demo signals, price benchmarks, and complete BTKI lookup.", id: "Workspace discovery ekspor bergaya AI yang menggabungkan intelijen produk, peringkat pasar, sinyal buyer demo, benchmark harga, dan pencarian BTKI lengkap.", zh: "融合产品情报、市场排名、演示买家信号、价格基准和完整BTKI查询的AI风格出口发现工作区。" },
    category: "Trade Tools",
    status: "beta",
    region: "Indonesia",
    scope: "Public Utility",
    url: "/apps/btki-smart-search",
    embedUrl: "/apps/btki-smart-search.html",
    featured: true,
    tags: ["HS", "BTKI", "intelligence", "market", "classification"],
    utilities: { en: ["Opportunity discovery", "Product intelligence", "Market comparison", "BTKI lookup"], id: ["Discovery peluang", "Intelijen produk", "Perbandingan pasar", "Pencarian BTKI"], zh: ["机会发现", "产品情报", "市场比较", "BTKI查询"] },
    lastUpdated: "2026-07-20",
    officialStatus: "community-built"
  },
  {
    slug: "freight-analyzer",
    name: { en: "Freight Rate Finder", id: "Pencari Tarif Freight", zh: "货运价格查找器" },
    tagline: { en: "Find accessible freight calculators and estimate shipping costs by route, mode, weight, and volume.", id: "Temukan kalkulator freight dan perkirakan biaya berdasarkan rute, moda, berat, dan volume.", zh: "查找可用的货运计算器，并按路线、方式、重量和体积估算费用。" },
    description: { en: "A freight rate finder for estimating express, air cargo, LCL, and FCL costs, with automatic Kemenkeu exchange rates and direct access to public provider calculators.", id: "Pencari tarif freight untuk memperkirakan biaya express, air cargo, LCL, dan FCL, dilengkapi kurs Kemenkeu otomatis serta akses langsung ke kalkulator publik penyedia.", zh: "用于估算快递、空运、拼箱和整箱费用的货运价格查找工具，支持印尼财政部自动汇率并直达服务商公共计算器。" },
    category: "Trade Tools",
    status: "beta",
    region: "Global",
    scope: "Freight Rate Estimation",
    url: "/apps/freight-analyzer",
    featured: false,
    tags: ["freight", "rates", "logistics", "air cargo", "LCL", "FCL", "shipping calculator"],
    utilities: { en: ["Freight rate finder", "Air and ocean estimator", "Public calculator links", "Cost breakdown"], id: ["Pencari tarif freight", "Estimator udara dan laut", "Tautan kalkulator publik", "Rincian biaya"], zh: ["货运价格查找", "空运和海运估算", "公共计算器链接", "费用明细"] },
    lastUpdated: "2026-10-07",
    officialStatus: "community-built"
  },
  {
    slug: "ews-dashboard",
    name: { en: "News Scraper Dashboard", id: "News Scraper Dashboard" },
    tagline: { en: "Scrape public news by query, RSS, or URLs and classify sentiment signals.", id: "Scrape berita publik dari query, RSS, atau URL dan klasifikasikan sinyal sentimen." },
    description: { en: "A general public news monitoring workspace with keyword criteria, positive-neutral-negative classification, source tracking, and exportable recaps.", id: "Workspace monitoring berita umum dengan kriteria kata kunci, klasifikasi positif-netral-negatif, pelacakan sumber, dan rekap yang bisa diekspor." },
    category: "Monitoring",
    status: "beta",
    region: "Global",
    scope: "Public News Monitoring",
    url: "/apps/ews-dashboard",
    featured: true,
    tags: ["news", "scraping", "sentiment", "monitoring"],
    utilities: { en: ["News scraping", "Sentiment classification", "Export recap"], id: ["Scraping berita", "Klasifikasi sentimen", "Export rekap"] },
    lastUpdated: "2026-07-10",
    officialStatus: "community-built"
  },
  {
    slug: "imei-helper",
    name: { en: "IMEI Helper", id: "IMEI Helper" },
    tagline: { en: "A lightweight public reference tool for device identifier checks.", id: "Tool referensi ringan untuk pengecekan identitas perangkat." },
    description: { en: "A simple utility launcher for device identifier workflows. It is presented as a general public helper and does not include internal user records.", id: "Launcher utilitas sederhana untuk alur kerja identitas perangkat. Disajikan sebagai helper publik umum dan tidak memuat catatan pengguna internal." },
    category: "Trade Tools",
    status: "experimental",
    region: "Indonesia",
    scope: "Public Utility",
    url: "/apps/imei-helper",
    featured: false,
    tags: ["IMEI", "device", "lookup"],
    utilities: { en: ["Identifier check", "Reference workflow", "Public launcher"], id: ["Cek identitas", "Alur referensi", "Launcher publik"] },
    lastUpdated: "2026-07-06",
    officialStatus: "community-built"
  },
  {
    slug: "kalkulator-sawit",
    name: { en: "Palm Oil Export Calculator", id: "Kalkulator Sawit" },
    tagline: { en: "Estimate export tax and levy for palm oil and derivative products.", id: "Simulasikan bea keluar dan pungutan ekspor sawit serta produk turunannya." },
    description: { en: "A browser-based calculator for preliminary simulations of palm oil export tax and levy. Official figures must still be validated against the latest applicable regulations and official references.", id: "Kalkulator berbasis browser untuk simulasi awal bea keluar dan pungutan ekspor kelapa sawit serta produk turunannya. Angka resmi tetap harus divalidasi terhadap ketentuan dan referensi resmi terbaru." },
    category: "Trade Tools",
    status: "beta",
    region: "Indonesia",
    scope: "Export Calculation",
    url: "/apps/kalkulator-sawit",
    featured: true,
    tags: ["palm oil", "export", "tax", "levy", "calculator"],
    utilities: { en: ["Export tax estimate", "Levy simulation", "Transaction worksheet"], id: ["Estimasi bea keluar", "Simulasi pungutan", "Kertas kerja transaksi"] },
    lastUpdated: "2026-07-15",
    officialStatus: "community-built"
  },
  {
    slug: "umkm-workspace",
    name: { en: "MSME Workspace", id: "Workspace UMKM" },
    tagline: { en: "Organize MSME profiles, product notes, and assistance progress.", id: "Kelola profil UMKM, catatan produk, dan progres pendampingan." },
    description: { en: "A public-facing launcher for MSME support workflows, stripped of organizational identities and personal participant records.", id: "Launcher publik untuk alur dukungan UMKM, tanpa identitas organisasi dan tanpa data pribadi peserta." },
    category: "Trade Facilitation",
    status: "beta",
    region: "Indonesia",
    scope: "Community Productivity",
    url: "/apps/umkm-workspace",
    featured: false,
    tags: ["MSME", "products", "assistance"],
    utilities: { en: ["Profile notes", "Product list", "Progress tracking"], id: ["Catatan profil", "Daftar produk", "Pelacakan progres"] },
    lastUpdated: "2026-07-06",
    officialStatus: "community-built"
  },

];

export function getAppBySlug(slug: string) {
  return apps.find((app) => app.slug === slug);
}

export function getFeaturedApps() {
  const featuredSlugs = ["btki-smart-search", "imei-helper", "kalkulator-sawit"];
  return featuredSlugs
    .map((slug) => apps.find((app) => app.slug === slug))
    .filter((app): app is AppItem => Boolean(app));
}

export function localized<T>(value: Localized<T>, locale: Locale): T {
  return value[locale] ?? value.id ?? value.en;
}
