import type { Category, ListingInput, ListingStatus, News, Promo, ReportStatus, User, Video } from "./types";

export type NewsInput = Omit<News, "id" | "createdAt" | "views"> & { id?: number };
export type PromoInput = Omit<Promo, "id"> & { id?: number };
export type CategoryInput = Omit<Category, "id"> & { id?: number };
export type VideoInput = Pick<Video, "kind" | "src" | "poster" | "title" | "text" | "listingId">;
/** Hearts and likes collected before signing in; they move to the account. */
export interface Guest {
  favs: number[];
  videoLikes: number[];
}

/**
 * Everything the browser can ask the server to do: POST /api/action { name, input } → { result, db }, or only { result } for the names in QUIET.
 * [input, result]
 */
export interface Actions {
  register: [{ name: string; email: string; password: string; phone: string; city: string; guest: Guest }, number];
  login: [{ email: string; password: string; guest: Guest }, number];
  /** after "Continue with Google", which cannot carry the guest's lists */
  keepGuest: [{ guest: Guest }, null];
  logout: [null, null];
  updateProfile: [Pick<User, "name" | "city" | "phone" | "bio">, null];
  /** signs out the other devices */
  changePassword: [{ current: string; next: string }, null];
  setFav: [{ listingId: number; on: boolean }, null];
  saveListing: [{ id?: number; listing: ListingInput }, number];
  setListingStatus: [{ id: number; status: ListingStatus }, null];
  deleteListing: [{ id: number }, null];
  /** works without an account; the phone of an active ad */
  showPhone: [{ listingId: number }, string];
  countView: [{ id: number }, null];
  reportListing: [{ listingId: number; reason: string }, null];
  saveReview: [{ sellerId: number; rating: number; body: string }, number];
  deleteReview: [{ id: number }, null];
  shareVideo: [VideoInput, number];
  deleteVideo: [{ id: number }, null];
  hideVideo: [{ id: number; hidden: boolean }, null];
  setVideoLike: [{ id: number; on: boolean }, null];
  countVideoView: [{ id: number }, null];
  commentVideo: [{ id: number; body: string }, null];
  deleteVideoComment: [{ id: number; commentId: number }, null];
  contactSeller: [{ listingId: number; body: string }, number];
  sendMessage: [{ conversationId: number; body: string }, null];
  markRead: [{ conversationId: number }, null];
  countNewsView: [{ id: number }, null];
  setVip: [{ id: number; vip: boolean }, null];
  patchUser: [{ id: number; enabled?: boolean; role?: User["role"] }, null];
  /** gives the account a new random password and signs it out everywhere; the password is told only here */
  resetPassword: [{ id: number }, string];
  saveCategory: [CategoryInput, null];
  deleteCategory: [{ id: number }, null];
  setReport: [{ id: number; status: ReportStatus }, null];
  saveNews: [NewsInput, null];
  deleteNews: [{ id: number }, null];
  savePromo: [PromoInput, null];
  deletePromo: [{ id: number }, null];
  /** one step up: the first ad comes first in every place */
  raisePromo: [{ id: number }, null];
}
export type ActionName = keyof Actions;
/** Small and frequent: they are answered without the whole Db, the browser corrects its own copy. */
export const QUIET = ["countView", "countVideoView", "countNewsView", "setFav", "setVideoLike", "showPhone"] as const satisfies ActionName[];
export type QuietName = (typeof QUIET)[number];
