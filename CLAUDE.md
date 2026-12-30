# devto-post-map

Interactive map of pengeszikra's dev.to posts, repos and YouTube videos. Vercel serves `index.html`.

## Keep the context small
- **Never read or edit** `index.html`, `mindmap.svg` (generated) or `src/shell.html`, `src/fonts.html` (300 KB of bundled libraries and fonts).
- A content update needs only `data/`. Do not read whole data files: `grep '"id":"va"' data/posts.jsonl` for one record, `grep -oE '"(id|label)":"[^"]*"' data/posts.jsonl` for the ids.
- One update = one new session. Everything it needs is in this file and in the `sync.mjs` output.

## Update
1. `node sync.mjs` refreshes reactions, stars and versions, and lists what is new, one line each. Full texts of new items are in `.inbox/`; read only those.
2. Append one line per new item to the files below. Put things that do not belong on the map in `data/skip.json`.
3. `node build.mjs` checks the ids and dates, then builds. Dates and counts on the page are computed.
4. `./publish.sh` builds, commits and pushes. Only when the user asks.

## Records (JSON, one per line)
- `posts`: `{id, hub, label (max ~30 chars), title, date "Dec 29, 2026", slug, tags "a b", r, read: true if the full text was read, sum: 3 sentences}`. Org posts have `org/slug`. Order inside a hub is the order on the map.
- `links`: `{a, b, k: "e" linked/cited/same project | "i" inferred, reason: one sentence}`. Never mark an inferred link `e`.
- `code`: `{id "r:name"|"n:name"|"c:name", kind repo|npm|crate, name, url, meta, desc, live, posts: [ids]}`, plus a line per post in `code-links`: `{a: post, b: code id, k: "repo"|"npm"|"crate" linked | "mention" named only | "pub" repo → package}`.
- `videos`: `{id: YouTube id, hub, title, date, sec, short?: true, posts: [{a: post, k: "e" post embeds it or its description links the post | "i"}], note: 1–2 sentences}`. `posts: []` hangs it on its hub.
- `hubs`: `{id, side L|R, h: hue, name, blurb}`. `illu` (optional): `{id: post, svg: line drawing, viewBox 0 0 250 100}`.
- Texts are English and address the author as "you".

## Code
`src/app.js` layout, state, keys, player · `src/markup.html` template (`{{ }}`, `sc-for`, `sc-if`) · `build-svg.mjs` static SVG.
