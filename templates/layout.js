// The frame around every page: <head>, site header, footer and dialogs.

import fs from "node:fs";
import { seoTags, absoluteUrl } from "../lib/seo.js";
import { xmlschema } from "../lib/util.js";

const snippet = (name) => fs.readFileSync(new URL(`./snippets/${name}`, import.meta.url), "utf8");
const ICONS = snippet("icons.html").replace(/\n$/, "");
const MASCOT = snippet("mascot.html").replace(/\n$/, "");
/** Coffee cup SVG (ends with a newline on purpose: it renders as a space before the text after it). */
export const COFFEE_CUP = snippet("coffee-cup.html");

function head(site, page, build) {
  const lang = page.lang || site.lang;
  const post = page.post;
  // Pages without their own image share the portrait as their preview image.
  const portraitImage = !page.image && build.hasPortrait ? absoluteUrl(site, site.portrait) : null;
  let extra = "";
  if (portraitImage) extra += `\n  <meta property="og:image" content="${portraitImage}">`;
  extra += `<meta property="og:locale:alternate" content="${lang === "ar" ? "en_US" : "ar_EG"}">`;
  if (post) {
    extra += `\n  <meta property="article:published_time" content="${xmlschema(post.date)}">`;
    if (post.updated) extra += `<meta property="article:modified_time" content="${xmlschema(post.updated)}">`;
    extra += post.tags.map((t) => `<meta property="article:tag" content="${t}">`).join("");
  }
  const v = build.version;
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script>(function(){var d=document.documentElement;try{var t=localStorage.getItem("hideout:theme");if(!t)t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";d.dataset.theme=t;d.dataset.sound=localStorage.getItem("hideout:sound")==="on"?"on":"off";}catch(e){}d.classList.add("js");})();</script>
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" content="#0b0b0b" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#f4f3ef" media="(prefers-color-scheme: light)">${page.noindex ? `\n  <meta name="robots" content="noindex, nofollow">` : ""}
${seoTags(site, page)}
${extra}

  <link rel="me" href="https://github.com/0xGh4zy">
  <link rel="icon" href="/assets/img/favicons/favicon.ico" sizes="any">
  <link rel="icon" href="/assets/img/favicons/favicon-96x96.png" type="image/png" sizes="96x96">
  <link rel="apple-touch-icon" href="/assets/img/favicons/apple-touch-icon.png">
  <link rel="manifest" href="/assets/img/favicons/site.webmanifest">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&family=Instrument+Serif:ital@0;1&display=swap">
  <link rel="stylesheet" href="/assets/css/main.css?v=${v}">
  <script src="/assets/js/main.js?v=${v}" defer></script>${build.devScript || ""}
</head>`;
}

function header(site, page) {
  const items = site.nav
    .map((item) => {
      const active = item.url === "/" ? page.url === "/" : page.url.includes(item.url);
      return `\n        <li><a href="${item.url}"${active ? ` aria-current="page"` : ""}>${item.label}</a></li>`;
    })
    .join("");
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-head">
  <div class="wrap head-row">
    <a class="brand" href="/" aria-label="0xGh4zy — home">
      <span class="mark" aria-hidden="true"><i></i></span>
      <span class="brand-name">0xGh4zy</span>
    </a>

    <nav class="nav-primary" aria-label="Main">
      <ul>${items}
      </ul>
    </nav>

    <div class="head-tools">
      <button class="tool sound-btn" type="button" data-action="sound" aria-pressed="false" aria-label="Bug sounds" title="Bug sounds: off">
        <svg class="i-snd-on" aria-hidden="true"><use href="#i-sound-on"/></svg><svg class="i-snd-off" aria-hidden="true"><use href="#i-sound-off"/></svg>
      </button>
      <button class="tool theme-btn" type="button" data-action="theme" aria-label="Switch light / dark" title="Switch light / dark">
        <svg class="i-sun" aria-hidden="true"><use href="#i-sun"/></svg><svg class="i-moon" aria-hidden="true"><use href="#i-moon"/></svg>
      </button>
    </div>
  </div>${page.post ? `\n  <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Reading progress"></div>` : ""}
</header>`;
}

function footer(site, build) {
  const socialLinks = site.social
    .filter((s) => !s.copy)
    .map((s) => `\n        <a href="${s.url}" rel="${s.rel ? `${s.rel} ` : ""}noopener">${s.name}</a>`)
    .join("");
  return `<footer class="site-foot">
${MASCOT}
  </button>
  <div class="wrap">
    <div class="foot-row">
      <p class="foot-motto" lang="en" dir="ltr">Don't Learn to Hack, but Hack to Learn.</p>
      <nav class="foot-links" aria-label="Footer">
        <a href="/">Home</a>
        <a href="/about/">About</a>
        <a href="/archives/">Archive</a>${socialLinks}
      </nav>
    </div>
    <div class="foot-base">
      <span>© ${build.now.year} Youssef Wael · 0xGh4zy</span>
      <span class="coffee-line">${COFFEE_CUP}Most discoveries start with a question and a cup of coffee.</span>
      <span>Press <kbd>?</kbd> for shortcuts</span>
    </div>
  </div>
</footer>
<dialog class="search-dlg" id="dlg-search" aria-labelledby="search-h">
  <h2 id="search-h" class="sr-only">Search</h2>
  <div class="search-field">
    <svg aria-hidden="true"><use href="#i-search"/></svg>
    <input id="search-input" type="search" autocomplete="off" spellcheck="false" dir="auto"
      role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list"
      placeholder="Search articles, notes, tags…" aria-label="Search articles, notes, tags…">
    <button class="tool" type="button" data-close aria-label="Close"><kbd>Esc</kbd></button>
  </div>
  <p class="search-hint">Arabic and English both work. ↑ ↓ to move, Enter to open.</p>
  <ul class="search-results" id="search-results" role="listbox" aria-label="Results"></ul>
  <p class="sr-only" aria-live="polite" id="search-status"></p>
</dialog>
<dialog class="kb-dlg" id="dlg-keys" aria-labelledby="kb-h">
  <h2 id="kb-h">Keyboard shortcuts</h2>
  <dl>
    <dt><kbd>/</kbd> <kbd>Ctrl</kbd>+<kbd>K</kbd></dt><dd>Search</dd>
    <dt><kbd>t</kbd></dt><dd>Toggle theme</dd>
    <dt><kbd>g</kbd> then <kbd>h</kbd> / <kbd>a</kbd></dt><dd>Go home / about</dd>
    <dt><kbd>m</kbd></dt><dd>Bug sounds on / off</dd>
    <dt><kbd>x</kbd></dt><dd>Random article</dd>
    <dt><kbd>?</kbd></dt><dd>This panel</dd>
  </dl>
  <form method="dialog" style="margin-top:1.5rem"><button class="btn ghost">Close</button></form>
</dialog>
<dialog class="lightbox" id="dlg-img" aria-label="Image"><img src="data:," alt=""></dialog>
<div class="toast" role="status" aria-live="polite"></div>
`;
}

/**
 * Wrap page content in the full HTML document.
 * page: { title, description, url, lang, bodyClass, noindex, post?, image?, content }
 */
export function layout(site, page, build) {
  return `<!doctype html><html lang="en" dir="ltr" data-theme="dark">
${head(site, page, build)}
<body class="${page.bodyClass}">
${ICONS}
${header(site, page)}
<main id="main" tabindex="-1">
${page.content}
</main>
${footer(site, build)}

<!--
   You're reading the source. Good instinct — recon first.
   There's a room on this site that isn't linked from anywhere.
   The crawlers were told to stay out of it.
-->
</body>
</html>
`;
}
