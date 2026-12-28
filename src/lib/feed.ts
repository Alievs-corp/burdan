import type { Db, News, Promo, PromoPlace, Text } from "./types";

/* News and advertising. An empty database starts with these items; the admin adds the rest in /admin/news and /admin/ads. */
export const SEED_NEWS: News[] = [
  {
    id: 3,
    topic: "SITE",
    title: { az: "Baxdığın elanlar indi işarələnir", ru: "Просмотренные объявления теперь отмечены", en: "Ads you have opened are now marked" },
    body: {
      az: "Açdığın elanın şəkli üzərində nişan görünür və şəkil solğunlaşır. Beləcə siyahıya qayıdanda hansı elana artıq baxdığını dərhal görürsən.\n\nBu məlumat yalnız sənin brauzerində saxlanılır.",
      ru: "На фото открытого объявления появляется отметка, а само фото становится бледнее. Вернувшись к списку, вы сразу видите, что уже смотрели.\n\nЭти данные хранятся только в вашем браузере.",
      en: "The photo of an ad you have opened gets a label and turns paler, so when you return to the list you can see at once what you have already looked at.\n\nThis is stored only in your own browser.",
    },
    photo: { id: 1, url: "/photos/laptop-0.webp", credit: "P2u111 · CC BY 4.0 · Wikimedia Commons", creditUrl: "https://commons.wikimedia.org/wiki/File:Lenovo_ThinkPad_T490.jpg" },
    published: true,
    views: 0,
    createdAt: "2026-12-19T20:46:00",
  },
  {
    id: 2,
    topic: "SITE",
    title: { az: "Sayt artıq rus dilində də işləyir", ru: "Сайт теперь работает и на русском языке", en: "The site is now available in Russian" },
    body: {
      az: "Burdan.az indi üç dildədir: Azərbaycan, rus və ingilis. Sayt ilk açılışda telefonunun və ya kompüterinin dilini seçir.\n\nDili istənilən vaxt menyudan dəyişə bilərsən.",
      ru: "Burdan.az работает на трёх языках: азербайджанском, русском и английском. При первом открытии сайт выбирает язык вашего телефона или компьютера.\n\nЯзык можно сменить в меню в любой момент.",
      en: "Burdan.az now works in three languages: Azerbaijani, Russian and English. On your first visit it follows the language of your phone or computer.\n\nYou can change the language in the menu at any time.",
    },
    photo: { id: 2, url: "/photos/b-iphone15-0.webp", credit: "IPHONE 15 · CC BY-SA 4.0 · Wikimedia Commons", creditUrl: "https://commons.wikimedia.org/wiki/File:Apple_iPhone_15_Pro.jpg" },
    published: true,
    views: 0,
    createdAt: "2026-12-19T20:12:00",
  },
  {
    id: 1,
    topic: "SOCIETY",
    title: { az: "Avtomobil alanda nəyə baxmalı", ru: "На что смотреть при покупке машины", en: "What to check when buying a car" },
    body: {
      az: "Avtomobili gündüz, işıqlı yerdə yoxla. Sənəddəki ban nömrəsini maşının üzərindəki nömrə ilə tutuşdur.\n\nMühərriki soyuq halda işə sal və sınaq sürüşü et. Mümkünsə, almazdan əvvəl ustaya göstər.\n\nMaşını və sənədləri görməmiş beh göndərmə.",
      ru: "Осматривайте машину днём, при хорошем свете. Сверьте номер кузова в документах с номером на самой машине.\n\nЗаведите двигатель на холодную и сделайте пробную поездку. По возможности покажите машину мастеру до покупки.\n\nНе отправляйте предоплату, пока не увидели машину и документы.",
      en: "Look at the car in daylight. Compare the body number in the papers with the one on the car itself.\n\nStart the engine cold and take a test drive. If you can, have a mechanic look at it before you buy.\n\nDo not send money in advance before you have seen the car and its papers.",
    },
    photo: { id: 3, url: "/photos/hyundai-0.webp", credit: "Mr.choppers · CC BY-SA 3.0 · Wikimedia Commons", creditUrl: "https://commons.wikimedia.org/wiki/File:2021_Hyundai_Elantra_Limited_in_Quartz_White,_front_right.jpg" },
    published: true,
    views: 0,
    createdAt: "2026-12-19T18:00:00",
  },
];

export const SEED_PROMOS: Promo[] = [
  {
    id: 1,
    title: { az: "Elanını pulsuz yerləşdir", ru: "Подайте объявление бесплатно", en: "Post your ad for free" },
    text: { az: "Foto çək, qiyməti yaz — elan təsdiqlənən kimi saytda görünür.", ru: "Сделайте фото, укажите цену — объявление появится на сайте после проверки.", en: "Take a photo, set the price and your ad goes online once it is approved." },
    link: "/cabinet/listings/new",
    photo: null,
    places: ["HOME", "SHOP", "SEARCH"],
    active: true,
  },
];

export const newsOf = (db: Db): News[] => db.news;
/** In the order chosen by the admin: the first one comes first in every place. */
export const promosOf = (db: Db): Promo[] => db.promos;

/** Newest first, drafts included. */
export const allNews = (db: Db) => [...newsOf(db)].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
/** What visitors can see, newest first. */
export const publicNews = (db: Db) => allNews(db).filter((n) => n.published);
export const activePromos = (db: Db, place: PromoPlace) => promosOf(db).filter((p) => p.active && p.places.includes(place));

/**
 * One advertisement in each row of four cells, in alternating columns; the ads give up those cells so the rows stay full.
 * More advertisements than rows add rows. `at`: number of ads shown before → the advertisements that follow.
 */
export function promoGrid<T>(items: T[], promos: Promo[], minRows: number) {
  const shown = items.slice(0, Math.max(minRows, promos.length) * 4 - promos.length);
  const at: Record<number, Promo[]> = {};
  promos.forEach((p, row) => (at[Math.min(row * 3 + (row % 2 ? 1 : 2), shown.length)] ??= []).push(p));
  return { shown, at };
}

/** Russian and English are optional: the Azerbaijani text stands in for a missing translation. */
export const pick = (text: Text, locale: string) => (locale === "ru" ? text.ru : locale === "en" ? text.en : "").trim() || text.az;

/** A page of this site ("/search") or a secure address; never "//host" or "javascript:". */
export const isPromoLink = (link: string) => /^(https:\/\/[^\s/\\]\S*|\/(?![/\\])\S*)$/.test(link);
