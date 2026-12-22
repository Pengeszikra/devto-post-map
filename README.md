# dev.to/pengeszikra :: post map

An interactive mind map of every post on [dev.to/pengeszikra](https://dev.to/pengeszikra), from Aug 2020 to Dec 22, 2026, showing why each post connects to the others.

**[→ Open the interactive map](https://devto-post-map.vercel.app/)**

[![Post map](mindmap.svg)](https://pengeszikra.github.io/devto-post-map/mindmap.svg)

- 76 posts in 13 threads, with 131 connections (includes posts published under The Startup Café and The Third Cup)
- Solid line: the post links or cites the other one. Dashed line: inferred.
- The outer columns hold the GitHub repos, npm packages and crates.io crates the posts link, install or mention, wired to those posts; click one to see which posts point to it. Dashed crate lines mean the post only names the crate.
- Click a post, or move with ← ↑ → ↓, to see its 3-sentence summary and the reason for each connection.
- `index.html` is a single self-contained file: pure HTML, no build step.

## Updating

After editing the data in `index.html`, run `node build-svg.mjs` to regenerate `mindmap.svg` from it.


Download the new bundle, then run `./publish.sh` in this repo. It takes the newest `.zip` in `~/Downloads`, or a path you pass to it, copies in the files, commits and pushes.
