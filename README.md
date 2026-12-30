# dev.to/pengeszikra :: post map

An interactive mind map of every post on [dev.to/pengeszikra](https://dev.to/pengeszikra), from Aug 2020 to Dec 29, 2026, showing why each post connects to the others.

**[→ Open the interactive map](https://devto-post-map.vercel.app/)**

[![Post map](mindmap.svg)](https://pengeszikra.github.io/devto-post-map/mindmap.svg)

- 81 posts in 14 threads, with 145 connections (includes posts published under The Startup Café and The Third Cup)
- Solid line: the post links or cites the other one. Dashed line: inferred.
- The outer columns hold the GitHub repos, npm packages and crates.io crates the posts link, install or mention, wired to those posts; click one to see which posts point to it. Dashed crate lines mean the post only names the crate.
- 62 YouTube videos on a second layer (press V), wired to the posts they belong to, with a built-in player that keeps playing through the thread while you browse.
- Click a post, or move with ← ↑ → ↓, to see its 3-sentence summary and the reason for each connection.
- `index.html` is a single self-contained file. Only the video thumbnails and the player come from YouTube.

## Updating

```sh
node sync.mjs     # refresh reactions, stars and versions; list what is new
node build.mjs    # data/ + src/ → index.html, mindmap.svg, README figures
./publish.sh      # build, commit, push
```

Edit `data/*.jsonl` (one record per line), never `index.html`: it is generated. [CLAUDE.md](CLAUDE.md) has the record formats and the short workflow for an AI assistant.
