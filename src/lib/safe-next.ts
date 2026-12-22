// Stand-in origin for parsing: `next` must resolve to it, or it points elsewhere.
const BASE = "http://same-site.invalid";

/**
 * Only allow same-site relative paths as post-login destinations.
 *
 * Checks the path the way a browser reads it: URL parsing turns "\" into "/"
 * and drops tabs and newlines, so "/\evil.com" or "/<tab>/evil.com" would
 * otherwise leave the site. Returns the parsed path, never one starting "//".
 */
export function safeNext(next: unknown, fallback = "/"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  const path = url.pathname + url.search + url.hash;
  // "/.//evil.com" parses to the path "//evil.com", which is itself protocol-relative.
  return path.startsWith("//") ? fallback : path;
}
