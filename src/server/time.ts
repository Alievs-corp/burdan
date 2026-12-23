/** Azerbaijan is UTC+4 all year; the site keeps wall-clock strings without a zone ("2026-12-18T17:17:18"). */
export const bakuNow = (now = Date.now()) => new Date(now + 4 * 3_600_000).toISOString().slice(0, 19);
