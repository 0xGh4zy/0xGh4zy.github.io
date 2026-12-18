# 0xGh4zy — The Researcher's Hideout

Personal site of **Youssef Wael (0xGh4zy)** — Security Researcher · Bug Bounty Hunter.
*Don't Learn to Hack, but Hack to Learn.*

A hand-built Jekyll site (no external theme), deployed to GitHub Pages by
`.github/workflows/pages-deploy.yml` on every push to `main`.

```bash
bundle install
bundle exec jekyll serve        # http://127.0.0.1:4000
```

---

## Writing

### A new article

Create `_posts/YYYY-MM-DD-slug.md`. The URL will be `/posts/slug/`.

```yaml
---
title: "SSRF in an image proxy"
description: "One sentence for cards, search and social previews."
date: 2027-01-20 14:00:00 +0200
updated: 2027-02-01          # optional
lang: ar                     # ar or en (default en) — controls direction & fonts
categories: [Bug Bounty]
tags: [ssrf, cloud]
image:
  path: /assets/img/posts/ssrf/cover.png
  alt: Cover image description
toc: true                    # optional, default true
---
```

**Arabic articles:** set `lang: ar` and just write. You no longer need
`<div dir="rtl" markdown="1">` wrappers — every paragraph, list, table and
heading picks its own direction automatically, and code, payloads, URLs and
paths stay LTR. Write payloads in their real order (`/flag.txt`, `%3b`); inside
`` `code` `` they're isolated, so they display exactly as typed.

(Older posts that already use `dir="rtl"` wrappers are left exactly as
authored — the build never re-directs text inside an element you gave a `dir`.)

**Callouts** (same syntax as before):

```markdown
> Something worth noticing.
{: .prompt-info }     <!-- also .prompt-tip / .prompt-warning / .prompt-danger -->
```

**Code blocks** get a label and a copy button automatically. ` ```http ` is
highlighted as an HTTP message; plain ` ``` ` blocks that start with
`GET /… HTTP/1.1` or `HTTP/1.1 200` are detected and highlighted too.
` ```bash ` / ` ```console ` are labelled *terminal*.


### The two pages

The site has two destinations: **Home** (hero + every article, with search and
filters) and **About**. Old URLs `/archives/`, `/tags/…`, `/categories/…`,
`/feed.xml` still work but aren't in the navigation.

| What | Where to edit |
| --- | --- |
| About page | `pages/about.html` |
| Interests (About) | `_data/interests.yml` |
| Social links | `_data/social.yml` |
| Interface text | `_data/i18n.yml` (English-only UI) |
| Articles shown on Home before linking to the archive | `home_limit` in `_config.yml` |

Earlier sections (garden notes, journal, now, timeline, reading list, etc.)
are kept, unbuilt, in `docs/drafts/` in case you want them back.

### Portrait

The portrait lives at `assets/images/profile-portrait.png` (path set by
`portrait:` in `_config.yml`). Until the file exists, the site shows an empty
ink frame in its place.

---

## How it works

- `_plugins/hideout-prose.rb` post-processes article HTML at build time: bidi
  attributes, LTR isolation for technical tokens, code-block labels, HTTP
  highlighting, lazy images with intrinsic sizes, external-link markers, table
  wrappers, heading anchors and the table of contents. It never changes words.
- The interface is English-only. Article language and direction come only from
  each post's `lang:`; the page shell stays English/LTR around an Arabic article.
- Search: `/search.json` + `assets/js/main.js`, with Arabic normalisation
  (diacritics, hamza forms, ة/ه, ى/ي).
- Styles: `_sass/` (`_tokens.scss` holds the palette and type scale).
- Feeds: `/feed.xml` (Atom, per-entry `xml:lang`), `/sitemap.xml`, `/robots.txt`.
- `/sw.min.js` removes the old theme's offline cache from returning visitors.

Keyboard: `/` search · `t` theme · `g h` / `g a` go · `x` random · `?` help. Type `coffee` anywhere.
