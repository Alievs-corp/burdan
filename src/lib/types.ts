export type Role = "USER" | "ADMIN";
export type Condition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
export const CONDITIONS: Condition[] = ["NEW", "LIKE_NEW", "GOOD", "FAIR"];
/** PENDING: a new ad that waits for an admin; only its seller and admins see it */
export type ListingStatus = "PENDING" | "ACTIVE" | "SOLD" | "HIDDEN";
export type ReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";

export interface User {
  id: number;
  name: string;
  /** "" unless it is the viewer's own account or the viewer is an admin */
  email: string;
  role: Role;
  city: string | null;
  phone: string | null;
  bio: string | null;
  joinedAt: string;
  enabled: boolean;
  /** signs in with Google and has no password; only told to the viewer and admins */
  google?: boolean;
}

/** The slug is fixed when it is made: ads and links point to it. */
export interface Subcategory {
  slug: string;
  nameAz: string;
  nameRu: string;
  nameEn: string;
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
  subs: Subcategory[];
}

export interface Photo {
  id: number;
  url: string;
  credit: string | null;
  creditUrl: string | null;
}

/**
 * Other people's ads are short: the first 160 characters of the description, one photo and no phone. The page of an
 * ad gets the rest from getListingDetail (server/view.ts), the phone comes from the action "showPhone".
 */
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
  /** slug of a subcategory of its category; null when the seller chose none */
  sub: string | null;
  attrs: Record<string, string>;
  photos: Photo[];
  sellerId: number;
  phone: string;
  status: ListingStatus;
  vip: boolean;
  /** views and saves may be a minute old */
  views: number;
  /** how many accounts keep it in favourites */
  saves: number;
  createdAt: string;
  /**
   * Its owner removed it. It is sent only to people who have a conversation about it, as title, price and first photo
   * with sellerId 0, and to admins when it was reported. The status is then HIDDEN.
   */
  deleted: boolean;
}

/** One per author and seller; writing again replaces the earlier one. */
export interface Review {
  id: number;
  sellerId: number;
  authorId: number;
  /** whole stars, 1 to 5 */
  rating: number;
  body: string;
  createdAt: string;
}

/** What only the page of the ad needs. */
export type ListingDetail = Pick<Listing, "description" | "photos">;

export type ListingInput = Pick<
  Listing,
  "title" | "description" | "price" | "negotiable" | "delivery" | "condition" | "city" | "district" | "categoryId" | "sub" | "attrs" | "photos" | "phone"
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
  views: number;
  createdAt: string;
}

/** HOME_TOP: under the search box of the home page · HOME: lower, among its ads · SHOP, SEARCH (and categories), LISTING, NEWS, VIDEOS: those pages */
export const PROMO_PLACES = ["HOME_TOP", "HOME", "SHOP", "SEARCH", "LISTING", "NEWS", "VIDEOS"] as const;
export type PromoPlace = (typeof PROMO_PLACES)[number];
/** paid or in-house advertising, always shown with a "Reklam" label */
export interface Promo {
  id: number;
  title: Text;
  text: Text;
  link: string;
  photo: string | null;
  places: PromoPlace[];
  active: boolean;
}

export interface VideoComment {
  id: number;
  userId: number;
  body: string;
  createdAt: string;
}
/** SITE: a file in /public · YOUTUBE: src is the video id · FILE: src is the address of an uploaded file (/api/files/…) */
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
  likes: number;
  comments: VideoComment[];
  createdAt: string;
}

/** What one viewer may see. The server builds it (server/view.ts); other people's private data is never in it. */
export interface Db {
  /** changes whenever anything in it changes, except views, likes, saves, favs and videoLikes */
  version: string;
  session: number | null;
  users: User[];
  categories: Category[];
  listings: Listing[];
  /** the viewer's own favourites, newest first */
  favs: number[];
  /** ads opened in this browser; kept in localStorage only */
  seen: number[];
  /** the viewer's own */
  conversations: Conversation[];
  /** all for an admin, otherwise empty */
  reports: Report[];
  reviews: Review[];
  news: News[];
  promos: Promo[];
  videos: Video[];
  /** ids of the videos the viewer likes */
  videoLikes: number[];
}

export const SORTS = ["newest", "price_asc", "price_desc", "popular"] as const;
export type Sort = (typeof SORTS)[number];

export interface SearchParams {
  q?: string;
  category?: string;
  /** only together with a category */
  sub?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  condition?: Condition;
  delivery?: boolean;
  vip?: boolean;
  sort?: Sort;
  page?: number;
}
