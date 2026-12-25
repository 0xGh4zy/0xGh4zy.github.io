// Page templates. Each function returns the HTML that goes inside <main>.
// Whitespace inside inline elements is kept as the original site had it
// (a newline renders as a space), so the layout is pixel-identical.

import { COFFEE_CUP } from "./layout.js";
import { esc, slugify as slug, xmlschema, ymd } from "../lib/util.js";

const langName = (l) => (l === "ar" ? "Arabic" : "English");
const dirOf = (l) => (l === "ar" ? "rtl" : "ltr");

// ── Partials

/** One row of an article list (home, archive, tag pages, related reading). */
export function postRow(p) {
  const text = `${p.title} ${p.description} ${p.tags.join(" ")} ${p.categories.join(" ")}`.replace(/\r?\n/g, "").toLowerCase();
  return `<li class="index-item" data-lang="${p.lang}" data-cats="${p.categories.join("|").toLowerCase()}" data-tags="${p.tags.join("|").toLowerCase().replace(/ /g, "")}" data-text="${esc(text)}">
  <span class="no" dir="ltr">№${p.number}
</span>
  <div class="body" lang="${p.lang}">
    <h3 dir="auto"><a href="${p.url}">${p.title}</a></h3>${p.description ? `<p class="desc" dir="auto">${p.description}</p>` : ""}
    <div class="meta" lang="en" dir="ltr">
      <span>${p.minutes}
 min read</span>${p.categories.length ? `<span>${p.categories.join(" / ")}</span>` : ""}${p.lang === "ar" ? "<span>Arabic</span>" : ""}
    </div>
  </div>
  <span class="side"><time datetime="${xmlschema(p.date)}">${ymd(p.date)}</time> <span class="arrow" aria-hidden="true">→</span></span>
</li>
`;
}

function portrait(site, build, { eager = false } = {}) {
  if (!build.hasPortrait) {
    return `<div class="portrait-missing" role="img" aria-label="Portrait frame (image not added yet)"><span class="pm-k">portrait.png</span><span dir="ltr">${site.portrait}</span></div>`;
  }
  const webp = site.portrait.replace(".png", ".webp").replace(".jpg", ".webp");
  return `<picture>${build.hasFile(webp) ? `<source srcset="${webp}" type="image/webp">` : ""}
  <img src="${site.portrait}" alt="Black-and-white photo of Youssef Wael (0xGh4zy)" width="900" height="1200"${eager ? ` fetchpriority="high"` : ` loading="lazy"`} decoding="async">
</picture>`;
}

const tocList = (items) =>
  `<ol>${items.map((h) => `\n  <li class="l${h.level}"><a href="#${h.id}" dir="auto">${h.text}</a></li>`).join("")}
</ol>
`;

/** Standard page frame: eyebrow, title, optional lede, then content. */
function pageFrame({ eyebrow, title, lede, compact = false }, content) {
  return `<div class="wrap">
  <header class="page-head${compact ? " compact" : ""}">${compact ? "" : `\n    <p class="eyebrow"><span>${eyebrow}</span></p>`}
    <h1>${title}</h1>${lede ? `\n    <p class="lede">${lede}</p>` : ""}
  </header>
${content}
</div>
`;
}

// ── Home

export function home(site, { posts, categories }, build) {
  const cats = [...categories].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const nAr = posts.filter((p) => p.lang === "ar").length;
  const chips = cats
    .map((c) => `<button class="chip" type="button" data-f="cat" data-v="${c.name.toLowerCase()}" aria-pressed="false">${c.name} <span class="n">${c.posts.length}</span></button>`)
    .join("");
  const langFilter = nAr > 0 && nAr < posts.length
    ? `
    <div class="f-row" role="group" aria-label="Language">
      <span class="f-k">Language</span>
      <div class="chips">
        <button class="chip" type="button" data-f="lang" data-v="" aria-pressed="true">All</button>
        <button class="chip" type="button" data-f="lang" data-v="en" aria-pressed="false">English</button>
        <button class="chip" type="button" data-f="lang" data-v="ar" aria-pressed="false">Arabic</button>
      </div>
    </div>`
    : "";
  const rows = posts.slice(0, site.homeLimit).map((p) => `\n      ${postRow(p)}`).join("");
  const more = posts.length > site.homeLimit
    ? `\n  <p style="margin-top:1.5rem"><a class="btn ghost" href="/archives/">All ${posts.length} articles →</a></p>`
    : "";
  return `
<section class="wrap hero" aria-labelledby="hero-name">
  <div class="hero-text">
    <p class="fieldlog">
      <span class="status">${COFFEE_CUP}status: brewing coffee</span>
    </p>

    <h1 class="hero-name" id="hero-name">
      <span class="hn-first">Youssef</span>
      <span class="hn-last"><em>Wael</em></span>
      <span class="hn-alias"><span class="redact" aria-hidden="true"></span><b>0x</b>Gh4zy</span>
    </h1>

    <p class="hero-role">Security Researcher · Bug Bounty Hunter</p>
    <p class="hero-lede">You found the hideout — a quiet corner of the web where I take applications apart to understand how they think. What I find gets written down here: writeups, research, notes, and the occasional half-finished idea.</p>
    <p class="hero-links"><a class="btn solid" href="#blog">To Blog ↓</a> <a class="btn ghost" href="/about/">About me →</a></p>
  </div>

  <figure class="hero-portrait">
    <div class="portrait-panel">${portrait(site, build, { eager: true })}</div>
    <p class="bubble" lang="en" dir="ltr">Don't Learn to Hack, but Hack&nbsp;to&nbsp;Learn.</p>
  </figure>
</section>

<section class="wrap section" id="blog" aria-labelledby="w-h">
  <header class="chapter"><span class="ch-no">01</span><h2 id="w-h">Blog</h2></header><div class="filters" data-filter-root>
    <div class="f-row">
      <label class="f-k" for="f-q">Search</label>
      <input id="f-q" type="search" dir="auto" autocomplete="off" data-f="q" placeholder="title, payload, technique…">
      <span class="f-count" aria-live="polite"><span data-f-count>${posts.length}</span> / ${posts.length}</span>
    </div>
    <div class="f-row" role="group" aria-label="Category">
      <span class="f-k">Category</span>
      <div class="chips">
        <button class="chip" type="button" data-f="cat" data-v="" aria-pressed="true">All</button>${chips}
      </div>
    </div>${langFilter}
  </div>
  <div data-filter-list>
    <ol class="index">${rows}
    </ol>
    <p class="empty" data-filter-empty hidden>Nothing found. Try another word.</p>
  </div>${more}
</section>
`;
}

// ── Article

export function post(site, p, posts) {
  const lang = p.lang;
  const updated = p.updated && ymd(p.updated) !== ymd(p.date)
    ? `\n        <div class="ui-iso"><dt>Updated</dt> <dd><time datetime="${xmlschema(p.updated)}" itemprop="dateModified">${ymd(p.updated)}</time></dd></div>`
    : "";
  const cover = p.image
    ? `
    <figure class="post-cover">
      <img src="${p.image.path}" alt="${esc(p.image.alt || p.title)}" fetchpriority="high" decoding="async"${p.image.width ? ` width="${p.image.width}" height="${p.image.height}"` : ""}>
    </figure>`
    : "";
  const showToc = p.toc.length > 2;
  const crumbs = p.categories
    .map((c) => `\n        <span aria-hidden="true">/</span><a href="/categories/${slug(c)}/" dir="ltr">${c}</a>`)
    .join("");
  const tags = p.tags.length
    ? `
          <div>
            <p class="tags-line"><span class="muted">Filed under</span>${p.tags.map((t) => `\n              <a href="/tags/${slug(t)}/">#${t.trim()}</a>`).join("")}
            </p>
          </div>
`
    : "";
  const social = site.social
    .map((s) =>
      s.copy
        ? `\n              <li><button type="button" data-copy="${s.copy}"><svg aria-hidden="true"><use href="#i-${s.icon}"/></svg>${s.name} <span class="mono muted">${s.copy}</span></button></li>`
        : `\n              <li><a href="${s.url}" rel="noopener"><svg aria-hidden="true"><use href="#i-${s.icon}"/></svg>${s.name}</a></li>`
    )
    .join("");
  // "Previous" is the older article, "Next" the newer one.
  const pager = p.older || p.newer
    ? `
          <nav class="pager" aria-label="Previous and next articles">${p.older ? `\n            <a class="prev" href="${p.older.url}" rel="prev"><span class="k">← Previous case</span><span class="ttl" dir="auto" lang="${p.older.lang}">${p.older.title}</span></a>` : ""}${p.newer ? `\n            <a class="next" href="${p.newer.url}" rel="next"><span class="k">Next case →</span><span class="ttl" dir="auto" lang="${p.newer.lang}">${p.newer.title}</span></a>` : ""}
          </nav>`
    : "";

  // Related: other posts sharing a tag (2 points each) or category (1 point), best first.
  const related = posts
    .filter((o) => o !== p)
    .map((o) => ({
      o,
      score: 2 * o.tags.filter((t) => p.tags.includes(t)).length + o.categories.filter((c) => p.categories.includes(c)).length,
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || (a.o.url < b.o.url ? -1 : a.o.url > b.o.url ? 1 : 0))
    .slice(0, 3);
  const relatedHtml = related.length
    ? `
          <section class="related" aria-labelledby="rel-h">
            <h2 id="rel-h">Related reading</h2>
            <ol class="index">${related.map((r) => postRow(r.o)).join("")}
            </ol>
          </section>`
    : "";

  return `
<div class="wrap">
  <article class="post" lang="${lang}" dir="${dirOf(lang)}" itemscope itemtype="https://schema.org/BlogPosting">
    <header class="post-head">
      <div class="crumbs" dir="ltr">
        <span class="case ui-iso">Case file №${p.number}
</span><span aria-hidden="true">/</span>
        <a href="/#blog">Blog</a>${crumbs}
      </div>
      <h1 dir="auto" itemprop="headline">${p.title}</h1>${p.description ? `\n      <p class="dek" dir="auto" itemprop="description">${p.description}</p>` : ""}
      <dl class="post-meta" dir="ltr">
        <div class="ui-iso"><span class="lang-label" data-lang="${lang}">${langName(lang)}</span>
</div>
        <div class="ui-iso"><dt>Published</dt> <dd><time datetime="${xmlschema(p.date)}" itemprop="datePublished">${ymd(p.date)}</time></dd></div>${updated}
        <div><dd class="ui-iso">${p.minutes}
 min read</dd></div>
      </dl>
    </header>${cover}

    <div class="reader">
      <div>${showToc ? `
        <details class="toc-inline">
          <summary>Contents</summary>
          <nav class="toc" aria-label="Table of contents">${tocList(p.toc)}</nav>
        </details>` : ""}

        <div class="prose" itemprop="articleBody">
${p.content}
        </div>

        <footer class="post-end">
          <p class="signoff"><span>EOF</span></p>${tags}
          <div class="reach">
            <p>Questions, corrections, or a better payload? Reach me on</p>
            <ul class="social">${social}
            </ul>
          </div>${pager}${relatedHtml}
        </footer>
      </div>${showToc ? `
      <aside class="toc-aside">
        <nav class="toc" aria-labelledby="toc-h">
          <h2 id="toc-h">Contents</h2>
          ${tocList(p.toc)}
        </nav>
      </aside>` : ""}
    </div>
  </article>
</div>
`;
}

// ── About

export function about(site, build) {
  const interests = site.interests.join(`<span class="sep" aria-hidden="true"> · </span>`);
  const orgs = site.researchOrgs.length
    ? `
<section class="orgs-band" id="research-across" aria-labelledby="ra-h">
  <h2 id="ra-h" class="orgs-title">Companies I've Hacked</h2>
  <ul class="orgs">${site.researchOrgs
    .map(
      (o, i) => `
    <li>
      <button class="org" type="button" aria-describedby="org-tip-${i + 1}">
        <img src="${o.logo}" alt="${o.name} logo" loading="lazy" decoding="async">
        <span class="org-tip" role="tooltip" id="org-tip-${i + 1}">${o.name}</span>
      </button>
    </li>`
    )
    .join("")}
  </ul>
  <p class="orgs-note">Independent security research.</p>
</section>
`
    : "";
  const find = site.social
    .map((s) =>
      s.copy
        ? `\n    <li><button type="button" data-copy="${s.copy}"><svg aria-hidden="true"><use href="#i-${s.icon}"/></svg><span class="fl-name">${s.name}</span><span class="fl-handle">${s.copy} · copy</span></button></li>`
        : `\n    <li><a href="${s.url}" rel="${s.rel ? `${s.rel} ` : ""}noopener"><svg aria-hidden="true"><use href="#i-${s.icon}"/></svg><span class="fl-name">${s.name}</span><span class="fl-handle">${s.url.replace(/https:\/\//g, "").replace(/www\./g, "")}</span></a></li>`
    )
    .join("");
  return pageFrame(
      { title: "About", compact: true },
      `<div class="about-grid">
  <div class="about-main">
    <p class="about-intro">Hi, I'm Youssef Wael — 0xGh4zy. I'm a security researcher and bug bounty hunter who likes figuring out how web applications really work and where they quietly break. When I find something worth explaining, I write it up here, usually with a cup of coffee nearby.</p>

    <dl class="facts">
      <div><dt>Education</dt><dd>Computer Science — FCIS, Ain Shams University</dd></div>
      <div><dt>Interests</dt><dd>${interests}</dd></div>
      <div><dt>Completed</dt><dd><a href="https://academy.hackthebox.com/achievement/1697759/path/17" rel="noopener" class="ext">Hack The Box Academy — Web Penetration Tester path</a></dd></div>
    </dl>
  </div>

  <aside class="about-side">
    <figure class="about-portrait">
      ${portrait(site, build)}
      <figcaption>0xGh4zy</figcaption>
    </figure>
  </aside>
</div>

${orgs}

<section class="about-block find-me" aria-labelledby="ab-find">
  <h2 id="ab-find">Find me around</h2>
  <ul class="find-links">${find}
  </ul>
</section>
`
    );
}

// ── Lists

export function archives(posts) {
  const years = new Map();
  for (const p of posts) {
    if (!years.has(p.date.year)) years.set(p.date.year, []);
    years.get(p.date.year).push(p);
  }
  const body = [...years]
    .map(([y, ps]) => `
<h2 class="year-mark">${y}</h2>
<ol class="index">${ps.map((p) => `\n  ${postRow(p)}`).join("")}
</ol>`)
    .join("");
  return pageFrame(
    { eyebrow: "/archives · ls -la", title: "Archive", lede: "Every article, in order of publication. Press / to search all of it." },
    body
  );
}

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

export function categoriesPage(categories) {
  const cats = [...categories].sort(byName);
  const cloud = cats.map((c) => `<a class="chip" href="${c.url}">${c.name} <span class="n">${c.posts.length}</span></a>`).join("");
  const groups = cats
    .map((c) => `
<section class="term-group" id="${c.slug}">
  <h2 class="year-mark" style="font-size:var(--fs-3)"><a href="${c.url}" style="text-decoration:none;color:inherit">${c.name}</a></h2>
  <ol class="index">${c.posts.map(postRow).join("")}</ol>
</section>`)
    .join("");
  return pageFrame({ eyebrow: "/categories", title: "Categories" }, `<div class="term-cloud" style="margin-bottom:3rem">${cloud}
</div>${groups}`);
}

export function tagsPage(tags) {
  const cloud = [...tags].sort(byName).map((t) => `<a class="chip" href="${t.url}">#${t.name} <span class="n">${t.posts.length}</span></a>`).join("");
  return pageFrame({ eyebrow: "/tags", title: "Tags" }, `<div class="term-cloud">${cloud}
</div>
`);
}

/** /tags/<name>/ and /categories/<name>/ */
export function termPage(group, kind) {
  const isTag = kind === "tag";
  return `<div class="wrap">
  <header class="page-head">
    <p class="eyebrow"><a href="${isTag ? "/tags/" : "/categories/"}">${isTag ? "Tags" : "Categories"}</a><span aria-hidden="true">·</span><span>${group.posts.length} articles</span></p>
    <h1 dir="auto">${isTag ? "#" : ""}${group.name}</h1>
  </header>
  <ol class="index">${group.posts.map((p) => `\n    ${postRow(p)}`).join("")}
  </ol>
</div>
`;
}

export function random(posts) {
  return pageFrame(
    { eyebrow: "/random · rolling the dice", title: "Random article" },
    `<div data-random-list>
  <p class="lede muted">Rolling…</p>
  <ul class="ledger">${posts.map((p) => `\n    <li><span class="l-name" dir="auto"><a href="${p.url}" data-random-target>${p.title}</a></span></li>`).join("")}
  </ul>
</div>
`
  );
}

export function backroom() {
  return pageFrame(
    {
      eyebrow: "/backroom · Disallow: /backroom/",
      title: "The Backroom",
      lede: "You read robots.txt, didn't you? Good. That's exactly the instinct.",
    },
    `<div class="prose">
  <div class="" lang="en">
    <p>The first rule of recon: the things people try to hide are usually the things worth looking at. A <code dir="ltr">Disallow:</code> line doesn't protect anything — it's a signpost.</p>
    <p>Since you made it here, a few more secrets of the hideout:</p>
    <ul>
      <li>Press <kbd>?</kbd> anywhere for keyboard shortcuts.</li>
      <li>The bug in the footer talks if you poke it.</li>
      <li>Some old cheat codes still work here.</li>
      <li>Type <code dir="ltr">whoami</code> on any page. Nowhere in particular — just type it.</li>
    </ul>
    <p>Now find me on <a href="https://github.com/0xGh4zy">GitHub</a> and tell me how you got in.</p>
  </div>
</div>
`
  );
}

export function notFound() {
  return `<div class="wrap e404">
  <p class="code" aria-hidden="true">4<span class="zero">0</span>4</p>
  <h1 class="page-head" style="padding:0"><span style="font-family:var(--f-display);font-size:var(--fs-3);font-weight:400;line-height:1.1">This endpoint returned nothing.</span></h1>
  <figure class="code-block code-http-response resp" dir="ltr" data-lang="http">
    <figcaption class="code-head"><span class="code-lang">http · response</span></figcaption>
    <pre tabindex="0"><code><span class="kd">HTTP/1.1</span> <span class="m">404</span> <span class="nc">Not Found</span>
<span class="na">Server</span>: hideout
<span class="na">X-Hint</span>: try the search, or roll the dice
<span class="na">Content-Length</span>: 0</code></pre>
  </figure>
  <p class="lede">The page you requested doesn't exist — or it's very well hidden. Fuzzing won't help this time, but these might:</p>
  <p class="chips">
    <a class="btn solid" href="/">Home</a>
    <button class="btn" type="button" data-open="search"><svg aria-hidden="true"><use href="#i-search"/></svg>Search</button>
    <a class="btn ghost" href="/random/"><svg aria-hidden="true"><use href="#i-dice"/></svg>Random article</a>
  </p>
</div>
`;
}
