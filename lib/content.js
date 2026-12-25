// Loads the posts in posts/ into plain objects the templates can use.
//
// A post is `posts/YYYY-MM-DD-slug.md`: YAML front matter between `---`
// lines, then Markdown. Its URL is /posts/slug/.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import * as yaml from "js-yaml";
import { renderMarkdown } from "./markdown.js";
import { processProse } from "./prose.js";
import { parseDate, epoch, slugify, readingTime } from "./util.js";

const FILE_NAME = /^(\d{4}-\d{2}-\d{2})-(.+)\.(md|markdown)$/;

function splitFrontMatter(src, file) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) throw new Error(`${file}: missing front matter (--- … ---) at the top`);
  // CORE_SCHEMA: dates stay strings, so their written UTC offset is kept.
  const data = yaml.load(m[1], { schema: yaml.CORE_SCHEMA }) || {};
  return { data, body: src.slice(m[0].length) };
}

const list = (v) =>
  v == null ? [] : (Array.isArray(v) ? v : String(v).split(/\s*,\s*|\s+/)).map((x) => String(x).trim()).filter(Boolean);

/**
 * Date of the last commit that changed this post, if it changed after it was
 * first committed. Commits that only moved/renamed the file don't count.
 */
function gitLastModified(file, root) {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  let rel = path.relative(root, file).replace(/\\/g, "/");
  let log;
  try {
    // A move that isn't committed yet: read the history of the old path.
    const staged = /^R. (.+) -> (.+)$/m.exec(git("status", "--porcelain=v1", "-M", "--", rel, "*" + path.basename(file)));
    if (staged && staged[2] === rel) rel = staged[1];
    log = git("log", "--follow", "--format=%x00%ad", "--date=iso", "--name-status", "--", rel);
  } catch {
    return null; // not a git checkout
  }
  const commits = log
    .split("\0")
    .slice(1)
    .map((chunk) => {
      const [date, ...rest] = chunk.trim().split("\n").filter(Boolean);
      return { date, pureRename: rest.length > 0 && rest.every((l) => /^R100\t/.test(l)) };
    })
    .filter((c) => !c.pureRename);
  return commits.length > 1 ? commits[0].date : null;
}

export function loadPosts(site, root) {
  const dir = path.join(root, "posts");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => FILE_NAME.test(f)) : [];

  const posts = files.map((name) => {
    const file = path.join(dir, name);
    const [, fileDate, slug] = FILE_NAME.exec(name);
    const { data, body } = splitFrontMatter(fs.readFileSync(file, "utf8"), name);

    const image = typeof data.image === "string" ? { path: data.image } : data.image || null;
    const lastmod = data.updated ?? gitLastModified(file, root);
    const { html, toc } = processProse(renderMarkdown(body), { sourceDir: root, siteUrl: site.url });

    return {
      file: name,
      slug,
      url: `/posts/${slug}/`,
      title: String(data.title ?? slug),
      description: data.description != null ? String(data.description) : "",
      lang: data.lang || site.lang,
      date: parseDate(data.date ?? fileDate, site.timezone),
      updated: lastmod ? parseDate(lastmod, site.timezone) : null,
      categories: list(data.categories),
      tags: list(data.tags),
      image: image && image.path ? image : null,
      toc: data.toc === false ? [] : toc,
      content: html,
      minutes: readingTime(html),
    };
  });

  // Newest first. Older posts get the lower case numbers (oldest = №01).
  posts.sort((a, b) => epoch(b.date) - epoch(a.date) || b.file.localeCompare(a.file));
  posts.forEach((p, i) => {
    p.number = String(posts.length - i).padStart(2, "0");
    p.newer = posts[i - 1] || null;
    p.older = posts[i + 1] || null;
  });
  return posts;
}

/**
 * Group posts by tag or category: [{ name, slug, url, posts }] in order of
 * first appearance, oldest post first (that's the order the old site used).
 */
export function groupBy(posts, key, base) {
  const groups = new Map();
  for (const p of [...posts].reverse()) {
    for (const name of p[key]) {
      if (!groups.has(name)) groups.set(name, { name, slug: slugify(name), url: `${base}${slugify(name)}/`, posts: [] });
    }
  }
  for (const g of groups.values()) g.posts = posts.filter((p) => p[key].includes(g.name));
  return [...groups.values()];
}
