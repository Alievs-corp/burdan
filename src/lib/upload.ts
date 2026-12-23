import { AppError, ERROR_CODES } from "./errors";
import { shrinkPhoto } from "./photo-file";

/** Sends a file to the server and returns its address (/api/files/…). The file type is checked again on the server. */
export async function upload(file: Blob): Promise<string> {
  const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file }).catch(() => {
    throw new AppError("NETWORK");
  });
  const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (res.ok && body?.url) return body.url;
  throw new AppError(ERROR_CODES.find((c) => c === body?.error) ?? (res.status === 413 ? "STORAGE_FULL" : "UNKNOWN"));
}

/** A photo picked by the visitor, made smaller first. Throws AppError("PHOTO") when it is not a picture. */
export async function uploadPhoto(file: File): Promise<string> {
  const small = await shrinkPhoto(file).catch(() => {
    throw new AppError("PHOTO");
  });
  return upload(small);
}
