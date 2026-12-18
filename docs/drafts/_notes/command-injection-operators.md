---
title: Command injection operators
description: The shell operators that chain an injected command onto the original one — and their URL-encoded forms.
date: 2026-12-17
stage: budding
tags: [command-injection, lab]
---

When user input lands inside a shell command, these operators let a second command run alongside the original. Filters usually blacklist some of them — so it's worth knowing all of them.

| Operator | Character | URL-encoded | Runs the injected command… |
| --- | --- | --- | --- |
| Semicolon | `;` | `%3b` | always |
| New line | `\n` | `%0a` | always |
| Background | `&` | `%26` | always (original runs in background) |
| Pipe | <code>&#124;</code> | `%7c` | always (output of the first becomes input) |
| AND | `&&` | `%26%26` | only if the first succeeds |
| OR | <code>&#124;&#124;</code> | `%7c%7c` | only if the first fails |
| Sub-shell | <code>``</code> | `%60%60` | inside the original command |
| Sub-shell | `$()` | `%24%28%29` | inside the original command |

In the [OS Command Injection skills assessment](/posts/command-injection/) `;` and `\n` were blocked but `&` went through.

When the injection point is *before* other arguments (e.g. the source path of `mv`), end the payload with `#` (`%23`) to comment out the rest of the line.

Next: [bypassing blacklisted characters](/garden/blacklist-bypass-shell/).
