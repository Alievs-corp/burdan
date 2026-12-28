"use client";

import { useTranslations } from "next-intl";
import { activeCategories, publicListings } from "@/lib/catalog";
import { activePromos, publicNews } from "@/lib/feed";
import { useDb } from "@/lib/store";
import { publicVideos } from "@/lib/videos";
import { NewsColumn } from "../feed/news";
import { PromoSlot } from "../feed/promo";
import { VideoCarousel } from "../video/carousel";
import { CategoryQuads, SearchForm, SectionHead, TileRow } from "./parts";
import { Sheet } from "./sheets";

/** Videos on the left, news on the right, ads by category below. Each part leads to its own tab in the side rail. */
export function HomeView() {
  const t = useTranslations("Home");
  const tn = useTranslations("Nav");
  const db = useDb();
  const listings = publicListings(db);
  const videos = publicVideos(db).slice(0, 6);
  const news = publicNews(db).slice(0, 4);
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-14 sm:px-6 lg:px-8 2xl:max-w-[1440px]">
      <h1 className="sr-only">Burdan.az — {t("tagline")}</h1>
      <Sheet first className="pb-10 pt-2 lg:pt-6">
        <SearchForm />
        <PromoSlot place="HOME_TOP" className="mt-5" />
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          {videos.length > 0 && (
            <section aria-labelledby="videos">
              <SectionHead id="videos" title={tn("videos")} href="/videos" className="mb-2" />
              <VideoCarousel items={videos} />
            </section>
          )}
          <section aria-labelledby="news" className={`flex flex-col ${videos.length ? "" : "lg:col-span-2"}`}>
            <SectionHead id="news" title={t("news")} href="/news" className="mb-2" />
            <div className="flex-1 rounded-pillow bg-white p-2.5 shadow-[var(--shadow-soft)]">
              <NewsColumn items={news} />
            </div>
          </section>
        </div>
      </Sheet>
      {listings.length > 0 && (
        <Sheet className="pb-14 pt-6">
          <SectionHead id="shop" title={t("byCategory")} href="/shop" className="mb-1" />
          <CategoryQuads categories={activeCategories(db)} listings={listings} />
        </Sheet>
      )}
      {activePromos(db, "HOME").length > 0 && (
        <Sheet className="pb-14 pt-6">
          <PromoSlot place="HOME" />
        </Sheet>
      )}
      {listings.length > 0 && (
        <Sheet last className="pt-6">
          <TileRow id="fresh" title={t("fresh")} href="/search?sort=newest" items={listings} />
        </Sheet>
      )}
    </div>
  );
}
