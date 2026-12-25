# 0xGh4zy — The Researcher's Hideout

Personal site of **Youssef Wael (0xGh4zy)** — Security Researcher · Bug Bounty Hunter.
*Don't Learn to Hack, but Hack to Learn.*

A hand-built static site: no framework, no theme. A small Node.js build
(`build.js`) turns Markdown articles into plain HTML, CSS and JS in `dist/`,
which can be hosted anywhere that serves files. GitHub Pages deploys it on
every push to `main` (`.github/workflows/pages-deploy.yml`).

```bash
npm install          # once (needs Node.js 20 or newer)
npm run dev          # http://127.0.0.1:4000 — rebuilds and reloads on save
npm run build        # production build into dist/
```

`npm run dev -- --host 0.0.0.0` makes the preview reachable from your phone on
the same Wi-Fi; `--port 8080` changes the port.

---

## Writing

### A new article

Create `posts/YYYY-MM-DD-slug.md`. The URL will be `/posts/slug/`.

```yaml
---
title: "SSRF in an image proxy"
description: "One sentence for cards, search and social previews."
date: 2027-01-20 14:00:00 +0200
updated: 2027-02-01          # optional; otherwise taken from git history
lang: ar                     # ar or en (default en) — controls direction & fonts
categories: [Bug Bounty]
tags: [ssrf, cloud]
image:
  path: /assets/img/posts/ssrf/cover.png
  alt: Cover image description
toc: true                    # optional, default true
---
```

Images go in `assets/img/posts/<slug>/` and are linked as
`![alt](/assets/img/posts/<slug>/01-name.png)`. Their width/height are filled
in automatically.

**Arabic articles:** set `lang: ar` and just write. Every paragraph, list,
table and heading picks its own direction automatically, and code, payloads,
URLs and paths stay LTR. Write payloads in their real order (`/flag.txt`,
`%3b`); inside `` `code` `` they display exactly as typed.

You can still wrap text in `<div dir="rtl" markdown="1"> … </div>`: Markdown
inside it is rendered, and the build never re-directs text inside an element
you gave a `dir`.

**Callouts:**

```markdown
> Something worth noticing.
{: .prompt-info }     <!-- also .prompt-tip / .prompt-warning / .prompt-danger -->
```

**Code blocks** get a label and a copy button automatically. Highlighted
languages: `bash`/`sh`/`shell`/`zsh`, `sql`, `html`/`xml`, `http` (others are
shown as plain code). Plain ` ``` ` blocks that start with `GET /… HTTP/1.1` or
`HTTP/1.1 200` are detected and highlighted as HTTP. ` ```bash ` blocks are
labelled *terminal*; short plain blocks are labelled *payload*.

### Pages and settings

| What | Where to edit |
| --- | --- |
| Name, description, URL, social links, interests, "Companies I've Hacked" | `site.config.js` |
| Articles shown on Home before linking to the archive | `homeLimit` in `site.config.js` |
| Home, About, archive, tags, 404 … | `templates/pages.js` |
| Page frame: `<head>`, header, footer, dialogs | `templates/layout.js` |
| Icons, footer bug, coffee cup (SVG) | `templates/snippets/` |
| Styles (`_tokens.scss` holds the palette and type scale) | `styles/` |
| Site behaviour (search, theme, shortcuts, the bug) | `assets/js/main.js` |

Files in `static/` are copied to the site root as they are; everything in
`assets/` is copied to `/assets/`.

Earlier sections (garden notes, journal, now, timeline, reading list, etc.)
are kept, unbuilt, in `docs/drafts/` (they are from the old Jekyll version).

### Portrait

`assets/images/profile-portrait.png` (path set by `portrait` in
`site.config.js`; a `.webp` next to it is used when present). Until the file
exists, the site shows an empty ink frame in its place.

---

## How it works

```
posts/*.md ─► lib/markdown.js ─► lib/prose.js ─► templates/ ─► dist/
                (Markdown)        (bidi, code      (page HTML)
                                  labels, TOC …)
styles/*.scss ─► dist/assets/css/main.css
```

- `build.js` — loads posts, renders every page, writes `search.json`,
  `feed.xml`, `sitemap.xml`, `robots.txt`.
- `lib/markdown.js` — Markdown → HTML (markdown-it), with `markdown="1"`
  blocks, `{: .class}` attributes, heading ids and smart quotes.
- `lib/highlight.js` — small syntax highlighter for code blocks.
- `lib/prose.js` — post-processes article HTML: bidi attributes, LTR isolation
  for technical tokens, code-block labels, lazy images with intrinsic sizes,
  external-link markers, table wrappers, heading anchors and the table of
  contents. It never changes words.
- `lib/seo.js` — title, description, Open Graph/Twitter tags, JSON-LD.
- `dev.js` — local server with rebuild + live reload.
- The interface is English-only. Article language and direction come only from
  each post's `lang:`.
- Search: `/search.json` + `assets/js/main.js`, with Arabic normalisation
  (diacritics, hamza forms, ة/ه, ى/ي).
- `/sw.min.js` removes the old theme's offline cache from returning visitors.

Keyboard: `/` search · `t` theme · `g h` / `g a` go · `x` random · `?` help. Type `coffee` anywhere.
