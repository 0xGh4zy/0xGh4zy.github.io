---
title: "SQLi: when the payload needs a closing parenthesis"
description: A 500 on ' OR 1=1-- - but success on ') OR 1=1-- - means the input sits inside parentheses in the query.
date: 2026-12-17
stage: seedling
tags: [sqli]
---

Classic test payload breaks the query and the server answers **500**:

```
' OR 1=1-- -
```

That error is a signal, not a dead end: the quote escaped the string, but the syntax is still wrong. A common reason is that the input is wrapped in parentheses, e.g. `WHERE (code = '<input>')` or `WHERE (message LIKE '%<input>%')`. Close the parenthesis too:

```
') OR 1=1-- -
```

This exact pattern appeared twice — in the invitation-code check and in the message search — in the [SQLi skills assessment](/posts/sqli/).

Also notice: client-side validation (a format check in the browser) says nothing about the server. Send the request straight from a proxy.
