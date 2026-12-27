import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { AudioConverterClient } from "@/components/audio-converter-client";
export const metadata: Metadata = {
  title: "Audio Converter – Ubah MP3, WAV, FLAC, Audio dari Video",
  description: "Konversi file audio dan video secara lokal di browser, tanpa unggah, login atau watermark.",
  alternates: { canonical: "/apps/audio-converter" },
};
export default function AudioConverterPage() {
  return <PageShell locale="id" currentPath="/apps/audio-converter"><AudioConverterClient locale="id" /></PageShell>;
}
