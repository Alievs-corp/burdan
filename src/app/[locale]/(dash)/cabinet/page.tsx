import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SellerOverview } from "@/components/dash/seller";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Dash" });
  return { title: t("seller") };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SellerOverview />;
}
