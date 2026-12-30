#!/usr/bin/env node
// Compare dev.to, GitHub, YouTube, npm and crates.io with data/.
// Known records get fresh numbers (reactions, stars, versions). New ones are only listed, briefly,
// and their full text goes to .inbox/, so an assistant reads just what is new.
// Usage: node sync.mjs [--dry]
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const USER = 'pengeszikra', CHANNEL = 'UC6fVWKd8JneQu18wTi-ZBrA', DRY = process.argv.includes('--dry');
const at = f => new URL('./' + f, import.meta.url);
const rows = f => readFileSync(at(`data/${f}.jsonl`), 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const save = (f, list) => DRY || writeFileSync(at(`data/${f}.jsonl`), list.map(x => JSON.stringify(x)).join('\n') + '\n');
const wait = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, tries = 3) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'post-map-sync', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(20000) });
  if (r.status === 429 && tries > 1) { await wait(4000); return get(url, tries - 1); }
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};
const json = async url => (await get(url)).json();
const day = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const inbox = (name, text) => { mkdirSync(at('.inbox'), { recursive: true }); writeFileSync(at(`.inbox/${name}`), text); return `.inbox/${name}`; };

const posts = rows('posts'), code = rows('code'), videos = rows('videos');
const skip = JSON.parse(readFileSync(at('data/skip.json'), 'utf8'));
const tail = s => s.split('/').pop();
const bySlug = new Map(posts.map(p => [tail(p.slug), p]));
const news = []; let changed = 0;
const set = (o, k, v) => { if (v != null && o[k] !== v) { o[k] = v; changed++; } };
rmSync(at('.inbox'), { recursive: true, force: true });

async function devto() {
  const list = [];
  for (let page = 1; ; page++) { const part = await json(`https://dev.to/api/articles?username=${USER}&per_page=100&page=${page}`); list.push(...part); if (part.length < 100) break; }
  for (const a of list) {
    const p = bySlug.get(a.slug);
    if (p) { set(p, 'r', a.public_reactions_count); continue; }
    if (skip.posts.includes(a.slug)) continue;
    const full = await json(`https://dev.to/api/articles/${a.id}`), md = full.body_markdown;
    const uniq = re => [...new Set([...md.matchAll(re)].map(m => m[1]))];
    const own = uniq(/dev\.to\/[\w-]+\/([\w-]+)/g).map(s => bySlug.get(s)?.id).filter(Boolean);
    const repos = uniq(new RegExp(`(?:github\\.com/${USER}|${USER}\\.github\\.io)/([\\w.-]+)`, 'gi')), vids = uniq(/(?:v=|youtu\.be\/|shorts\/|embed\/|youtube )([\w-]{11})\b/g);
    const slug = a.path.slice(1).replace(new RegExp(`^${USER}/`), '');
    news.push(`POST  ${day(a.published_at)} | ${a.title} | slug ${slug} | tags ${a.tag_list.join(' ')} | r ${a.public_reactions_count}${own.length ? ' | links posts ' + own : ''}${repos.length ? ' | repos ' + repos : ''}${vids.length ? ' | videos ' + vids : ''} | text ${inbox(a.slug.slice(0, 50) + '.md', md)}`);
    await wait(400);
  }
}
async function github() {
  const list = [];
  for (let page = 1; ; page++) { const part = await json(`https://api.github.com/users/${USER}/repos?per_page=100&page=${page}`); list.push(...part); if (part.length < 100) break; }
  const known = new Map(code.filter(c => c.kind === 'repo').map(c => [c.name.toLowerCase(), c]));
  for (const r of list) {
    const c = known.get(r.name.toLowerCase());
    if (c) { if (!r.fork) set(c, 'meta', [r.language, r.stargazers_count ? `★ ${r.stargazers_count}` : ''].filter(Boolean).join(' · ')); }
    else if (!r.fork && !skip.repos.includes(r.name)) news.push(`REPO  ${day(r.created_at)} | ${r.name} | ${r.language || '-'} | ${r.description || '-'}${r.homepage ? ' | ' + r.homepage : ''}`);
  }
}
async function youtube() { // the feed holds the 15 newest videos: sync at least that often
  const xml = await (await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`)).text();
  const known = new Set([...videos.map(v => v.id), ...skip.videos]);
  const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  for (const [, e] of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const f = re => un((re.exec(e) || [, ''])[1]), id = f(/<yt:videoId>(.*?)</);
    if (known.has(id)) continue;
    const page = await (await get(`https://www.youtube.com/watch?v=${id}`)).text();
    const sec = (/"lengthSeconds":"(\d+)"/.exec(page) || [, '?'])[1], desc = f(/<media:description>([\s\S]*?)<\/media:description>/);
    const own = [...new Set([...desc.matchAll(/dev\.to\/[\w-]+\/([\w-]+)/g)].map(m => bySlug.get(m[1])?.id).filter(Boolean))];
    news.push(`VIDEO ${day(f(/<published>(.*?)</))} | ${f(/<title>(.*?)</)} | id ${id} | sec ${sec}${/\/shorts\//.test(e) ? ' | short' : ''}${own.length ? ' | links posts ' + own : ''}${desc ? ` | text ${inbox('video-' + id + '.txt', desc)}` : ''}`);
  }
}
async function versions() {
  await Promise.all(code.filter(c => /^v[\d.]+$/.test(c.meta) && c.kind === 'npm').map(async c => set(c, 'meta', 'v' + (await json(`https://registry.npmjs.org/${c.name}/latest`)).version)));
  for (const c of code.filter(c => c.kind === 'crate')) { set(c, 'meta', 'v' + (await json(`https://crates.io/api/v1/crates/${c.name}`)).crate.max_version); await wait(300); }
}
const jobs = { devto, github, youtube, versions };
const done = await Promise.allSettled(Object.values(jobs).map(f => f()));
done.forEach((r, i) => { if (r.status === 'rejected') console.log(`FAILED ${Object.keys(jobs)[i]}: ${r.reason.message}`); });
save('posts', posts); save('code', code);
console.log(`${changed} numbers ${DRY ? 'would change' : 'updated'}. ${news.length ? news.length + ' new:' : 'Nothing new.'}`);
if (news.length) console.log(news.join('\n'));
if (done.some(r => r.status === 'rejected')) process.exitCode = 1;
