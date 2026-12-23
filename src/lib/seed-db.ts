import { SEED_NEWS, SEED_PROMOS } from "./feed";
import seed from "./seed.json";
import type { Db } from "./types";
import { SEED_VIDEOS } from "./videos";

type Raw = Pick<Db, "version" | "users" | "categories"> & { listings: Omit<Db["listings"][number], "saves" | "deleted">[] };
const raw = seed as unknown as Raw;

/** The sample catalogue (scripts/gen-seed.mjs) as a guest sees it. For tests and for filling an empty database; pages must not use it. */
export const seedDb: Db = {
  version: raw.version,
  session: null,
  users: raw.users,
  categories: raw.categories,
  listings: raw.listings.map((l) => ({ ...l, saves: 0, deleted: false })),
  favs: [],
  seen: [],
  conversations: [],
  reports: [],
  reviews: [],
  news: SEED_NEWS,
  promos: SEED_PROMOS,
  videos: SEED_VIDEOS,
  videoLikes: [],
};
