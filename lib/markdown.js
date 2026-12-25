// Markdown → HTML.
//
// markdown-it, configured to produce the same HTML the posts were written
// against (kramdown, GitHub-flavoured):
//
//  * `<div dir="rtl" markdown="1"> … </div>` — Markdown inside HTML blocks is
//    parsed, and the `markdown` attribute is dropped.
//  * `{: .prompt-info }` on the line after a block adds attributes to it.
//  * Headings get GitHub-style ids ("Recon — Login & Registration" →
//    "recon--login--registration").
//  * Smart quotes and dashes (’ “ ” – — …) in normal text, never in code.
//  * Code is wrapped like kramdown + Rouge: <div class="language-x
//    highlighter-rouge"><div class="highlight"><pre class="highlight"><code>…

import MarkdownIt from "markdown-it";
import { highlight, escapeHtml } from "./highlight.js";

const md = new MarkdownIt({
  html: true,
  linkify: false,
  breaks: false,
  typographer: true,
  quotes: "“”‘’",
});

// kramdown's typographic symbols (markdown-it's own set also rewrites (c), +- …).
md.core.ruler.at("replacements", (state) => {
  for (const block of state.tokens) {
    if (block.type !== "inline") continue;
    let insideLink = 0;
    for (const t of block.children) {
      if (t.type === "link_open") insideLink++;
      if (t.type === "link_close") insideLink--;
      if (t.type !== "text" || t.info === "auto") continue;
      t.content = t.content
        .replace(/---/g, "—")
        .replace(/--/g, "–")
        .replace(/\.\.\./g, "…")
        .replace(/<<|&lt;&lt;/g, "«")
        .replace(/>>|&gt;&gt;/g, "»");
    }
  }
});

// ── `{: .class #id key="value" }` block attributes (kramdown IAL)
const IAL_LINE = /^\{:\s*([^}]*)\}\s*$/;

function parseIal(src) {
  const attrs = [];
  const classes = [];
  const re = /\.([\w-]+)|#([\w-]+)|([\w-]+)=(?:"([^"]*)"|'([^']*)'|(\S+))/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[1]) classes.push(m[1]);
    else if (m[2]) attrs.push(["id", m[2]]);
    else attrs.push([m[3], m[4] ?? m[5] ?? m[6]]);
  }
  if (classes.length) attrs.push(["class", classes.join(" ")]);
  return attrs;
}

md.block.ruler.before(
  "paragraph",
  "ial",
  (state, startLine, _endLine, silent) => {
    const start = state.bMarks[startLine] + state.tShift[startLine];
    const line = state.src.slice(start, state.eMarks[startLine]);
    const m = IAL_LINE.exec(line);
    if (!m) return false;
    if (silent) return true;
    const token = state.push("ial", "", 0);
    token.meta = { attrs: parseIal(m[1]) };
    token.map = [startLine, startLine + 1];
    token.hidden = true;
    state.line = startLine + 1;
    return true;
  },
  // Lets an IAL line end a paragraph or block quote ("lazy" lines otherwise
  // swallow it), exactly like kramdown.
  { alt: ["paragraph", "blockquote", "list"] }
);

md.core.ruler.after("block", "apply_ial", (state) => {
  const tokens = state.tokens;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "ial") continue;
    // Find the block that ends right before the IAL (same nesting level).
    let j = i - 1;
    let target = null;
    if (j >= 0 && tokens[j].nesting === -1) {
      let depth = 0;
      for (; j >= 0; j--) {
        depth += tokens[j].nesting;
        if (depth === 0) { target = tokens[j]; break; }
      }
    } else if (j >= 0 && tokens[j].nesting === 0 && tokens[j].type !== "inline") {
      target = tokens[j];
    }
    if (target) {
      for (const [k, v] of tokens[i].meta.attrs) {
        if (k === "class") target.attrJoin("class", v);
        else target.attrSet(k, v);
      }
    }
    tokens.splice(i, 1);
    i--;
  }
});

// ── Heading ids (kramdown-parser-gfm's algorithm; duplicates get -1, -2 …)
md.core.ruler.push("heading_ids", (state) => {
  const used = new Map();
  const tokens = state.tokens;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "heading_open" || t.attrGet("id")) continue;
    const text = tokens[i + 1].children
      .filter((c) => c.type === "text" || c.type === "code_inline")
      .map((c) => c.content)
      .join("");
    let id = text.replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "").toLowerCase().replace(/ /g, "-");
    if (!id) id = "section";
    const n = used.get(id) ?? 0;
    used.set(id, n + 1);
    t.attrSet("id", n ? `${id}-${n}` : id);
  }
});

// ── Code, rendered the way kramdown + Rouge did
md.renderer.rules.code_inline = (tokens, idx) =>
  `<code class="language-plaintext highlighter-rouge">${escapeHtml(tokens[idx].content)}</code>`;

function codeBlock(code, lang) {
  const l = (lang || "plaintext").toLowerCase();
  return (
    `<div class="language-${l} highlighter-rouge"><div class="highlight">` +
    `<pre class="highlight"><code>${highlight(code, l)}</code></pre></div></div>\n`
  );
}
md.renderer.rules.fence = (tokens, idx) => codeBlock(tokens[idx].content, tokens[idx].info.trim().split(/\s+/)[0]);
md.renderer.rules.code_block = (tokens, idx) => codeBlock(tokens[idx].content, "");

// ── `markdown="1"` HTML blocks
// CommonMark only parses Markdown inside an HTML block when blank lines
// separate it from the tags, and an HTML block runs until the next blank
// line. kramdown needs neither, so put the blank lines in for it.
function openMarkdownBlocks(src) {
  const lines = src.split(/\r?\n/);
  const out = [];
  const stack = []; // tag names of open markdown="1" blocks
  for (const line of lines) {
    const open = /^\s*<([a-z][\w-]*)(\s[^>]*?)\s+markdown=(["']?)1\3([^>]*)>\s*$/i.exec(line);
    if (open) {
      out.push(`<${open[1]}${open[2]}${open[4]}>`, "");
      stack.push(open[1].toLowerCase());
      continue;
    }
    const close = /^\s*<\/([a-z][\w-]*)>\s*$/i.exec(line);
    if (close && stack.length && close[1].toLowerCase() === stack[stack.length - 1]) {
      stack.pop();
      out.push("", line.trim(), "");
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
}

/** Render a Markdown document body to HTML. */
export function renderMarkdown(src) {
  return md.render(openMarkdownBlocks(src));
}
