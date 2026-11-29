#!/usr/bin/env node
// Regenerate mindmap.svg (the static GitHub version) from the data inside index.html.
// Usage: node build-svg.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const tpl = JSON.parse(/<script type="__bundler\/template">([\s\S]*?)<\/script>/.exec(html)[1]);
const dc = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(tpl)[1];
// data + layout part only, with a narrower canvas (no code columns in the SVG)
let data = dc.slice(dc.indexOf('const W ='), dc.indexOf('class Component'));
data = data.replace(/const W = \d+, H = (\d+), CX = \d+,/, 'const W = 1900, H = $1, CX = 950,');
const D = new Function(data + '; return { W, H, CX, CY, LW, LH, HUBS, POSTS, LINKS, POS, HPOS, TREE, GEOM, POST_BY, HUB_BY };')();
const { W, H, CX, CY, LW, HUBS, POSTS, LINKS, POS, HPOS, TREE, GEOM, POST_BY, HUB_BY } = D;

// oklch(L C h) -> #rrggbb
const hex = (L, C, h) => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  return '#' + lin.map(v => { v = Math.max(0, Math.min(1, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
};
const hubHex = Object.fromEntries(HUBS.map(h => [h.id, hex(0.78, 0.12, h.h)]));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const postUrl = p => p.slug.includes('/') ? `https://dev.to/${p.slug}` : `https://dev.to/pengeszikra/${p.slug}`;
const MONO = 'ui-monospace,Menlo,Consolas,monospace';
const SANS = "'IBM Plex Sans Condensed','Arial Narrow',system-ui,sans-serif";
const INK = '#efe7d9', DIM = '#a49d94';
const nameOf = id => POST_BY[id] ? POST_BY[id].label : HUB_BY[id] ? HUB_BY[id].name : id;

const dates = POSTS.map(p => p.date);
const last = dates.filter(d => /\d+, \d{4}/.test(d)).sort((a, b) => new Date(b) - new Date(a))[0];
const root = POST_BY.va;
const out = [];
const vb = [-40, -90, W + 80, H + 160];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vb[2]}" height="${vb[3]}">`);
out.push(`<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#110e0b"></rect>`);
out.push(`<text x="0" y="-52" fill="${DIM}" font-size="13" letter-spacing="1" font-family="${MONO}">DEV.TO/PENGESZIKRA · AUG 2020 – ${esc(last.toUpperCase())}</text>`);
out.push(`<text x="0" y="-22" fill="${INK}" font-size="26" font-weight="600" font-family="${SANS}">Excavation map — ${POSTS.length} posts and why they connect</text>`);
out.push(`<g font-family="${MONO}" font-size="12" fill="${DIM}"><line x1="${W - 470}" y1="-30" x2="${W - 440}" y2="-30" stroke="${INK}" stroke-width="2"></line><text x="${W - 432}" y="-26">you linked / cited it</text><line x1="${W - 250}" y1="-30" x2="${W - 220}" y2="-30" stroke="${DIM}" stroke-width="2" stroke-dasharray="5 5"></line><text x="${W - 212}" y="-26">inferred</text></g>`);
out.push('<g fill="none">');
TREE.forEach(t => out.push(`<path d="${t.g.d}" stroke="${hubHex[t.hub]}" stroke-width="${t.leaf ? 1.3 : 2.2}" opacity="${t.leaf ? 0.45 : 0.6}"></path>`));
LINKS.forEach((l, i) => out.push(`<path d="${GEOM[i].d}" stroke="#d5cdc0" stroke-width="1.3" opacity="0.4"${l.k === 'i' ? ' stroke-dasharray="5 5"' : ''}><title>${esc(nameOf(l.a) + ' ↔ ' + nameOf(l.b) + ': ' + l.reason)}</title></path>`));
out.push('</g>');
const [rt, rsub] = root.title.split(': ');
const sub = rsub && rsub.length > 38 ? rsub.slice(0, 37) + '…' : rsub || '';
out.push(`<a href="${postUrl(root)}" target="_blank"><title>${esc(root.title)}</title><rect class="c" x="${CX - 130}" y="${CY - 60}" width="260" height="120" rx="10" fill="#26211a" stroke="${INK}" stroke-opacity="0.5"></rect><text x="${CX - 114}" y="${CY - 32}" fill="${DIM}" font-size="11" letter-spacing="1" font-family="${MONO}">ROOT · ${esc(root.date.toUpperCase())} · MANIFESTO</text><text class="t" x="${CX - 114}" y="${CY + 14}" fill="${INK}" font-size="25" font-weight="600" font-family="${SANS}">${esc(rt)}</text><text x="${CX - 114}" y="${CY + 36}" fill="#c2bdb5" font-size="13" font-family="${SANS}">${esc(sub)}</text></a>`);
HUBS.forEach(h => {
  const p = HPOS[h.id], c = hubHex[h.id], n = POSTS.filter(x => x.hub === h.id).length;
  out.push(`<g><title>${esc(h.blurb)}</title><rect x="${p.cx - 90}" y="${p.cy - 25}" width="180" height="50" rx="25" fill="#191511" stroke="${c}" stroke-width="1.5"></rect><text x="${p.cx}" y="${p.cy - 1}" fill="${c}" font-size="15" font-weight="600" text-anchor="middle" font-family="${SANS}">${esc(h.name)}</text><text x="${p.cx}" y="${p.cy + 15}" fill="${DIM}" font-size="10.5" text-anchor="middle" font-family="${MONO}">${n} posts</text></g>`);
});
POSTS.filter(p => p.id !== 'va').forEach(p => {
  const q = POS[p.id], c = hubHex[p.hub], L = q.side === 'L';
  const sq = L ? q.x + LW - 20 : q.x + 12, tx = L ? q.x + LW - 30 : q.x + 30, anchor = L ? 'end' : 'start';
  const meta = p.date + (p.r != null ? ` · ♡ ${p.r}` : '');
  out.push(`<a href="${postUrl(p)}" target="_blank"><title>${esc(p.title)}</title><rect class="c" x="${q.x}" y="${q.y}" width="${LW}" height="40" rx="6" fill="#1c1915" stroke="${c}" stroke-opacity="0.45"></rect><rect x="${sq}" y="${q.cy - 4}" width="8" height="8" rx="2" fill="${c}"></rect><text class="t" x="${tx}" y="${q.y + 18}" fill="${INK}" font-size="14" font-weight="500" text-anchor="${anchor}" font-family="${SANS}">${esc(p.label)}</text><text x="${tx}" y="${q.y + 32}" fill="${DIM}" font-size="10.5" text-anchor="${anchor}" font-family="${MONO}">${esc(meta)}</text></a>`);
});
out.push(`<text x="0" y="${H + 30}" fill="${DIM}" font-size="12" font-family="${MONO}">Click a post to open it on dev.to · hover a line to see why posts connect</text></svg>`);
writeFileSync(new URL('./mindmap.svg', import.meta.url), out.join('\n'));
console.log(`mindmap.svg: ${POSTS.length} posts, ${HUBS.length} threads, ${LINKS.length} links`);
