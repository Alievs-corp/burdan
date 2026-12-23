import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/json-ld";
import { Providers } from "@/components/providers";
import { routing } from "@/i18n/routing";
import { getViewerDb } from "@/server/view";
import { StoreProvider } from "@/lib/store";
import { alternates, SITE_NAME, SITE_URL } from "@/lib/site";
import "../globals.css";

// Inter covers the full Azerbaijani alphabet (Ə ə Ğ ğ İ ı Ö ö Ş ş Ç ç Ü ü) and Russian
const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-inter", display: "swap" });

// every page shows what is in the database now, for the person who is looking
export const dynamic = "force-dynamic";

const OG_LOCALE = { az: "az_AZ", ru: "ru_RU", en: "en_US" };

export const viewport: Viewport = { themeColor: "#f2f4f5", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("title"), template: `%s · ${SITE_NAME}` },
    description: t("description"),
    applicationName: SITE_NAME,
    alternates: alternates(locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: t("title"),
      description: t("description"),
      url: `/${locale}`,
      locale: OG_LOCALE[locale],
      alternateLocale: routing.locales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
    },
    twitter: { card: "summary_large_image", title: t("title"), description: t("description") },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [db, messages, t, tm] = await Promise.all([getViewerDb(), getMessages(), getTranslations("Common"), getTranslations("Meta")]);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#org`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/brand/icon.png`,
      description: tm("description"),
      areaServed: { "@type": "Country", name: "Azerbaijan" },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_URL}/${locale}`,
      inLanguage: locale,
      publisher: { "@id": `${SITE_URL}/#org` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/${locale}/search?q={query}`,
        "query-input": "required name=query",
      },
    },
  ];

  return (
    <html lang={locale} className={`${inter.variable} antialiased`}>
      <head>
        <meta name="darkreader-lock" />
      </head>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only z-[200] rounded-full bg-black px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          {t("skip")}
        </a>
        <JsonLd data={jsonLd} />
        <NextIntlClientProvider messages={messages}>
          <StoreProvider initial={db}>
            <Providers>{children}</Providers>
          </StoreProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
