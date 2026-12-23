/** Only same-site relative paths (never protocol-relative or absolute URLs); strips a locale prefix. */
export function safeNext(next: string | null, fallback: string) {
  // the check comes after stripping: "/az//evil.example" must not turn into "//evil.example"
  const path = next?.replace(/^\/(az|ru|en)(?=\/|$|\?)/, "").replace(/^(?=\?|$)/, "/");
  return path && next?.startsWith("/") && /^\/(?![/\\])[^\s\\]*$/.test(path) ? path : fallback;
}
