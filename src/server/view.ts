import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import type { Db, ListingDetail } from "@/lib/types";
import { readSession, SESSION_COOKIE } from "./auth";
import { guestDb, listingDetail, viewerDb } from "./snapshot";

const viewerId = cache(async () => {
  await connection();
  return (await readSession((await cookies()).get(SESSION_COOKIE)?.value))?.userId ?? null;
});

/** What the visitor of this request may see. Only reads: a page cannot write cookies while it renders. */
export const getViewerDb = cache(async (): Promise<Db> => viewerDb(await viewerId()));

/** The full text and all photos of one ad; null when this visitor may not open it. */
export const getListingDetail = cache(async (id: number): Promise<ListingDetail | null> => listingDetail(await viewerId(), id));

/** What a guest sees: for metadata, the sitemap and other output that must be the same for everybody. */
export const getPublicDb = cache(async (): Promise<Db> => {
  // never at build time: there is no database then
  await connection();
  return guestDb();
});
