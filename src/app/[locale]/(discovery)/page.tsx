import { getTranslations, setRequestLocale } from "next-intl/server";
import { HomeView } from "@/components/home/home-view";
import { DiscoveryRail } from "@/components/home/rail";
import { Icon } from "@/components/icons";
import { Footer } from "@/components/site/footer";
import { MobileNav } from "@/components/site/mobile-nav";
import { Link } from "@/i18n/navigation";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Nav");
  return (
    <div data-zone="discovery" className="min-h-dvh bg-mist">
      <Link href="/cabinet/listings/new" className="flex h-12 items-center justify-center gap-2 bg-black px-4 text-[14px] text-white">
        <span className="truncate">{t("banner")}</span>
        <span className="hidden items-center gap-1 font-semibold sm:inline-flex">
          {t("bannerCta")} <Icon name="arrowRight" size={14} strokeWidth={2} />
        </span>
      </Link>
      <div className="lg:flex">
        <DiscoveryRail />
        <div className="min-w-0 flex-1">
          <main id="main" className="animate-zone-in">
            <HomeView />
          </main>
          <Footer tone="discovery" />
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
