import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { DocumentScannerClient } from "@/components/document-scanner-client";
export const metadata: Metadata = {
  title: "Pemindai Dokumen – Foto ke PDF, Crop Perspektif",
  description: "Pindai dokumen dari foto, luruskan perspektif, filter, dan ekspor PDF multi-halaman secara lokal tanpa unggah atau watermark.",
  alternates: { canonical: "/apps/document-scanner" },
};
export default function DocumentScannerPage(){
  return <PageShell locale="id" currentPath="/apps/document-scanner"><DocumentScannerClient locale="id"/></PageShell>;
}
