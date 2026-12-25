// Local preview: builds the site, serves dist/ at http://127.0.0.1:4000/
// and rebuilds + reloads the browser whenever you save a file.
//
//   npm run dev                  → http://127.0.0.1:4000/
//   npm run dev -- --port 8080   → another port
//   npm run dev -- --host 0.0.0.0  → reachable from other devices on your network

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, "dist");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const PORT = Number(arg("port", 4000));
const HOST = arg("host", "127.0.0.1");

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2",
};

// ── Rebuild in a fresh process each time, so template/code edits apply too.
const clients = new Set();
let building = false;
let queued = false;
function rebuild(reason) {
  if (building) { queued = true; return; }
  building = true;
  const child = fork(path.join(ROOT, "build.js"), [], { env: { ...process.env, HIDEOUT_DEV: "1" }, stdio: "inherit" });
  child.on("exit", (code) => {
    building = false;
    if (code === 0) {
      if (reason) console.log(`  ↻ ${reason}`);
      for (const res of clients) res.write("data: reload\n\n");
    } else {
      console.log("  ✗ build failed — fix the error above and save again");
    }
    if (queued) { queued = false; rebuild("queued changes"); }
  });
}

let timer;
const WATCH = ["posts", "templates", "lib", "styles", "assets", "static", "site.config.js", "build.js"];
for (const entry of WATCH) {
  const target = path.join(ROOT, entry);
  if (!fs.existsSync(target)) continue;
  fs.watch(target, { recursive: true }, (_event, file) => {
    if (file && /(^|[\\/])\.|~$|\.tmp$/i.test(file)) return; // editor temp files
    clearTimeout(timer);
    timer = setTimeout(() => rebuild(`${entry}${file && entry !== file ? `/${file}` : ""} changed`), 120);
  });
}

// ── Static file server for dist/
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/__reload") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    res.write(": connected\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  let file = path.join(DIST, decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!url.pathname.endsWith("/")) { res.writeHead(301, { Location: url.pathname + "/" + url.search }).end(); return; }
    file = path.join(file, "index.html");
  }
  let status = 200;
  if (!fs.existsSync(file)) { status = 404; file = path.join(DIST, "404.html"); }
  res.writeHead(status, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

rebuild();
server.listen(PORT, HOST, () => {
  console.log(`\n  Serving the blog at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}/`);
  console.log("  Edits to posts, templates, styles or assets rebuild and reload the page. Ctrl+C to stop.\n");
});
