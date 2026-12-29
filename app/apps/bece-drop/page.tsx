import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { BeceDropClient } from "@/components/bece-drop-client";
export const metadata:Metadata={title:"BECE Drop – Kirim File Antar Perangkat",description:"Transfer file langsung antara perangkat melalui WebRTC, dengan QR pribadi dan persetujuan penerima. Tanpa unggah file ke server.",alternates:{canonical:"/apps/bece-drop"}};
export default function BeceDropPage(){return <PageShell locale="id" currentPath="/apps/bece-drop"><BeceDropClient locale="id"/></PageShell>;}
