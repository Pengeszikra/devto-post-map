#!/usr/bin/env node
// Build index.html, mindmap.svg and the README figures from data/*.jsonl and src/.
// Usage: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { svgMap } from './build-svg.mjs';

const at = f => new URL('./' + f, import.meta.url);
const read = f => readFileSync(at(f), 'utf8');
const rows = f => read(`data/${f}.jsonl`).split('\n').filter(l => l.trim()).map((l, i) => {
  try { return JSON.parse(l); } catch (e) { throw new Error(`data/${f}.jsonl line ${i + 1}: ${e.message}`); }
});

const HUBS = rows('hubs'), LINKS = rows('links'), CODE = rows('code'), CLINKS = rows('code-links');
const POSTS = rows('posts').map(p => ({ ...p, tags: p.tags.split(' ').filter(Boolean) }));
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const when = d => { const m = /^(\w{3})(?: (\d+),)? (\d{4})$/.exec(d); return m && MONTHS.includes(m[1]) ? +m[3] * 372 + MONTHS.indexOf(m[1]) * 31 + +(m[2] || 1) : NaN; };
const newestFirst = (a, b) => when(b.date) - when(a.date);
const VIDEOS = rows('videos').sort(newestFirst);
const ILLU = Object.fromEntries(rows('illu').map(x => [x.id, x.svg]));

// checks: a typo in the data should stop the build, not break the page
const errors = [];
const dup = (name, list) => { const seen = new Set(); list.forEach(x => { if (seen.has(x.id)) errors.push(`${name}: duplicate id ${x.id}`); seen.add(x.id); }); return seen; };
const hub = dup('hubs', HUBS), post = dup('posts', POSTS), code = dup('code', CODE); dup('videos', VIDEOS);
const need = (ok, msg) => { if (!ok) errors.push(msg); };
POSTS.forEach(p => { need(p.id === 'va' || hub.has(p.hub), `posts ${p.id}: unknown hub ${p.hub}`); need(when(p.date), `posts ${p.id}: bad date ${p.date}`); need(p.sum, `posts ${p.id}: no summary`); });
LINKS.forEach(l => { [l.a, l.b].forEach(x => need(post.has(x) || hub.has(x), `links ${l.a}-${l.b}: unknown id ${x}`)); need(l.k === 'e' || l.k === 'i', `links ${l.a}-${l.b}: kind must be e or i`); });
CODE.forEach(c => { need(c.posts.length, `code ${c.id}: no posts`); c.posts.forEach(x => need(post.has(x), `code ${c.id}: unknown post ${x}`)); });
CLINKS.forEach(l => { need(post.has(l.a) || code.has(l.a), `code-links: unknown ${l.a}`); need(code.has(l.b), `code-links: unknown ${l.b}`); });
VIDEOS.forEach(v => { need(hub.has(v.hub), `videos ${v.id}: unknown hub ${v.hub}`); need(when(v.date), `videos ${v.id}: bad date ${v.date}`); v.posts.forEach(p => need(post.has(p.a), `videos ${v.id}: unknown post ${p.a}`)); });
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

const LAST_DATE = POSTS.filter(p => p.date.includes(',')).sort(newestFirst)[0].date;
const data = { HUBS, POSTS, LINKS, CODE, CLINKS, VIDEOS, ILLU, LAST_DATE };
const inject = MAP_W => read('src/app.js').replace('/*DATA*/', () => `const MAP_W = ${MAP_W};\n` + Object.entries(data).map(([k, v]) => `const ${k} = ${JSON.stringify(v).replace(/<\//g, '<\\/')};`).join('\n'));

const page = read('src/fonts.html') + read('src/markup.html') + inject(2940) + read('src/tail.html');
const json = JSON.stringify(page).replace(/<\//g, '<\\u002F');
writeFileSync(at('index.html'), read('src/shell.html').replace('%%TEMPLATE%%', () => json));
writeFileSync(at('mindmap.svg'), svgMap(inject(1900)));

const n = k => CODE.filter(c => c.kind === k).length;
const readme = read('README.md')
  .replace(/from Aug 2020 to [^,]+, \d{4}/, `from Aug 2020 to ${LAST_DATE}`)
  .replace(/- \d+ posts in \d+ threads, with \d+ connections/, `- ${POSTS.length} posts in ${HUBS.length} threads, with ${LINKS.length} connections`)
  .replace(/- \d+ YouTube videos/, `- ${VIDEOS.length} YouTube videos`);
writeFileSync(at('README.md'), readme);
console.log(`built: ${POSTS.length} posts, ${HUBS.length} threads, ${LINKS.length} links, ${n('repo')} repos, ${n('npm')} npm, ${n('crate')} crates, ${VIDEOS.length} videos, to ${LAST_DATE}`);
