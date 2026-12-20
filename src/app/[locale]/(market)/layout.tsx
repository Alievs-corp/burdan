import { setRequestLocale } from "next-intl/server";
import { Rail } from "@/components/home/rail";
import { MarketHeader } from "@/components/site/market-header";
import { Footer } from "@/components/site/footer";
import { MobileNav } from "@/components/site/mobile-nav";

/** Everything after you click into a category: white gallery, photo first, coral reserved for actions. */
export default async function MarketLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div data-zone="market" className="bg-white text-hof lg:flex">
      <Rail />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <MarketHeader />
        <main id="main" className="flex-1 animate-zone-in">
          {children}
        </main>
        <Footer tone="market" />
        <MobileNav />
      </div>
    </div>
  );
}
