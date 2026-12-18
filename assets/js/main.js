/* The Researcher's Hideout — site script. No dependencies.
   Everything here is progressive: the site reads fine without it. */
(() => {
  "use strict";

  const d = document;
  const root = d.documentElement;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const store = {
    get: (k) => { try { return localStorage.getItem("hideout:" + k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem("hideout:" + k, v); } catch (e) { /* private mode */ } },
  };
  const L = (en) => en; // the interface is English-only

  /* ───────────── Toast ───────────── */
  let toastTimer;
  function toast(msg) {
    const t = $(".toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ───────────── Theme ───────────── */
  function setTheme(t) {
    root.dataset.theme = t;
    store.set("theme", t);
    window.dispatchEvent(new CustomEvent("hideout:theme", { detail: t }));
  }
  const toggleTheme = () => setTheme(root.dataset.theme === "dark" ? "light" : "dark");


  /* ───────────── Dialogs ───────────── */
  function openDialog(id) {
    const dlg = d.getElementById("dlg-" + id);
    if (!dlg || dlg.open) return;
    $$("dialog[open]").forEach((o) => o.close());
    dlg.showModal();
    if (id === "search") searchOpen();
  }
  $$("dialog").forEach((dlg) => {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg && !dlg.classList.contains("menu-dlg")) dlg.close(); // backdrop click
      if (e.target.closest("[data-close]")) dlg.close();
    });
  });
  $$(".menu-dlg a").forEach((a) => a.addEventListener("click", () => $("#dlg-menu").close()));

  /* ───────────── Clicks (delegated) ───────────── */
  d.addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]");
    if (open) { e.preventDefault(); openDialog(open.dataset.open); return; }
    const act = e.target.closest("[data-action]");
    if (act) {
      const a = act.dataset.action;
      if (a === "theme") toggleTheme();
      else if (a === "sound") sound.toggle();
      return;
    }
    const cp = e.target.closest("[data-copy]");
    if (cp) { copyText(cp.dataset.copy).then(() => toast("Copied: " + cp.dataset.copy)); }
  });

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((res) => {
      const ta = d.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      d.body.appendChild(ta);
      ta.select();
      try { d.execCommand("copy"); } catch (e) { /* ignore */ }
      ta.remove();
      res();
    });
  }

  /* ───────────── Code blocks: copy buttons ───────────── */
  $$(".code-block").forEach((fig) => {
    const head = $(".code-head", fig);
    const code = $("pre code", fig) || $("pre", fig);
    if (!head || !code) return;
    const btn = d.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    const label = () => "Copy";
    btn.innerHTML = '<svg aria-hidden="true"><use href="#i-copy"/></svg><span></span>';
    const span = btn.querySelector("span");
    span.textContent = label();
    btn.setAttribute("aria-label", "Copy code");
    btn.addEventListener("click", () => {
      copyText(code.innerText.replace(/\n$/, "")).then(() => {
        btn.classList.add("done");
        btn.querySelector("use").setAttribute("href", "#i-check");
        span.textContent = "Copied";
        setTimeout(() => {
          btn.classList.remove("done");
          btn.querySelector("use").setAttribute("href", "#i-copy");
          span.textContent = label();
        }, 1800);
      });
    });
    head.appendChild(btn);
  });

  /* ───────────── Reading progress + TOC highlight ───────────── */
  const bar = $(".progress");
  const article = $(".post .prose") || $("article .prose");
  if (bar && article) {
    let ticking = false;
    const update = () => {
      const r = article.getBoundingClientRect();
      const total = r.height - innerHeight * 0.6;
      const p = Math.min(1, Math.max(0, -r.top / (total > 0 ? total : 1)));
      bar.style.setProperty("--p", p.toFixed(4));
      bar.setAttribute("aria-valuenow", Math.round(p * 100));
      ticking = false;
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
  const tocLinks = $$(".toc-aside a");
  if (tocLinks.length && "IntersectionObserver" in window) {
    const map = new Map();
    tocLinks.forEach((a) => {
      const h = d.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (h) map.set(h, a);
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          tocLinks.forEach((a) => a.classList.remove("active"));
          const a = map.get(en.target);
          if (a) { a.classList.add("active"); a.setAttribute("aria-current", "true"); }
        }
      });
    }, { rootMargin: "-80px 0px -70% 0px" });
    map.forEach((_, h) => io.observe(h));
  }

  /* ───────────── Lightbox for article screenshots ───────────── */
  const lb = d.getElementById("dlg-img");
  if (lb) {
    const lbImg = $("img", lb);
    $$(".prose img").forEach((img) => {
      if (img.closest("a")) return;
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", "Enlarge image: " + (img.alt || ""));
      const open = () => {
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt;
        lb.showModal();
      };
      img.addEventListener("click", open);
      img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    lb.addEventListener("click", () => lb.close());
  }

  /* ───────────── Search (Arabic-aware) ─────────────
     Normalises Arabic: strips tashkeel & tatweel, unifies alef/yaa/taa
     marbuta forms, so "الإستغلال" finds "الاستغلال". */
  const AR_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
  function norm(s) {
    return (s || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(AR_MARKS, "")
      .replace(/[إأآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[‌-‏‪-‮]/g, "");
  }
  let index = null;
  let loading = null;
  const input = $("#search-input");
  const results = $("#search-results");
  const status = $("#search-status");
  let sel = -1;

  function loadIndex() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    loading = fetch((root.dataset.base || "") + "/search.json")
      .then((r) => r.json())
      .then((data) => {
        index = data.map((x) => ({ ...x, nt: norm(x.t), ns: norm(x.s), ng: norm(x.g), nc: norm(x.c) }));
        return index;
      })
      .catch(() => { loading = null; return []; });
    return loading;
  }
  function searchOpen() {
    loadIndex().then(() => { if (input.value) runSearch(); });
    setTimeout(() => input && input.focus(), 30);
  }
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function highlight(text, terms) {
    // Highlight on the original string by mapping normalised matches back.
    let out = esc(text);
    terms.forEach((t) => {
      if (t.length < 2) return;
      try {
        const re = new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
        out = out.replace(re, "<mark>$1</mark>");
      } catch (e) { /* ignore */ }
    });
    return out;
  }
  function snippet(item, terms) {
    const src = item.c || item.s || "";
    const nsrc = item.nc || item.ns || "";
    let pos = -1;
    for (const t of terms) { pos = nsrc.indexOf(t); if (pos > -1) break; }
    if (pos < 0) return (item.s || src).slice(0, 140);
    // normalised and original lengths can differ slightly (removed marks); good enough
    const start = Math.max(0, pos - 50);
    return (start > 0 ? "…" : "") + src.slice(start, start + 150) + "…";
  }
  function runSearch() {
    if (!index || !results) return;
    const q = norm(input.value.trim());
    results.innerHTML = "";
    sel = -1;
    if (!q) { input.setAttribute("aria-expanded", "false"); status.textContent = ""; return; }
    const terms = q.split(/\s+/).filter(Boolean);
    const scored = [];
    for (const it of index) {
      let score = 0;
      let ok = true;
      for (const t of terms) {
        let s = 0;
        if (it.nt.includes(t)) s += 10;
        if (it.ng.includes(t)) s += 6;
        if (it.ns.includes(t)) s += 4;
        if (it.nc.includes(t)) s += 1;
        if (!s) { ok = false; break; }
        score += s;
      }
      if (ok) scored.push([score + (it.k === "writeup" ? 0.5 : 0), it]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    const top = scored.slice(0, 12);
    input.setAttribute("aria-expanded", top.length ? "true" : "false");
    if (!top.length) {
      results.innerHTML = '<li class="r-empty">' + esc("Nothing found. Try another word.") + "</li>";
      status.textContent = "No results";
      return;
    }
    const raw = input.value.trim().toLowerCase().split(/\s+/);
    top.forEach(([, it], i) => {
      const li = d.createElement("li");
      li.id = "sr-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      const dir = it.l === "ar" ? "rtl" : "ltr";
      li.innerHTML =
        '<a href="' + esc(it.u) + '" lang="' + esc(it.l) + '">' +
        '<span class="r-meta" dir="ltr"><span>' + esc(it.k) + "</span>" + (it.d ? "<span>" + esc(it.d) + "</span>" : "") + "<span>" + esc(it.l.toUpperCase()) + "</span></span>" +
        '<span class="r-title" dir="auto">' + highlight(it.t, raw) + "</span>" +
        '<span class="r-snip" dir="' + dir + '">' + highlight(snippet(it, terms), raw) + "</span></a>";
      results.appendChild(li);
    });
    status.textContent = top.length + " results";
  }
  function move(delta) {
    const items = $$("li[role=option]", results);
    if (!items.length) return;
    if (sel > -1) items[sel].setAttribute("aria-selected", "false");
    sel = (sel + delta + items.length) % items.length;
    items[sel].setAttribute("aria-selected", "true");
    items[sel].scrollIntoView({ block: "nearest" });
    input.setAttribute("aria-activedescendant", items[sel].id);
  }
  if (input) {
    let t;
    input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => loadIndex().then(runSearch), 60); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") {
        const items = $$("li[role=option] a", results);
        const target = items[sel > -1 ? sel : 0];
        if (target) { e.preventDefault(); location.href = target.href; }
      }
    });
  }

  /* ───────────── Research page filters ───────────── */
  const froot = $("[data-filter-root]");
  if (froot) {
    const state = { q: "", lang: "", cat: "", tag: "" };
    const rows = $$("[data-filter-list] .index-item");
    const count = $("[data-f-count]");
    const empty = $("[data-filter-empty]");
    const apply = () => {
      const q = norm(state.q.trim());
      let n = 0;
      rows.forEach((r) => {
        const show =
          (!state.lang || r.dataset.lang === state.lang) &&
          (!state.cat || r.dataset.cats.split("|").includes(state.cat)) &&
          (!state.tag || r.dataset.tags.split("|").includes(state.tag)) &&
          (!q || q.split(/\s+/).every((t) => norm(r.dataset.text).includes(t)));
        r.hidden = !show;
        if (show) n++;
      });
      $$("[data-year-group]").forEach((g) => { g.hidden = !$$(".index-item:not([hidden])", g).length; });
      if (count) count.textContent = n;
      if (empty) empty.hidden = n > 0;
      const url = new URL(location.href);
      ["q", "lang", "cat", "tag"].forEach((k) => (state[k] ? url.searchParams.set(k, state[k]) : url.searchParams.delete(k)));
      history.replaceState(null, "", url);
    };
    $$("[data-f]", froot).forEach((el) => {
      const k = el.dataset.f;
      if (el.tagName === "INPUT") {
        el.addEventListener("input", () => { state.q = el.value; apply(); });
      } else {
        el.addEventListener("click", () => {
          state[k] = el.dataset.v;
          $$('[data-f="' + k + '"]', froot).forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
          apply();
        });
      }
    });
    // Restore from URL (?lang=ar&tag=sqli)
    const params = new URLSearchParams(location.search);
    let touched = false;
    ["lang", "cat", "tag"].forEach((k) => {
      const v = params.get(k);
      if (!v) return;
      const b = $('[data-f="' + k + '"][data-v="' + CSS.escape(v) + '"]', froot);
      if (b) { b.click(); touched = true; }
    });
    if (params.get("q")) { const i = $('input[data-f="q"]', froot); i.value = params.get("q"); state.q = i.value; touched = true; }
    if (touched) apply();
  }

  /* ───────────── Random article ───────────── */
  const rnd = $$("[data-random-target]");
  if (rnd.length) {
    const pick = rnd[Math.floor(Math.random() * rnd.length)];
    setTimeout(() => location.replace(pick.href), 450);
  }

  /* ───────────── Guestbook (giscus), theme-aware ───────────── */
  const gb = $("[data-giscus]");
  if (gb) {
    const s = d.createElement("script");
    s.src = "https://giscus.app/client.js";
    Object.entries({
      "data-repo": gb.dataset.repo, "data-repo-id": gb.dataset.repoId,
      "data-category": gb.dataset.category, "data-category-id": gb.dataset.categoryId,
      "data-mapping": "specific", "data-term": "Guestbook", "data-strict": "1",
      "data-reactions-enabled": "1", "data-emit-metadata": "0", "data-input-position": "top",
      "data-theme": root.dataset.theme === "dark" ? "noborder_dark" : "noborder_light",
      "data-lang": "en", "data-loading": "lazy",
    }).forEach(([k, v]) => s.setAttribute(k, v));
    s.crossOrigin = "anonymous";
    s.async = true;
    gb.appendChild(s);
    addEventListener("hideout:theme", (e) => {
      const f = $("iframe.giscus-frame");
      if (f) f.contentWindow.postMessage({ giscus: { setConfig: { theme: e.detail === "dark" ? "noborder_dark" : "noborder_light" } } }, "https://giscus.app");
    });
  }

  /* ───────────── Logo wall: tap/click toggles the name (touch has no hover) */
  const orgs = $$(".org");
  orgs.forEach((b) => b.addEventListener("click", () => {
    const open = !b.classList.contains("open");
    orgs.forEach((o) => o.classList.remove("open"));
    b.classList.toggle("open", open);
  }));
  d.addEventListener("click", (e) => { if (!e.target.closest(".org")) orgs.forEach((o) => o.classList.remove("open")); });
  d.addEventListener("keydown", (e) => { if (e.key === "Escape") orgs.forEach((o) => o.classList.remove("open")); });

  /* ───────────── Bug sounds ─────────────
     Tiny 8-bit effects synthesised with the Web Audio API (no files).
     OFF by default; the visitor turns them on with the speaker button (or m).
     Nothing is created or played until sound is ON, and the AudioContext is
     only started inside a user gesture (browser autoplay rules). */
  const sound = (() => {
    let on = store.get("sound") === "on";
    let ctx = null, master = null, noiseBuf = null;
    const btn = $(".sound-btn");

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.8;
        master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }
    // If sound was left ON, wake the audio engine on the first real interaction.
    const wake = () => { if (on) ensure(); };
    addEventListener("pointerdown", wake, { passive: true, capture: true });
    addEventListener("keydown", wake, { capture: true });

    function tone({ type = "square", f0, f1 = f0, dur = 0.08, vol = 0.05, delay = 0 }) {
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.03);
    }
    function noise({ dur = 0.1, vol = 0.04, freq = 1200, delay = 0 }) {
      const t = ctx.currentTime + delay;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf;
      f.type = "lowpass";
      f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(master);
      s.start(t);
      s.stop(t + dur + 0.02);
    }
    const fx = {
      land:   () => { tone({ f0: 190, f1: 70, dur: 0.09, vol: 0.06 }); noise({ dur: 0.05, vol: 0.03, freq: 900 }); },
      bounce: () => tone({ f0: 260, f1: 150, dur: 0.05, vol: 0.035 }),
      step:   () => tone({ type: "triangle", f0: 480 + Math.random() * 120, dur: 0.016, vol: 0.02 }),
      pick:   () => tone({ f0: 330, f1: 780, dur: 0.07, vol: 0.045 }),
      rocket: () => { tone({ type: "sawtooth", f0: 80, f1: 260, dur: 0.32, vol: 0.03 }); noise({ dur: 0.45, vol: 0.045, freq: 700 }); },
      chute:  () => { noise({ dur: 0.16, vol: 0.035, freq: 2600 }); tone({ type: "triangle", f0: 950, f1: 420, dur: 0.2, vol: 0.04, delay: 0.03 }); },
      note:   () => { tone({ f0: 880, dur: 0.045, vol: 0.03 }); tone({ f0: 1320, dur: 0.06, vol: 0.03, delay: 0.06 }); },
      on:     () => { tone({ f0: 660, dur: 0.05, vol: 0.04 }); tone({ f0: 990, dur: 0.07, vol: 0.04, delay: 0.06 }); },
    };
    function play(name) {
      if (!on || !ctx || ctx.state !== "running" || !fx[name]) return; // OFF means silent, always
      try { fx[name](); } catch (_) { /* never break the page for a beep */ }
    }
    function paint() {
      root.dataset.sound = on ? "on" : "off";
      if (btn) {
        btn.setAttribute("aria-pressed", String(on));
        btn.title = "Bug sounds: " + (on ? "on" : "off");
      }
    }
    function set(v) {
      on = v;
      store.set("sound", v ? "on" : "off");
      paint();
      if (v) { ensure(); setTimeout(() => play("on"), 30); }
      else if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
    }
    paint();
    return { play, set, toggle: () => set(!on), get on() { return on; } };
  })();

  /* ───────────── The bug ─────────────
     A tiny pixel bug that lives on the footer line.
     · Walks: strolls, pauses, looks around (transform only).
     · Arrives: drops from the top of the screen once per page load, the
       first time its line is on screen; lands with a small bounce.
     · Drag it (mouse or touch) and let go: it falls back with gravity. From
       high up it randomly gets a pixel rocket or a pixel parachute.
     · Click / Enter: it says something.
     · prefers-reduced-motion: no flight, it simply stays put. */
  const bug = $(".mascot");
  if (bug) {
    const foot = bug.parentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const W = 34, H = 24;          // sprite box, px
    const RH = 26;                 // rocket height under the bug, px
    const G = 2600;                // gravity, px/s²
    const now = () => performance.now();
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    let mode = "walk";             // walk | air | drag
    let gear = "";                 // "" | rocket | chute
    let raf = 0, last = 0, visible = false, dropped = false, held = false;
    // walking (footer coordinates)
    let x = 40, target = 40, face = 1, speed = 26, waitUntil = 0;
    // flight (viewport coordinates of the sprite's top-left)
    let px = 0, py = 0, vx = 0, vy = 0, homeX = 0, bounces = 0, airT = 0;
    let grab = null, suppressClick = false, stepAcc = 0;

    const fx = d.createElement("div");
    fx.className = "bug-fx";
    fx.setAttribute("aria-hidden", "true");
    d.body.appendChild(fx);
    const particles = [];

    const span = () => Math.max(0, foot.clientWidth - W);
    const groundY = () => foot.getBoundingClientRect().top - H; // sprite top when standing on the line
    const footLeft = () => foot.getBoundingClientRect().left;
    const setFace = (f) => { if (f !== face) { face = f; bug.style.setProperty("--face", f); } };
    const placeWalk = () => bug.style.setProperty("--x", x.toFixed(1) + "px");
    const placeAir = () => {
      bug.style.setProperty("--fx", px.toFixed(1) + "px");
      bug.style.setProperty("--fy", py.toFixed(1) + "px");
    };
    const squash = () => { bug.classList.remove("squash"); void bug.offsetWidth; bug.classList.add("squash"); };

    // ── talking (click / Enter)
    const quips = [
      "Never trust user input. Including mine.",
      "I'm not a bug. I'm an undocumented feature.",
      "Have you tried ' OR 1=1-- - ?",
      "Read the source. Then read it again.",
      "${IFS} is just a space in disguise.",
      "Recon is most of the hunt.",
      "Press ? — I know some shortcuts.",
      "Running on coffee. Type it anywhere.",
      "Go on, pick me up. I packed a parachute.",
    ];
    let qi = Math.floor(Math.random() * quips.length);
    function talk() {
      let say = $(".mascot-say", bug);
      if (!say) { say = d.createElement("span"); say.className = "mascot-say"; say.setAttribute("role", "status"); bug.appendChild(say); }
      say.textContent = quips[qi++ % quips.length];
      bug.classList.add("talking");
      clearTimeout(bug._t);
      bug._t = setTimeout(() => { say.remove(); bug.classList.remove("talking"); }, 3600);
    }
    bug.addEventListener("click", (e) => {
      if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
      talk();
    });

    // ── walking
    function pick() {
      const w = span();
      const s = Math.random() < 0.25 ? w * (0.5 + Math.random() * 0.4) : 60 + Math.random() * 180;
      let t = x + (Math.random() < 0.5 ? -s : s);
      if (t < 8 || t > w - 8) t = x - (t - x);
      target = clamp(t, 8, Math.max(8, w - 8));
      speed = 18 + Math.random() * 22;
    }
    function walkStep(dt, t) {
      if (held || t < waitUntil || reduce.matches) { bug.classList.remove("walking"); return; }
      const dx = target - x;
      if (Math.abs(dx) < 1) {
        bug.classList.remove("walking");
        waitUntil = t + 900 + Math.random() * 3200;
        if (Math.random() < 0.35) setTimeout(() => setFace(-face), 500 + Math.random() * 700);
        pick();
        return;
      }
      setFace(dx > 0 ? 1 : -1);
      const ease = Math.min(1, Math.abs(dx) / 30, 0.35 + (t - waitUntil) / 600);
      const stepLen = Math.min(Math.abs(dx), speed * ease * dt);
      x += Math.sign(dx) * stepLen;
      stepAcc += stepLen;
      if (stepAcc > 14) { stepAcc = 0; sound.play("step"); }
      bug.classList.add("walking");
      placeWalk();
    }

    // ── switching between "standing on the line" and "in the air"
    function takeOff() {
      const r = bug.getBoundingClientRect();
      px = r.left; py = r.top; vx = 0; vy = 0; bounces = 0;
      mode = "air";
      bug.classList.add("airborne");
      bug.classList.remove("walking", "pre-drop");
      placeAir();
    }
    function setGear(g) {
      if (g && g !== gear) sound.play(g);   // "rocket" | "chute"
      gear = g;
      bug.classList.toggle("rocket", g === "rocket");
      bug.classList.toggle("chute", g === "chute");
      bug.style.setProperty("--tilt", "0deg");
    }
    function land() {
      x = clamp(px - footLeft(), 0, span());
      mode = "walk";
      bug.classList.remove("airborne", "dragging", "walking");
      bug.style.setProperty("--tilt", "0deg");
      if (gear === "chute") { // fold the parachute away
        bug.classList.add("chute-off");
        setTimeout(() => bug.classList.remove("chute", "chute-off"), 420);
      } else bug.classList.remove("chute");
      bug.classList.remove("rocket");
      gear = "";
      placeWalk();
      squash();
      sound.play("land");
      waitUntil = now() + 1400 + Math.random() * 1600;
      pick();
    }

    // ── particles (rocket exhaust, landing dust): tiny ink squares
    function emit(x0, y0, n, spreadX, vyMin, vyMax, life) {
      for (let i = 0; i < n && particles.length < 48; i++) {
        const el = d.createElement("i");
        fx.appendChild(el);
        particles.push({ el, x: x0, y: y0, vx: (Math.random() - 0.5) * spreadX, vy: vyMin + Math.random() * (vyMax - vyMin), life, max: life });
      }
    }
    function stepParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { p.el.remove(); particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.96;
        p.el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px)`;
        p.el.style.opacity = (p.life / p.max).toFixed(2);
      }
    }

    // ── flight
    function airStep(dt) {
      const ground = groundY();
      airT += dt;
      if (gear === "chute") {
        vy += (95 - vy) * Math.min(1, dt * 3);                 // gentle terminal speed
        const sway = Math.sin(airT * 1.7);
        vx = sway * 40 + (homeX - px) * 0.12;                  // drift, slowly homing
        bug.style.setProperty("--tilt", (sway * 9).toFixed(1) + "deg");
      } else if (gear === "rocket") {
        const dist = ground - RH - py;
        const want = Math.min(460, 70 + dist * 1.2);           // brake harder near the line
        vy += (want - vy) * Math.min(1, dt * 4);
        vx += ((homeX - px) * 2.4 - vx) * Math.min(1, dt * 3); // steer back home
        bug.style.setProperty("--tilt", clamp(vx * 0.04, -12, 12).toFixed(1) + "deg");
        if (Math.random() < 0.8) emit(px + W / 2 - 1, py + H + RH - 4, 1, 40, 120, 220, 0.35);
      } else {
        vy = Math.min(vy + G * dt, 2600);                      // plain gravity
        vx *= Math.pow(0.55, dt);                              // a little air drag
      }
      px += vx * dt;
      py += vy * dt;
      const maxX = Math.max(0, innerWidth - W);
      if (px < 0) { px = 0; vx = Math.abs(vx) * 0.5; }
      if (px > maxX) { px = maxX; vx = -Math.abs(vx) * 0.5; }
      if (py < 0 && vy < 0) { py = 0; vy = Math.abs(vy) * 0.25; }  // soft ceiling: never lost off the top
      if (gear === "rocket" && py >= ground - RH) {             // touchdown: rocket goes, bug hops off
        py = ground - RH;
        emit(px + W / 2, ground + H - 2, 8, 220, -60, -10, 0.45);
        setGear("");
        vy = 40; vx = 0;
        bug.classList.add("rocket-off");
        setTimeout(() => bug.classList.remove("rocket-off"), 300);
      } else if (py >= ground) {
        py = ground;
        if (gear === "" && vy > 280 && bounces < 3) {           // bounce, smaller each time
          vy = -vy * 0.32; vx *= 0.6; bounces++;
          squash();
          sound.play("bounce");
          if (bounces === 1) emit(px + W / 2, ground + H - 2, 5, 160, -50, -10, 0.35);
        } else { placeAir(); land(); return; }
      }
      placeAir();
    }

    // ── one loop for everything
    function frame() {
      const t = now();
      const dt = Math.min(0.033, (t - (last || t)) / 1000);
      last = t;
      if (mode === "air") airStep(dt);
      else if (mode === "walk") walkStep(dt, t);
      stepParticles(dt);
      if (mode === "walk" && !visible && !particles.length) { raf = 0; last = 0; bug.classList.remove("walking"); return; }
      raf = requestAnimationFrame(frame);
    }
    const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };

    // ── arrival: fall from above the viewport, once
    function dropIn() {
      if (dropped) return;
      dropped = true;
      if (reduce.matches) { bug.classList.remove("pre-drop"); return; }
      takeOff();
      setGear("");
      px = clamp(footLeft() + x, 0, innerWidth - W);
      py = -H - 30;
      vy = 0; vx = 0; airT = 0;
      placeAir();
      start();
    }

    // ── dragging (pointer events: mouse, pen, touch)
    bug.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const wasWalking = mode === "walk";
      if (wasWalking) { takeOff(); homeX = px; }
      else if (!homeX) homeX = px;
      mode = "drag";
      setGear("");
      bug.classList.remove("chute-off");
      bug.classList.add("dragging", "walking");
      sound.play("pick");
      grab = { dx: e.clientX - px, dy: e.clientY - py, x0: e.clientX, y0: e.clientY, moved: false, wasWalking, id: e.pointerId, hist: [{ x: e.clientX, y: e.clientY, t: now() }] };
      try { bug.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      root.classList.add("bug-dragging");
      start();
    });
    bug.addEventListener("pointermove", (e) => {
      if (mode !== "drag" || !grab || e.pointerId !== grab.id) return;
      if (!grab.moved && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) > 5) grab.moved = true;
      px = clamp(e.clientX - grab.dx, 0, Math.max(0, innerWidth - W));
      py = clamp(e.clientY - grab.dy, 0, Math.max(0, groundY()));
      setFace(e.movementX < 0 ? -1 : e.movementX > 0 ? 1 : face);
      grab.hist.push({ x: e.clientX, y: e.clientY, t: now() });
      if (grab.hist.length > 6) grab.hist.shift();
      placeAir();
    });
    function release(e) {
      if (mode !== "drag" || !grab || (e && e.pointerId !== grab.id)) return;
      root.classList.remove("bug-dragging");
      bug.classList.remove("dragging", "walking");
      const g = grab;
      grab = null;
      if (!g.moved) {                       // it was a click/tap: put it back, let it talk
        if (g.wasWalking) { mode = "walk"; bug.classList.remove("airborne"); placeWalk(); }
        else mode = "air";
        return;
      }
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (reduce.matches) { py = groundY(); land(); return; }
      // throw velocity from the last ~100 ms of movement
      const h0 = g.hist[0], h1 = g.hist[g.hist.length - 1], span_t = Math.max(16, h1.t - h0.t) / 1000;
      vx = clamp((h1.x - h0.x) / span_t, -1400, 1400);
      vy = clamp((h1.y - h0.y) / span_t, -1400, 1400);
      bounces = 0; airT = 0;
      mode = "air";
      const height = groundY() - py;
      if (height > 150) {                   // high enough for a special descent
        setGear(Math.random() < 0.5 ? "rocket" : "chute");
        vy = clamp(vy, -260, 60);           // a little upward pop, then the gear takes over
        if (gear === "chute") vx *= 0.3;
      } else setGear("");
    }
    bug.addEventListener("pointerup", release);
    bug.addEventListener("pointercancel", release);
    bug.addEventListener("lostpointercapture", release);

    // hover / focus pauses the stroll
    ["mouseenter", "focus"].forEach((ev) => bug.addEventListener(ev, () => { held = true; }));
    ["mouseleave", "blur"].forEach((ev) => bug.addEventListener(ev, () => { held = false; }));

    // keep things sane on resize / tab switches
    addEventListener("resize", () => {
      x = Math.min(x, span()); target = Math.min(target, span());
      if (mode === "walk") placeWalk();
      else { px = clamp(px, 0, Math.max(0, innerWidth - W)); placeAir(); }
    }, { passive: true });
    d.addEventListener("visibilitychange", () => {
      if (d.hidden) { stop(); if (mode === "air") { py = groundY(); land(); } }
      else if (visible || mode !== "walk") start();
    });

    // init
    x = Math.min(span() * 0.12 + 20, span());
    placeWalk();
    pick();
    if (!reduce.matches) bug.classList.add("pre-drop");
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((en) => {
        visible = en[0].isIntersecting;
        if (visible) { dropIn(); start(); }
      }).observe(foot);
    } else { visible = true; dropIn(); start(); }
  }

  /* ───────────── The bug talks — in the tab title, only while you're away ─────────────
     While the visitor is on the page the tab shows the real <title> (also the
     one search engines and link previews use). When they switch to another
     tab, the bug borrows the title for a line that fits the page they left;
     after a while away it calls once more; the moment they return, the real
     title is back. Nothing is ever shown on the page itself. */
  (() => {
    const base = d.title;
    const L = {
      home: ["Hey... don't leave me hanging", "Youssef Wael's Blog", "0xGh4zy"],
      about: ["So, you want to know about Youssef?", "A little background check?", "That's classified. Just kidding."],
      post: ["Interesting choice...", "Someone's doing some reading.", "Careful, this rabbit hole goes deep.", "Another curious mind."],
      list: ["Looking for something interesting?", "Pick something. I won't judge."],
      lost: ["404? Even I get lost sometimes."],
      back: ["Already back?", "Missed me?"],
      rare: ["Got my eyes on you 👀", "You again?", "I saw you looking around 👀", "Have you had coffee yet? ☕", "I live here, you know."],
    };
    const STILL = "I'm still here 👀";

    function pick(pool) {
      let recent = [];
      try { recent = JSON.parse(store.get("recent") || "[]"); } catch (_) { recent = []; }
      const fresh = pool.filter((l) => !recent.includes(l));
      const from = fresh.length ? fresh : pool;
      const line = from[Math.floor(Math.random() * from.length)];
      recent.push(line);
      store.set("recent", JSON.stringify(recent.slice(-6)));
      return line;
    }

    const path = location.pathname;
    const page =
      d.body.classList.contains("e404-page") ? "lost" :
      path === "/" || path === "/index.html" ? "home" :
      path.startsWith("/about") ? "about" :
      path.startsWith("/posts/") ? "post" :
      /^\/(archives|tags|categories)\//.test(path) ? "list" : "home";

    const ss = {
      get: (k) => { try { return sessionStorage.getItem("hideout:" + k); } catch (_) { return null; } },
      set: (k, v) => { try { sessionStorage.setItem("hideout:" + k, v); } catch (_) { /* ignore */ } },
    };
    const navEntry = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
    let isBack = !!navEntry && navEntry.type === "back_forward";
    const newSession = !ss.get("session");
    const visits = parseInt(store.get("visits") || "0", 10) || 0;
    if (newSession) { ss.set("session", "1"); store.set("visits", String(visits + 1)); }
    let welcomeBack = newSession && visits > 0 && page === "home";   // returning visitor, new visit

    function awayLine() {
      if (welcomeBack) { welcomeBack = false; return "Youssef Wael's Blog"; }
      if (isBack) { isBack = false; return pick(L.back); }
      if (page !== "lost" && Math.random() < 0.12) return pick(L.rare);
      return pick(L[page]);
    }

    let stillTimer = 0;
    d.addEventListener("visibilitychange", () => {
      clearTimeout(stillTimer);
      if (d.hidden) {
        d.title = awayLine();
        stillTimer = setTimeout(() => { if (d.hidden) d.title = STILL; }, 25000);
      } else {
        d.title = base;
      }
    });
    // safety: whatever happens, the real title is restored when the page is shown
    addEventListener("pageshow", (e) => { if (e.persisted) { isBack = true; d.title = base; } });
  })();

  /* ───────────── Keyboard shortcuts + easter eggs ───────────── */
  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  const go = { h: "/", a: "/about/" };
  let gPending = 0;
  let buffer = "";
  const konami = "ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a";
  let kseq = [];

  d.addEventListener("keydown", (e) => {
    // Konami works everywhere except form fields
    if (!typing(e.target)) {
      kseq.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      kseq = kseq.slice(-10);
      if (kseq.join(",") === konami) { inkMode(); kseq = []; }
    }
    if (e.key === "k" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openDialog("search"); return; }
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if ($("dialog[open]")) return;

    // "whoami" typed anywhere
    if (e.key.length === 1) {
      buffer = (buffer + e.key.toLowerCase()).slice(-12);
      if (buffer.endsWith("whoami")) { toast("0xgh4zy — " + "uid=1337(researcher) gid=1337(hideout)"); buffer = ""; return; }
      if (buffer.endsWith("coffee")) { brew(); buffer = ""; return; }
      if (buffer.endsWith("sudo")) { toast("0xgh4zy is not in the sudoers file. This incident will be reported."); buffer = ""; return; }
    }

    if (gPending && Date.now() - gPending < 1200) {
      gPending = 0;
      if (go[e.key]) { location.href = go[e.key]; }
      return;
    }
    switch (e.key) {
      case "/": e.preventDefault(); openDialog("search"); break;
      case "?": e.preventDefault(); openDialog("keys"); break;
      case "t": toggleTheme(); toast(root.dataset.theme === "dark" ? "Lights off." : "Lights on."); break;
      case "x": location.href = "/random/"; break;
      case "m": sound.toggle(); toast(sound.on ? "Bug sounds on." : "Bug sounds off."); break;
      case "g": gPending = Date.now(); break;
    }
  });

  // Easter egg: type "coffee" anywhere.
  let cups = 0;
  function brew() {
    cups++;
    const lines = [
      "HTTP/1.1 418 I'm a teapot — just kidding. Brewing coffee…",
      "Cup #2. The payloads are getting more creative.",
      "Cup #3. Now we read the source code.",
      "Cup #4. Okay, that's enough. Go sleep.",
    ];
    toast("☕ " + lines[Math.min(cups, lines.length) - 1]);
    const n = Math.min(14, 4 + cups * 3);
    for (let i = 0; i < n; i++) {
      const b = d.createElement("span");
      b.className = "bean";
      b.textContent = "☕";
      b.style.left = Math.random() * 100 + "vw";
      b.style.animationDelay = Math.random() * 0.8 + "s";
      b.style.fontSize = 14 + Math.random() * 14 + "px";
      d.body.appendChild(b);
      setTimeout(() => b.remove(), 3200);
    }
  }

  function inkMode() {
    root.classList.toggle("ink-mode");
    let st = d.getElementById("ink-style");
    if (!st) {
      st = d.createElement("style");
      st.id = "ink-style";
      st.textContent = ".ink-mode body{filter:invert(1)}.ink-mode img{filter:invert(1)}";
      d.head.appendChild(st);
    }
    toast(root.classList.contains("ink-mode") ? "↑↑↓↓←→←→BA — inverted." : "Back to normal.");
  }

  /* ───────────── Init ───────────── */
  // For people who open the console — they're our people.
  try {
    console.log(
      "%c■ 0xGh4zy%c\nDon't Learn to Hack, but Hack to Learn.\nYou're poking around — good. Try robots.txt.",
      "font:700 20px serif", "font:12px monospace;color:inherit"
    );
  } catch (e) { /* ignore */ }
})();
