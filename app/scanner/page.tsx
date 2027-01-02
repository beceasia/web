import type { Metadata, Viewport } from "next";
import { DocumentScannerClient } from "@/components/document-scanner-client";

export const metadata: Metadata = {
  title: "BECE Scanner – Pindai dokumen & PDF",
  description: "Pemindai dokumen lokal yang bisa dipasang ke layar utama. Luruskan foto, pilih filter, buat PDF multi-halaman, tanpa unggah atau akun.",
  applicationName: "BECE Scanner",
  alternates: { canonical: "/apps/scanner" },
  manifest: "/scanner-assets/manifest.webmanifest",
  icons: {
    icon: [{ url: "/scanner-assets/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/scanner-assets/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "BECE Scanner", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#001b4d", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function ScannerPage() {
  return <DocumentScannerClient locale="id" standaloneApp legacyRoute/>;
}
