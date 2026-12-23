import { pick } from "./feed";
import { SITE_NAME, SITE_URL } from "./site";
import type { News, Video } from "./types";

const absolute = (path: string) => (path.startsWith("/") ? SITE_URL + path : path);
export const zoned = (wallClock: string) => `${wallClock}+04:00`;

const site = { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/brand/icon.png` };

export function articleLd(n: News, locale: string) {
  const url = `${SITE_URL}/${locale}/news/${n.id}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: pick(n.title, locale),
    description: pick(n.body, locale).split("\n")[0],
    articleBody: pick(n.body, locale),
    ...(n.photo ? { image: [absolute(n.photo.url)] } : {}),
    datePublished: zoned(n.createdAt),
    inLanguage: locale,
    url,
    mainEntityOfPage: url,
    author: site,
    publisher: site,
  };
}

export function videoLd(v: Video, locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: pick(v.title, locale),
    description: pick(v.text, locale),
    ...(v.poster ? { thumbnailUrl: [absolute(v.poster)] } : {}),
    uploadDate: zoned(v.createdAt),
    ...(v.kind === "YOUTUBE" ? { embedUrl: `https://www.youtube.com/embed/${v.src}` } : { contentUrl: absolute(v.src) }),
    inLanguage: locale,
    url: `${SITE_URL}/${locale}/videos/${v.id}`,
    publisher: site,
  };
}
