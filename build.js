// Builds the whole site into dist/.
//
//   npm run build          → dist/ ready to upload anywhere that serves files
//   npm run dev            → same, plus a local server that rebuilds on save
//
// Inputs:  posts/*.md, site.config.js, templates/, styles/, assets/, static/
// Output:  dist/

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";
import { loadPosts, groupBy } from "./lib/content.js";
import { absoluteUrl } from "./lib/seo.js";
import { dateInZone, xmlschema, ymd, stripHtml, normalizeWhitespace } from "./lib/util.js";
import { layout } from "./templates/layout.js";
import * as T from "./templates/pages.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

const xmlEscape = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function copyDir(from, to, skip = () => false) {
  if (!fs.existsSync(from)) return;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    if (skip(src)) continue;
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest, skip);
    else {
      fs.mkdirSync(to, { recursive: true });
      fs.copyFileSync(src, dest);
    }
  }
}

/**
 * Build the site. Options:
 *   out        output folder (default dist/)
 *   devScript  extra HTML for <head> (the dev server's live reload)
 */
export async function build({ out = path.join(ROOT, "dist"), devScript = "" } = {}) {
  const started = Date.now();
  // Fresh import each time so `npm run dev` picks up config edits.
  const site = (await import(`./site.config.js?t=${started}`)).default;

  const nowInstant = new Date();
  const build = {
    now: dateInZone(nowInstant, site.timezone),
    version: Math.floor(nowInstant.getTime() / 1000), // cache-buster for CSS/JS
    devScript,
    hasFile: (p) => fs.existsSync(path.join(ROOT, p)),
  };
  build.hasPortrait = build.hasFile(site.portrait);

  const posts = loadPosts(site, ROOT);
  const tags = groupBy(posts, "tags", "/tags/");
  const categories = groupBy(posts, "categories", "/categories/");

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  // ── Static files
  copyDir(path.join(ROOT, "assets"), path.join(out, "assets"));
  copyDir(path.join(ROOT, "static"), out);

  // ── Stylesheet
  const css = sass.compile(path.join(ROOT, "styles", "main.scss"), { style: "compressed", quietDeps: true });
  fs.mkdirSync(path.join(out, "assets", "css"), { recursive: true });
  fs.writeFileSync(path.join(out, "assets", "css", "main.css"), css.css);

  // ── Pages
  // sitemap/search: listed in the site's sitemap and search index.
  const pages = [];
  const write = (url, html) => {
    const file = url.endsWith("/") ? path.join(out, url, "index.html") : path.join(out, url);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
  };
  const page = (meta, content) => {
    write(meta.url, layout(site, { ...meta, content }, build));
    if (!meta.noindex && !meta.post) pages.push(meta);
  };

  for (const p of posts) {
    page(
      { title: p.title, description: p.description, url: p.url, lang: p.lang, bodyClass: "post", post: p, image: p.image },
      T.post(site, p, posts)
    );
  }

  const home = {
    title: "The Researcher's Hideout",
    description: "Youssef Wael (0xGh4zy) — security researcher and bug bounty hunter. Web security writeups, vulnerability research, CTF notes and a knowledge garden, in Arabic and English.",
    url: "/", bodyClass: "home", order: "index",
  };
  page(home, T.home(site, { posts, categories }, build));
  page({ title: "About", url: "/about/", bodyClass: "page", order: "about",
    description: "Youssef Wael (0xGh4zy) — security researcher and bug bounty hunter, computer science student at FCIS, Ain Shams University." },
    T.about(site, build));
  page({ title: "Archive", url: "/archives/", bodyClass: "page", order: "archives", description: "The complete archive of 0xGh4zy's articles.",
    lede: "Every article, in order of publication. Press / to search all of it." }, T.archives(posts));
  page({ title: "Categories", url: "/categories/", bodyClass: "page", order: "categories", description: "Articles by category." },
    T.categoriesPage(categories));
  page({ title: "Tags", url: "/tags/", bodyClass: "page", order: "tags", description: "Articles by tag." }, T.tagsPage(tags));
  page({ title: "Random article", url: "/random/", bodyClass: "page", noindex: true, description: "Takes you to a random article." },
    T.random(posts));
  page({ title: "The Backroom", url: "/backroom/", bodyClass: "page", noindex: true, description: "You weren't supposed to find this. Well done." },
    T.backroom());
  page({ title: "404 — Not found", url: "/404.html", bodyClass: "e404-page", noindex: true }, T.notFound());

  // Standalone pages in name order, then the tag and category pages.
  pages.sort((a, b) => (a.order < b.order ? -1 : 1));
  for (const t of tags) page({ title: t.name, url: t.url, bodyClass: "tag" }, T.termPage(t, "tag"));
  for (const c of categories) page({ title: c.name, url: c.url, bodyClass: "category" }, T.termPage(c, "category"));

  // ── search.json (the site search and home filters read this)
  const entries = [
    ...posts.map((p) => ({
      t: p.title, u: p.url, k: "writeup", l: p.lang, d: ymd(p.date), s: p.description,
      g: [...p.tags, ...p.categories].join(" "), c: normalizeWhitespace(stripHtml(p.content)),
    })),
    ...pages.map((p) => ({ t: p.title, u: p.url, k: "page", l: "en", d: "", s: p.lede || p.description || "", g: "", c: "" })),
  ];
  write("/search.json", `[\n${entries.map((e) => `  ${JSON.stringify(e)}`).join(",\n")}\n]\n`);

  // ── feed.xml (Atom, newest 30 articles, full content)
  const abs = (p) => absoluteUrl(site, p);
  const feedEntries = posts.slice(0, 30).map((p) => {
    const body = p.content.replaceAll('src="/', `src="${site.url}/`).replaceAll('href="/', `href="${site.url}/`);
    const content = p.lang === "ar" ? `<div dir="rtl" lang="ar">${body}</div>` : body;
    return `
  <entry xml:lang="${p.lang}">
    <title type="html">${xmlEscape(p.title)}</title>
    <link rel="alternate" type="text/html" hreflang="${p.lang}" href="${abs(p.url)}"/>
    <id>${abs(p.url)}</id>
    <published>${xmlschema(p.date)}</published>
    <updated>${xmlschema(p.updated || p.date)}</updated>
    <author><name>${site.author.name}</name></author>${p.description ? `
    <summary type="html">${xmlEscape(p.description.trim())}</summary>` : ""}${p.categories.map((c) => `
    <category term="${xmlEscape(c)}"/>`).join("")}${p.tags.map((t) => `
    <category term="${xmlEscape(t.trim())}"/>`).join("")}
    <content type="html" xml:base="${abs(p.url)}">${xmlEscape(content)}</content>
  </entry>`;
  });
  write("/feed.xml", `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${site.lang}">
  <id>${abs("/")}</id>
  <title>${site.title}</title>
  <subtitle>${xmlEscape(site.description.trim())}</subtitle>
  <updated>${xmlschema(build.now)}</updated>
  <author><name>${site.author.name}</name><uri>${abs("/about/")}</uri></author>
  <link rel="self" type="application/atom+xml" href="${abs("/feed.xml")}"/>
  <link rel="alternate" type="text/html" hreflang="${site.lang}" href="${abs("/")}"/>
  <icon>${abs("/assets/img/favicons/favicon-96x96.png")}</icon>
  <rights>© ${build.now.year} ${site.author.name}</rights>${feedEntries.join("")}
</feed>
`);

  // ── sitemap.xml and robots.txt
  const urls = [
    ...[...posts].reverse().map((p) => `<url>\n<loc>${abs(p.url)}</loc>\n<lastmod>${xmlschema(p.updated || p.date)}</lastmod>\n</url>`),
    ...pages.map((p) => `<url>\n<loc>${abs(p.url)}</loc>\n</url>`),
  ];
  write("/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd" xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`);
  write("/robots.txt", `User-agent: *\nDisallow: /backroom/\n\nSitemap: ${abs("/sitemap.xml")}\n`);

  return { out, posts: posts.length, pages: pages.length, ms: Date.now() - started };
}

// Live reload for `npm run dev` only (never in a normal build).
const DEV_RELOAD = `\n  <script>new EventSource("/__reload").onmessage=function(){location.reload()}</script>`;

// `node build.js`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build({ devScript: process.env.HIDEOUT_DEV ? DEV_RELOAD : "" })
    .then((r) => console.log(`Built ${r.posts} posts and ${r.pages} pages into ${path.relative(ROOT, r.out) || "."}/ in ${r.ms} ms`))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
