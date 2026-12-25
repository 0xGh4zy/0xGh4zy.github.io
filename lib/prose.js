// Article post-processing — runs on the HTML of every post after Markdown.
// It never changes the words of an article; it only adds attributes/wrappers:
//
//  * Bidi: block elements get dir="auto" so each paragraph/heading/list/table
//    picks its own direction. Regions where the author set `dir` themselves
//    (e.g. <div dir="rtl" markdown="1">) are left exactly as written.
//  * Inline code/kbd/samp outside those regions is isolated as LTR.
//  * Code blocks are forced LTR, wrapped in <figure class="code-block …"> with
//    a label (terminal · bash, http · request, payload, url, sql …). Plain
//    blocks that look like HTTP messages are highlighted as HTTP.
//  * Images get loading="lazy", decoding="async" and width/height read from
//    the file (PNG/JPEG/GIF/WebP) so the page doesn't jump while loading.
//  * External links get class="ext" and rel="noopener".
//  * Tables are wrapped in a keyboard-scrollable region.
//  * h2/h3 get "#" anchor links and are collected into the table of contents.

import fs from "node:fs";
import path from "node:path";
import { parseFragment, serialize } from "parse5";
import { highlight } from "./highlight.js";

const AUTO_BLOCKS = new Set("p ul ol h2 h3 h4 h5 h6 blockquote table td th dl dt dd figcaption details summary".split(" "));
const TERMINAL_LANGS = new Set("bash sh shell zsh console shell-session powershell ps1 cmd terminal".split(" "));
const LANG_LABELS = {
  plaintext: "text", text: "text", http: "http", sql: "sql", html: "html", xml: "xml", js: "javascript",
  javascript: "javascript", json: "json", python: "python", py: "python", php: "php", yaml: "yaml", yml: "yaml",
  go: "go", c: "c", cpp: "c++", java: "java", ruby: "ruby", rb: "ruby", diff: "diff", nginx: "nginx",
  dockerfile: "dockerfile", markdown: "markdown",
};
const HTTP_START = /^\s*(?:(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE|CONNECT)\s+\S+\s+HTTP\/\d(?:\.\d)?|HTTP\/\d(?:\.\d)?\s+\d{3})/;

// ── Tiny DOM helpers over parse5's tree
const isEl = (n) => n && n.tagName !== undefined;
const attr = (n, k) => n.attrs.find((a) => a.name === k)?.value;
function setAttr(n, k, v) {
  const a = n.attrs.find((x) => x.name === k);
  if (a) a.value = v;
  else n.attrs.push({ name: k, value: v });
}
const hasClass = (n, c) => (attr(n, "class") || "").split(/\s+/).includes(c);
function* walk(n) {
  for (const c of n.childNodes || []) {
    if (isEl(c)) {
      yield c;
      yield* walk(c.tagName === "template" ? c.content : c);
    }
  }
}
const all = (root, pred) => [...walk(root)].filter(pred);
function ancestors(n) {
  const out = [];
  for (let p = n.parentNode; p && isEl(p); p = p.parentNode) out.push(p);
  return out;
}
function textOf(n) {
  if (n.nodeName === "#text") return n.value;
  return (n.childNodes || []).map(textOf).join("");
}
function el(tag, attrs = {}, children = []) {
  const node = {
    nodeName: tag, tagName: tag, namespaceURI: "http://www.w3.org/1999/xhtml",
    attrs: Object.entries(attrs).map(([name, value]) => ({ name, value })),
    childNodes: [], parentNode: null,
  };
  for (const c of children) append(node, c);
  return node;
}
const text = (value) => ({ nodeName: "#text", value, parentNode: null });
function append(parent, child) {
  if (child.parentNode) remove(child);
  child.parentNode = parent;
  parent.childNodes.push(child);
}
function remove(n) {
  const sib = n.parentNode.childNodes;
  sib.splice(sib.indexOf(n), 1);
  n.parentNode = null;
}
function replace(old, neu) {
  const sib = old.parentNode.childNodes;
  sib[sib.indexOf(old)] = neu;
  neu.parentNode = old.parentNode;
  old.parentNode = null;
}

// ── Steps
function codeBlocks(root) {
  const blocks = all(root, (n) => (n.tagName === "div" && hasClass(n, "highlighter-rouge")) || n.tagName === "pre");
  for (const block of blocks) {
    const anc = ancestors(block);
    if (block.tagName === "pre" && anc.some((a) => (a.tagName === "div" && hasClass(a, "highlighter-rouge")) || hasClass(a, "code-block"))) continue;

    const pre = block.tagName === "pre" ? block : all(block, (n) => n.tagName === "pre")[0];
    if (!pre) continue;

    let lang = ((attr(block, "class") || "").match(/language-([\w+-]+)/)?.[1] || "plaintext").toLowerCase();
    const code = pre.childNodes.find((c) => c.tagName === "code") || pre;
    const src = textOf(pre);

    if ((lang === "plaintext" || lang === "text") && HTTP_START.test(src)) {
      lang = "http";
      code.childNodes = [];
      for (const c of parseFragment(highlight(src, "http")).childNodes) append(code, c);
    }

    const plain = lang === "plaintext" || lang === "text";
    const kind = TERMINAL_LANGS.has(lang) ? "terminal"
      : lang === "http" ? (/^\s*HTTP\//.test(src) ? "http-response" : "http-request")
      : plain && /^https?:\/\/\S+$/.test(src.trim()) ? "url"
      : plain && src.trim().split("\n").length <= 3 ? "payload"
      : "code";
    const label = {
      terminal: `terminal · ${lang}`, "http-request": "http · request", "http-response": "http · response",
      url: "url", payload: "payload",
    }[kind] ?? (LANG_LABELS[lang] || lang);

    const figure = el("figure", { class: `code-block code-${kind}`, dir: "ltr", "data-lang": lang });
    replace(block, figure);
    append(figure, el("figcaption", { class: "code-head" }, [el("span", { class: "code-lang" }, [text(label)])]));
    append(figure, block);
    setAttr(pre, "dir", "ltr");
    setAttr(pre, "tabindex", "0");
  }
}

function bidi(root, explicit) {
  const inExplicit = (n) => explicit.has(n) || ancestors(n).some((a) => explicit.has(a));
  for (const n of all(root, (n) => AUTO_BLOCKS.has(n.tagName))) {
    if (inExplicit(n)) continue;
    if (ancestors(n).some((a) => a.tagName === "pre" || hasClass(a, "code-block"))) continue;
    setAttr(n, "dir", "auto");
  }
  for (const n of all(root, (n) => ["code", "kbd", "samp"].includes(n.tagName))) {
    if (ancestors(n).some((a) => a.tagName === "pre")) continue;
    if (inExplicit(n)) continue;
    if (attr(n, "dir") === undefined) setAttr(n, "dir", "ltr");
  }
}

function imageSize(file) {
  let buf;
  try { buf = fs.readFileSync(file); } catch { return null; }
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf.toString("latin1", 0, 4) === "GIF8") return [buf.readUInt16LE(6), buf.readUInt16LE(8)];
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    if (buf.toString("latin1", 12, 16) === "VP8X") return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
    return null;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= buf.length && buf[i] === 0xff) {
      const code = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code)) {
        return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
      }
      i += 2 + len;
    }
  }
  return null;
}

function images(root, sourceDir) {
  for (const img of all(root, (n) => n.tagName === "img")) {
    if (attr(img, "loading") === undefined) setAttr(img, "loading", "lazy");
    if (attr(img, "decoding") === undefined) setAttr(img, "decoding", "async");
    const src = attr(img, "src") || "";
    if (attr(img, "width") !== undefined || !src.startsWith("/") || src.startsWith("//")) continue;
    const size = imageSize(path.join(sourceDir, decodeURI(src.split(/[?#]/)[0])));
    if (size) {
      setAttr(img, "width", String(size[0]));
      setAttr(img, "height", String(size[1]));
    }
  }
}

function links(root, siteHost) {
  for (const a of all(root, (n) => n.tagName === "a" && attr(n, "href") !== undefined)) {
    const href = attr(a, "href");
    if (!/^https?:\/\//i.test(href)) continue;
    let host = "";
    try { host = new URL(href).hostname.toLowerCase(); } catch {}
    if (host === siteHost) continue;
    setAttr(a, "class", [attr(a, "class"), "ext"].filter((x) => x !== undefined).join(" "));
    const rel = (attr(a, "rel") || "").split(/\s+/).filter(Boolean);
    if (!rel.includes("noopener")) rel.push("noopener");
    setAttr(a, "rel", rel.join(" "));
    if (attr(a, "dir") === undefined && /^(https?:\/\/|www\.|[\w.-]+\.\w{2,}\/)/i.test(textOf(a).trim())) setAttr(a, "dir", "ltr");
  }
}

function tables(root) {
  for (const t of all(root, (n) => n.tagName === "table")) {
    if (t.parentNode && isEl(t.parentNode) && (attr(t.parentNode, "class") || "").includes("table-wrap")) continue;
    const wrap = el("div", { class: "table-wrap", tabindex: "0", role: "region", "aria-label": "Table" });
    replace(t, wrap);
    append(wrap, t);
  }
}

function headings(root) {
  const items = [];
  for (const h of all(root, (n) => (n.tagName === "h2" || n.tagName === "h3") && attr(n, "id") !== undefined)) {
    const label = textOf(h).trim();
    items.push({ level: Number(h.tagName[1]), id: attr(h, "id"), text: label });
    append(h, el("a", { class: "h-anchor", href: `#${attr(h, "id")}`, "aria-label": `Link to “${label}”` }, [text("#")]));
  }
  return items;
}

/**
 * Post-process article HTML.
 * @returns {{ html: string, toc: {level:number,id:string,text:string}[] }}
 */
export function processProse(html, { sourceDir, siteUrl }) {
  if (!html.trim()) return { html, toc: [] };
  const root = parseFragment(html);
  const explicit = new Set(all(root, (n) => attr(n, "dir") !== undefined));
  codeBlocks(root);
  bidi(root, explicit);
  images(root, sourceDir);
  links(root, new URL(siteUrl).hostname.toLowerCase());
  tables(root);
  const toc = headings(root);
  return { html: serialize(root), toc };
}
