export const ERROR_CODES = [
  "BAD_CREDENTIALS", "EMAIL_TAKEN", "BLOCKED", "FORBIDDEN", "LOGIN_REQUIRED", "NOT_FOUND", "INVALID", "RATE_LIMIT",
  "CATEGORY_IN_USE", "SLUG_TAKEN", "LINK", "PLACE", "PHOTO", "VIDEO", "STORAGE_FULL", "LIMIT", "NETWORK", "UNKNOWN",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** An error with a text for the visitor in messages/*.json → Errors. Thrown on the server and again in the browser. */
export class AppError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}
