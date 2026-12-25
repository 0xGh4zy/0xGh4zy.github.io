// Small helpers shared by the build and the templates.

/** Escape text for HTML content or a double-quoted attribute. */
export const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Escape like `esc`, but leave existing entities (&amp; &#39; …) alone. */
export const escOnce = (s = "") =>
  String(s)
    .replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** "Web Penetration Tester Path" → "web-penetration-tester-path" (used for tag/category URLs). */
export const slugify = (s) =>
  String(s).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase();

// ASCII whitespace only (like Ruby/Liquid), so Arabic text and &nbsp; are untouched.
const WS = /[ \t\r\n\f\v]+/g;
export const normalizeWhitespace = (s) => String(s).replace(WS, " ").trim();
export const countWords = (s) => String(s).split(WS).filter(Boolean).length;

/** Remove tags (and script/style/comments) from HTML, keeping entities as they are. */
export const stripHtml = (html) =>
  String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[\s\S]*?>/g, "");

/** Minutes to read: words / 200, at least 1. */
export const readingTime = (html) => Math.max(1, Math.floor(countWords(stripHtml(html)) / 200));

/** Curly quotes and dashes for plain text (titles and descriptions in meta tags). */
export const smartify = (s = "") =>
  String(s)
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/\.\.\./g, "…")
    .replace(/(^|[\s([{“‘—–-])'/g, "$1‘")
    .replace(/'/g, "’")
    .replace(/(^|[\s([{‘—–-])"/g, "$1“")
    .replace(/"/g, "”");

// ── Dates
// Kept as wall-clock time + the UTC offset they were written with, so output
// matches what the author typed ("2026-05-03 00:00:00 +0200").

const pad = (n, w = 2) => String(n).padStart(w, "0");

/** UTC offset ("+02:00") of `timezone` at the given instant. */
function offsetAt(timezone, instant) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "longOffset" })
    .formatToParts(instant)
    .find((p) => p.type === "timeZoneName").value; // "GMT+02:00" or "GMT"
  return name === "GMT" ? "+00:00" : name.slice(3);
}

/** A moment in `timezone`, as a date object. */
export function dateInZone(instant, timezone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(instant).map((p) => [p.type, p.value])
  );
  return {
    year: +parts.year, month: +parts.month, day: +parts.day,
    hour: +parts.hour, minute: +parts.minute, second: +parts.second,
    offset: offsetAt(timezone, instant),
  };
}

/**
 * Parse "2026-05-03", "2026-05-03 14:00", "2026-05-03 14:00:00 +0200",
 * "2026-05-03T14:00:00+02:00" … Dates without an offset use `timezone`.
 */
export function parseDate(value, timezone) {
  if (value instanceof Date) return dateInZone(value, timezone);
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(
    String(value).trim()
  );
  if (!m) throw new Error(`Unrecognised date: ${value}`);
  const d = { year: +m[1], month: +m[2], day: +m[3], hour: +(m[4] || 0), minute: +(m[5] || 0), second: +(m[6] || 0) };
  if (m[7]) {
    d.offset = m[7] === "Z" ? "+00:00" : m[7].includes(":") ? m[7] : `${m[7].slice(0, 3)}:${m[7].slice(3)}`;
  } else {
    // Wall-clock time in the site's zone: find that zone's offset then.
    const guess = Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute, d.second);
    d.offset = offsetAt(timezone, new Date(guess));
  }
  return d;
}

/** 2026-05-03T00:00:00+02:00 */
export const xmlschema = (d) =>
  `${d.year}-${pad(d.month)}-${pad(d.day)}T${pad(d.hour)}:${pad(d.minute)}:${pad(d.second)}${d.offset}`;
/** 2026-05-03 */
export const ymd = (d) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
/** Milliseconds since epoch, for sorting. */
export const epoch = (d) => {
  const sign = d.offset[0] === "-" ? -1 : 1;
  const [oh, om] = d.offset.slice(1).split(":").map(Number);
  return Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute, d.second) - sign * (oh * 60 + om) * 60000;
};
