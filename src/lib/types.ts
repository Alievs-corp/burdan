export type Role = "USER" | "ADMIN";
export type Condition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
export const CONDITIONS: Condition[] = ["NEW", "LIKE_NEW", "GOOD", "FAIR"];
export type ListingStatus = "ACTIVE" | "SOLD" | "HIDDEN";
export type ReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  city: string | null;
  phone: string | null;
  bio: string | null;
  joinedAt: string;
  enabled: boolean;
  /** one-click demo account */
  demo?: boolean;
  /** PBKDF2 hash + salt of accounts registered in this browser */
  pass?: { hash: string; salt: string };
}

export interface Category {
  id: number;
  slug: string;
  nameAz: string;
  nameRu: string;
  nameEn: string;
  icon: string;
  sortOrder: number;
  active: boolean;
}

export interface Photo {
  id: number;
  url: string;
  credit: string | null;
  creditUrl: string | null;
}

export interface Listing {
  id: number;
  title: string;
  description: string;
  price: number;
  negotiable: boolean;
  delivery: boolean;
  /** null where condition makes no sense (property, animals) */
  condition: Condition | null;
  city: string;
  district: string | null;
  categoryId: number;
  attrs: Record<string, string>;
  photos: Photo[];
  sellerId: number;
  phone: string;
  status: ListingStatus;
  vip: boolean;
  views: number;
  createdAt: string;
}

export type ListingInput = Pick<
  Listing,
  "title" | "description" | "price" | "negotiable" | "delivery" | "condition" | "city" | "district" | "categoryId" | "attrs" | "photos" | "phone"
>;

export interface Message {
  id: number;
  senderId: number;
  body: string;
  createdAt: string;
}

export interface Conversation {
  id: number;
  listingId: number;
  buyerId: number;
  sellerId: number;
  messages: Message[];
  /** user id → id of the last message that user has seen */
  readBy: Record<string, number>;
}

export interface Report {
  id: number;
  listingId: number;
  reporterId: number;
  reason: string;
  status: ReportStatus;
  createdAt: string;
}

/** Russian and English may be empty: the site then shows the Azerbaijani text */
export interface Text {
  az: string;
  ru: string;
  en: string;
}

export const NEWS_TOPICS = ["POLITICS", "SOCIETY", "ECONOMY", "TECH", "SITE"] as const;
export type NewsTopic = (typeof NEWS_TOPICS)[number];
export interface News {
  id: number;
  topic: NewsTopic;
  title: Text;
  body: Text;
  photo: Photo | null;
  published: boolean;
  createdAt: string;
}

export const PROMO_PLACES = ["ALL", "HOME", "SEARCH"] as const;
export type PromoPlace = (typeof PROMO_PLACES)[number];
/** paid or in-house advertising, always shown with a "Reklam" label */
export interface Promo {
  id: number;
  title: Text;
  text: Text;
  link: string;
  photo: string | null;
  place: PromoPlace;
  active: boolean;
}

export interface VideoComment {
  id: number;
  userId: number;
  body: string;
  createdAt: string;
}
/** SITE: a file in /public · YOUTUBE: src is the video id · FILE: src is a key in this browser's file storage (video-file.ts) */
export interface Video {
  id: number;
  kind: "SITE" | "YOUTUBE" | "FILE";
  src: string;
  poster: string | null;
  title: Text;
  text: Text;
  credit: string | null;
  userId: number;
  /** the ad shown in the video */
  listingId: number | null;
  hidden: boolean;
  views: number;
  comments: VideoComment[];
  createdAt: string;
}

export interface Db {
  version: string;
  session: number | null;
  users: User[];
  categories: Category[];
  listings: Listing[];
  /** user id ("0" = guest) → listing ids */
  favs: Record<string, number[]>;
  /** ads opened in this browser */
  seen?: number[];
  conversations: Conversation[];
  reports: Report[];
  /** missing until the admin changes something: see feed.ts */
  news?: News[];
  promos?: Promo[];
  /** missing until somebody watches, shares or comments: see videos.ts */
  videos?: Video[];
  /** user id ("0" = guest) → video ids */
  videoLikes?: Record<string, number[]>;
}

export const SORTS = ["newest", "price_asc", "price_desc", "popular"] as const;
export type Sort = (typeof SORTS)[number];

export interface SearchParams {
  q?: string;
  category?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: Condition;
  delivery?: boolean;
  vip?: boolean;
  sort?: Sort;
  page?: number;
}
