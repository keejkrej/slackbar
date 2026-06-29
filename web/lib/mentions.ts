// @mention parsing shared by the composer (client) and the data layer (server).
const MENTION_RE = /(^|[^\w/])@([a-zA-Z0-9][\w-]*)/g;

/** Unique lowercased handles mentioned in a body (in order of appearance). */
export function parseMentions(body: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of body.matchAll(MENTION_RE)) {
    const h = m[2].toLowerCase();
    if (!seen.has(h)) {
      seen.add(h);
      out.push(h);
    }
  }
  return out;
}

/** Remove the given @handles from a body to form a clean instruction prompt. */
export function stripMentions(body: string, handles: string[]): string {
  let out = body;
  for (const h of handles) {
    out = out.replace(new RegExp(`(^|[^\\w/])@${h}\\b`, "gi"), "$1").trim();
  }
  return out.replace(/[ \t]{2,}/g, " ").trim();
}
