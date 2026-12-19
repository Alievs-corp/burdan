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
