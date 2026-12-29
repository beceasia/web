import { BeceDropClient } from "@/components/bece-drop-client";
import { DocumentScannerClient } from "@/components/document-scanner-client";
import { notFound } from "next/navigation";
import { AudioConverterClient } from "@/components/audio-converter-client";
import { AppDetailContent } from "@/components/app-detail-content";
import { PageShell } from "@/components/page-shell";
import { apps, type Locale } from "@/data/apps";

const supportedLocales: Locale[] = ["en", "zh"];

function resolveLocale(locale: string): Locale {
  if (supportedLocales.includes(locale as Locale)) return locale as Locale;
  notFound();
}

export function generateStaticParams() {
  return supportedLocales.flatMap((locale) => apps.filter((app) => !["btki-smart-search", "freight-analyzer"].includes(app.slug)).map((app) => ({ locale, slug: app.slug })));
}

export default async function LocalizedAppDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolveLocale(rawLocale);
  return (
    <PageShell locale={locale} currentPath={`/${locale}/apps/${slug}`}>
      {slug === "bece-drop" ? <BeceDropClient locale={locale} /> : slug === "document-scanner" ? <DocumentScannerClient locale={locale} /> : slug === "audio-converter" ? <AudioConverterClient locale={locale} /> : <AppDetailContent locale={locale} slug={slug} />}
    </PageShell>
  );
}
