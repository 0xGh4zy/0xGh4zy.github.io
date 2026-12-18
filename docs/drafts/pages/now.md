---
title: Now
permalink: /now/
eyebrow: "/now · a nownownow.com page"
prose: true
lang: en
updated: 2026-12-17
lede: What I'm focused on at this point in my life. If you haven't heard from me in a while, this is probably why.
description: What Youssef Wael (0xGh4zy) is learning, researching, building and exploring right now.
# ── Edit these; the homepage "Right now" card reads them too. ──
now:
  - label: Learning
    text: Working through the Hack The Box Web Penetration Tester path (CWES) — one skills assessment at a time.
  - label: Researching
    text: Injection classes — SQL and OS command injection, and how filters and blacklists fail.
  - label: Building
    text: This site — The Researcher's Hideout.
  - label: Exploring
    text: Bug bounty programs and real-world web targets.
---

{% for item in page.now %}
## {{ item.label }}

{{ item.text }}
{% endfor %}

---

*Last updated {{ page.updated | date: "%Y-%m-%d" }}. This is a [/now page](https://nownownow.com/about) — an IndieWeb idea by Derek Sivers.*
