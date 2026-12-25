// <title>, description, canonical URL, Open Graph / Twitter cards and
// JSON-LD structured data for every page.

import { esc, escOnce, smartify, normalizeWhitespace, stripHtml, xmlschema } from "./util.js";

/** Absolute URL for a site path (host lowercased, as browsers and crawlers see it). */
export const absoluteUrl = (site, p) => {
  const u = new URL(site.url);
  return `${u.protocol}//${u.host.toLowerCase()}${p}`;
};

/**
 * page: { title, description?, url, lang?, post? , image? }
 *   post  — the post object for article pages
 *   image — { path, alt? } social preview image
 */
export function seoTags(site, page) {
  const title = smartify(page.title || site.title);
  const fullTitle = page.title && page.title !== site.title ? `${title} | ${site.title}` : title;
  const description = normalizeWhitespace(stripHtml(smartify(page.description || site.description)));
  const canonical = absoluteUrl(site, page.url);
  const locale = (page.lang || site.lang).replace(/-/g, "_");
  const post = page.post;
  const image = page.image ? { url: absoluteUrl(site, page.image.path), alt: page.image.alt } : null;
  const isHomeOrAbout = /^\/(about\/)?(index\.html)?$/.test(page.url);

  const lines = [
    `<title>${esc(fullTitle)}</title>`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta name="author" content="${esc(site.author.name)}" />`,
    `<meta property="og:locale" content="${esc(locale)}" />`,
    `<meta name="description" content="${escOnce(description)}" />`,
    `<meta name="twitter:description" property="og:description" content="${escOnce(description)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:site_name" content="${esc(site.title)}" />`,
  ];
  if (image) {
    lines.push(`<meta property="og:image" content="${image.url}" />`);
    if (image.alt) lines.push(`<meta property="og:image:alt" content="${esc(image.alt)}" />`);
  }
  lines.push(`<meta property="og:type" content="${post ? "article" : "website"}" />`);
  if (post) {
    lines.push(`<meta property="article:published_time" content="${xmlschema(post.date)}" />`);
    lines.push(`<meta property="article:modified_time" content="${xmlschema(post.updated || post.date)}" />`);
  }
  lines.push(`<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`);
  if (image) {
    lines.push(`<meta name="twitter:image" content="${image.url}" />`);
    if (image.alt) lines.push(`<meta name="twitter:image:alt" content="${esc(image.alt)}" />`);
  }
  lines.push(`<meta name="twitter:title" content="${esc(title)}" />`);

  // JSON-LD: keys in alphabetical order after @context/@type.
  const ld = {
    author: { "@type": "Person", name: site.author.name, url: site.author.url },
    description,
    headline: title,
    url: canonical,
  };
  if (post) {
    ld.dateModified = xmlschema(post.updated || post.date);
    ld.datePublished = xmlschema(post.date);
    ld.mainEntityOfPage = { "@type": "WebPage", "@id": canonical };
  }
  if (image) ld.image = image.alt ? { alt: image.alt, url: image.url, "@type": "imageObject" } : image.url;
  if (isHomeOrAbout && !post) {
    ld.name = site.author.name;
    ld.sameAs = site.sameAs;
  }
  const type = post ? "BlogPosting" : isHomeOrAbout ? "WebSite" : "WebPage";
  const json = { "@context": "https://schema.org", "@type": type };
  for (const k of Object.keys(ld).sort()) json[k] = ld[k];
  lines.push(`<script type="application/ld+json">\n${JSON.stringify(json).replace(/<\//g, "<\\/")}</script>`);

  return lines.join("\n");
}
