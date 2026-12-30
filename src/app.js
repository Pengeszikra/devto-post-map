// Map logic and layout. The data (HUBS, POSTS, LINKS, CODE, CLINKS, VIDEOS, ILLU) is injected here by build.mjs from data/*.jsonl.
/*DATA*/
const LW = 300, LH = 40, PITCH = 48, GG = 44;
const sideHeight = side => { const hs = HUBS.filter(h => h.side === side), n = POSTS.filter(p => hs.some(h => h.id === p.hub)).length; return n * PITCH - (PITCH - LH) + (hs.length - 1) * GG; };
const W = MAP_W, CX = W / 2, H = Math.max(2140, sideHeight('L') + 120, sideHeight('R') + 120), CY = Math.round(H / 2 - 50);
const col = (h, a) => a == null ? `oklch(0.78 0.12 ${h})` : `oklch(0.78 0.12 ${h} / ${a})`;
const INK = 'oklch(0.93 0.02 80)';
const BG = 'oklch(0.165 0.008 70)';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const tOf = s => { const m = /^(\w{3})(?: (\d+),)? (\d{4})$/.exec(s); if (!m) return null; const mi = MONTHS.indexOf(m[1]); return +m[3] + (mi + (m[2] ? (+m[2] - 1) / 31 : 0.5)) / 12; };
// Timeline scale: not linear. Each month gets a base width plus room for every post and video in it.
const monthOf = t => Math.floor(t * 12 + 1e-6);
const M0 = 2020 * 12 + 6;
const TL_MONTHS = (() => {
  const items = [...POSTS, ...VIDEOS].map(p => monthOf(tOf(p.date))), last = Math.max(...items), list = [];
  for (let m = M0; m <= last; m++) list.push({ m, w: 2.5 + 2 * items.filter(x => x === m).length });
  const sum = list.reduce((a, x) => a + x.w, 0); let at = 0;
  list.forEach(x => { x.x = at; x.w = x.w / sum * 100; at += x.w; });
  return list;
})();
const pctOf = t => {
  const b = TL_MONTHS[monthOf(t) - M0];
  return b ? b.x + b.w * Math.max(0, t * 12 - b.m) : t * 12 < M0 ? 0 : 100;
};
const illuSrc = (id, color) => ILLU[id] ? 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 100" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + ILLU[id] + '</svg>') : '';
const POST_BY = Object.fromEntries(POSTS.map(p => [p.id, p]));
const HUB_BY = Object.fromEntries(HUBS.map(h => [h.id, h]));

const POS = {}; const HPOS = {};
['R', 'L'].forEach(side => {
  const hs = HUBS.filter(h => h.side === side);
  const n = hs.reduce((a, h) => a + POSTS.filter(p => p.hub === h.id).length, 0);
  const total = n * PITCH - (PITCH - LH) + (hs.length - 1) * GG;
  let y = (H - total) / 2;
  hs.forEach(h => {
    const ps = POSTS.filter(p => p.hub === h.id);
    const y0 = y;
    ps.forEach(p => { POS[p.id] = { x: side === 'L' ? CX - 440 - LW : CX + 440, y, cy: y + LH / 2, side }; y += PITCH; });
    const yEnd = y - PITCH + LH;
    HPOS[h.id] = { cx: side === 'L' ? CX - 280 : CX + 280, cy: (y0 + yEnd) / 2, side };
    y = yEnd + GG;
  });
});

const sideOf = id => id === 'va' ? 'C' : (POS[id] ? POS[id].side : HPOS[id].side);
const hubOf = id => id === 'va' ? 'root' : (POST_BY[id] ? POST_BY[id].hub : id);
const colorOf = id => { const hb = HUB_BY[hubOf(id)]; return hb ? col(hb.h) : INK; };
const yOf = id => id === 'va' ? CY : (POS[id] ? POS[id].cy : HPOS[id].cy);
const leafIn = id => { const p = POS[id]; return p.side === 'L' ? { x: p.x + LW, y: p.cy } : { x: p.x, y: p.cy }; };
const leafOut = id => { const p = POS[id]; return p.side === 'L' ? { x: p.x, y: p.cy } : { x: p.x + LW, y: p.cy }; };
const hubIn = id => { const p = HPOS[id]; return { x: p.side === 'L' ? p.cx + 90 : p.cx - 90, y: p.cy }; };
const hubOut = id => { const p = HPOS[id]; return { x: p.side === 'L' ? p.cx - 90 : p.cx + 90, y: p.cy }; };
const rootEdge = side => ({ x: side === 'L' ? CX - 130 : CX + 130, y: CY });

const cubic = (a, c1, c2, b) => ({
  d: `M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`,
  mid: { x: (a.x + 3 * c1.x + 3 * c2.x + b.x) / 8, y: (a.y + 3 * c1.y + 3 * c2.y + b.y) / 8 },
});
const hcurve = (a, b, f = 0.5) => cubic(a, { x: a.x + (b.x - a.x) * f, y: a.y }, { x: b.x - (b.x - a.x) * f, y: b.y }, b);

const end = (id, other) => {
  const os = sideOf(other);
  if (id === 'va') return rootEdge(os === 'C' ? 'L' : os);
  if (HPOS[id]) return hubIn(id);
  return leafIn(id);
};
const linkGeom = l => {
  const sa = sideOf(l.a), sb = sideOf(l.b);
  if (POS[l.a] && POS[l.b] && sa === sb) {
    const a = leafOut(l.a), b = leafOut(l.b);
    const dir = sa === 'L' ? -1 : 1;
    const bulge = Math.min(190, 36 + 0.4 * Math.abs(a.y - b.y));
    return cubic(a, { x: a.x + dir * bulge, y: a.y }, { x: b.x + dir * bulge, y: b.y }, b);
  }
  return hcurve(end(l.a, l.b), end(l.b, l.a), 0.45);
};
const GEOM = LINKS.map(linkGeom);
const TREE = [];
HUBS.forEach(h => {
  TREE.push({ hub: h.id, leaf: null, g: hcurve(rootEdge(h.side), hubIn(h.id)) });
  POSTS.filter(p => p.hub === h.id).forEach(p => TREE.push({ hub: h.id, leaf: p.id, g: hcurve(hubOut(h.id), leafIn(p.id)) }));
});

const CW = 210, CH = 36, CGAP = 8;
const REPO_C = 'oklch(0.74 0.03 250)', REPO_PILL = 'oklch(0.42 0.02 250)';
const NPM_C = 'oklch(0.7 0.15 25)', NPM_PILL = 'oklch(0.52 0.17 25)';
const CRATE_C = 'oklch(0.74 0.13 60)', CRATE_PILL = 'oklch(0.5 0.13 55)';
const ORGS = { startupcafe: 'The Startup Café', thethirdcup: 'The Third Cup' };
const postUrl = p => p.slug.includes('/') ? `https://dev.to/${p.slug}` : `https://dev.to/pengeszikra/${p.slug}`;
const orgOf = p => p.slug.includes('/') ? ORGS[p.slug.split('/')[0]] || p.slug.split('/')[0] : '';
// Put cards near the height they want, without overlap and inside the canvas.
const stackIn = (out, list, x, h, gap) => {
  list.sort((a, b) => a.want - b.want);
  const ys = []; let prev = -Infinity;
  list.forEach((c, i) => { ys[i] = Math.max(50, Math.round(c.want - h / 2), prev + gap); prev = ys[i] + h; });
  let next = H - 30 + gap;
  for (let i = ys.length - 1; i >= 0; i--) { ys[i] = Math.min(ys[i], next - gap - h); next = ys[i]; }
  list.forEach((c, i) => { out[c.id] = { x, y: ys[i], cy: ys[i] + h / 2, side: c.side }; });
};
const CODE_BY = Object.fromEntries(CODE.map(c => [c.id, c]));
const CPOS = {}; const CODE_HEADS = [];
(() => {
  const top = Math.min(...Object.values(POS).map(p => p.y));
  const cols = {
    L: { r: CX - 440 - LW - 110 - CW, n: CX - 440 - LW - 110 - 2 * CW - 50},
    R: { r: CX + 440 + LW + 110, n: CX + 440 + LW + 110 + CW + 50},
  };
  const mean = ids => ids.reduce((a, id) => a + POS[id].cy, 0) / ids.length;
  const major = ids => ids.filter(id => POS[id].side === 'L').length > ids.length / 2 ? 'L' : 'R';
  const stack = (list, x) => stackIn(CPOS, list, x, CH, CGAP);
  const repos = CODE.filter(c => c.kind === 'repo').map(c => ({ id: c.id, side: major(c.posts), want: mean(c.posts) }));
  ['L', 'R'].forEach(s => stack(repos.filter(c => c.side === s), cols[s].r));
  const npms = CODE.filter(c => c.kind === 'npm').map(c => {
    const h = c.home && CPOS[c.home];
    return { id: c.id, side: h ? h.side : major(c.posts), want: h ? h.cy : mean(c.posts) };
  });
  const crates = CODE.filter(c => c.kind === 'crate').map(c => ({ id: c.id, side: major(c.posts), want: mean(c.posts) }));
  ['L', 'R'].forEach(s => stack([...npms, ...crates].filter(c => c.side === s), cols[s].n));
  const head = (list, x, label) => { if (list.length) CODE_HEADS.push({ x, y: Math.min(...list.map(c => CPOS[c.id].y)) - 24, label }); };
  ['L', 'R'].forEach(s => {
    head(repos.filter(c => c.side === s), cols[s].r, 'GITHUB REPOS');
    head(npms.filter(c => c.side === s), cols[s].n, 'NPM PACKAGES');
    head(crates.filter(c => c.side === s), cols[s].n, 'CRATES.IO');
  });
})();
const codeIn = id => { const p = CPOS[id]; return { x: p.side === 'L' ? p.x + CW : p.x, y: p.cy }; };
const codeOut = id => { const p = CPOS[id]; return { x: p.side === 'L' ? p.x : p.x + CW, y: p.cy }; };
const CGEOM = CLINKS.map(l => hcurve(l.k === 'pub' ? codeOut(l.a) : leafOut(l.a), codeIn(l.b)));
const codeTag = c => c.kind === 'npm' ? { kindLabel: 'npm', pill: NPM_PILL, color: NPM_C } : c.kind === 'crate' ? { kindLabel: 'crate', pill: CRATE_PILL, color: CRATE_C } : { kindLabel: 'repo', pill: REPO_PILL, color: REPO_C };
const codeAlpha = (c, a) => c.kind === 'npm' ? `oklch(0.7 0.15 25 / ${a})` : c.kind === 'crate' ? `oklch(0.74 0.13 60 / ${a})` : `oklch(0.74 0.03 250 / ${a})`;
const withScheme = u => !u ? '' : /^https?:\/\//i.test(u) ? u : 'https://' + u;

// Layer 2: the YouTube videos, in the outer columns beside the posts they belong to.
const VW = 170, VH = 128, VGAP = 12, VIDEO_C = 'oklch(0.72 0.17 28)';
const VIDEO_BY = Object.fromEntries(VIDEOS.map(v => [v.id, v]));
const VPOS = {}; const VIDEO_HEADS = [];
['L', 'R'].forEach(side => {
  const list = VIDEOS.filter(v => HUB_BY[v.hub].side === side).map(v => {
    const near = v.posts.map(p => p.a).filter(id => POS[id] && POS[id].side === side);
    return { id: v.id, side, want: near.length ? near.reduce((a, id) => a + POS[id].cy, 0) / near.length : HPOS[v.hub].cy };
  }).sort((a, b) => a.want - b.want);
  const cols = Math.max(1, Math.ceil(list.length * (VH + VGAP) / (H - 80)));
  for (let c = 0; c < cols; c++) {
    const off = 440 + LW + 90 + c * (VW + 20);
    const mine = list.filter((_, i) => i % cols === c), x = side === 'L' ? CX - off - VW : CX + off;
    stackIn(VPOS, mine, x, VH, VGAP);
    if (c === 0 && mine.length) VIDEO_HEADS.push({ x, y: Math.min(...list.filter((_, i) => i % cols === 0).map(v => VPOS[v.id].y)) - 24, label: 'YOUTUBE' });
  }
});
const videoIn = id => { const p = VPOS[id]; return { x: p.side === 'L' ? p.x + VW : p.x, y: p.cy }; };
// one line per linked post; a video without a post hangs on its thread
const VLINKS = VIDEOS.flatMap(v => v.posts.length ? v.posts.map(p => ({ v: v.id, a: p.a, k: p.k })) : [{ v: v.id, a: v.hub, k: 'i' }]);
const VGEOM = VLINKS.map(l => hcurve(POS[l.a] ? (POS[l.a].side === VPOS[l.v].side ? leafOut(l.a) : leafIn(l.a)) : l.a === 'va' ? rootEdge(VPOS[l.v].side) : hubOut(l.a), videoIn(l.v)));
const videosOf = id => VIDEOS.filter(v => v.posts.some(p => p.a === id));
const videoUrl = v => v.short ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`;
const thumb = v => `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`;
const dur = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const TL_ITEMS = [...POSTS, ...VIDEOS].map(p => ({ id: p.id, t: tOf(p.date), x: pctOf(tOf(p.date)) })).sort((a, b) => b.t - a.t);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const YT = 'https://www.youtube-nocookie.com';

class Component extends DCLogic {
  state = { sel: 'va', mw: 1200, mh: 800, zoom: null, panel: true, zen: false, toast: '', layer: 'posts', play: null, tl: null };
  flash = msg => { clearTimeout(this.tt); this.setState({ toast: msg }); this.tt = setTimeout(() => this.setState({ toast: '' }), 1800); };
  mapRef = React.createRef();

  // Timeline hover: everything published within a few pixels of the pointer, posts and videos alike.
  tlMove = ev => {
    if (ev.target.closest('[data-tl-pop]')) return;
    const r = ev.currentTarget.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 100, near = 7 / r.width * 100;
    const ids = TL_ITEMS.filter(i => Math.abs(i.x - x) <= near).map(i => i.id), key = ids.join();
    if (key !== (this.state.tl ? this.state.tl.key : '')) this.setState({ tl: ids.length ? { key, ids, x } : null });
  };
  tlLeave = () => this.state.tl && this.setState({ tl: null });
  // a video opens on its own layer, a post stays on the current one
  open = id => ev => { ev && ev.stopPropagation(); this.setState(VIDEO_BY[id] ? { sel: id, layer: 'videos' } : { sel: id }); };

  // Player: the queue is the video's thread, newest first, and goes round.
  play = id => e => { e && e.stopPropagation(); this.setState({ play: id }); };
  step = d => e => {
    e && e.stopPropagation();
    this.setState(s => { if (!s.play) return null; const q = VIDEOS.filter(v => v.hub === VIDEO_BY[s.play].hub); return { play: q[(q.findIndex(v => v.id === s.play) + d + q.length) % q.length].id }; });
  };
  setLayer = layer => this.setState(s => ({ layer, sel: (layer === 'videos' ? CODE_BY[s.sel] : VIDEO_BY[s.sel]) ? null : s.sel }));
  frameRef = React.createRef();
  // YouTube reports its state only after it is asked to; state 0 means the video ended.
  listen = () => { const f = this.frameRef.current; f && f.contentWindow && f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); };

  componentDidMount() {
    const attach = () => {
      const el = this.mapRef.current;
      if (!el) return setTimeout(attach, 50);
      const upd = () => this.setState({ mw: el.clientWidth, mh: el.clientHeight });
      upd();
      this.ro = new ResizeObserver(upd);
      this.ro.observe(el);
    };
    attach();
    const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const centerOf = id => id === 'va' ? { x: CX, y: CY } : CPOS[id] ? { x: CPOS[id].x + CW / 2, y: CPOS[id].cy } : VPOS[id] ? { x: VPOS[id].x + VW / 2, y: VPOS[id].cy } : HPOS[id] ? { x: HPOS[id].cx, y: HPOS[id].cy } : { x: POS[id].x + LW / 2, y: POS[id].cy };
    const nodes = () => ['va', ...HUBS.map(h => h.id), ...POSTS.filter(p => p.id !== 'va').map(p => p.id), ...(this.state.layer === 'videos' ? VIDEOS : CODE).map(c => c.id)];
    this.onKey = e => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape') return this.setState({ sel: null });
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const post = POST_BY[this.state.sel];
      const code = CODE_BY[this.state.sel];
      const video = VIDEO_BY[this.state.sel];
      const link = post ? postUrl(post) : code ? code.url : video ? videoUrl(video) : null;
      if (k === '+' || k === '=' || k === '-' || k === 'f') {
        e.preventDefault();
        const fit = Math.max(0.2, Math.min((this.state.mw - 48) / W, (this.state.mh - 48) / H));
        const s = this.state.zoom ?? fit;
        const zoom = k === 'f' ? null : k === '-' ? Math.max(0.2, s / 1.2) : Math.min(2, s * 1.2);
        return this.setState({ zoom }, () => this.state.sel && this.reveal(centerOf(this.state.sel)));
      }
      if (k === 'z') { e.preventDefault(); return this.setState(s => ({ zen: !s.zen })); }
      if (k === 'd') { e.preventDefault(); return this.setState(s => ({ zen: false, panel: s.zen ? true : !s.panel })); }
      if (k === 'v') { e.preventDefault(); return this.setLayer(this.state.layer === 'videos' ? 'posts' : 'videos'); }
      if (k === 'p') { const v = video || videosOf(this.state.sel)[0]; if (v) { e.preventDefault(); this.setState({ play: v.id }); } return; }
      if (k === 'Enter') { if (link) { e.preventDefault(); window.open(link, '_blank', 'noopener'); } return; }
      if (k === 'c') {
        if (!link) return this.flash('Select a post to copy its link');
        e.preventDefault();
        const done = () => this.flash('Link copied · ' + (post ? post.label : code ? code.name : video.title));
        const fallback = () => { const ta = document.createElement('textarea'); ta.value = link; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (_) { this.flash('Copy failed'); } ta.remove(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, fallback); else fallback();
        return;
      }
      const d = DIRS[e.key];
      if (!d) return;
      e.preventDefault();
      const cur = this.state.sel || 'va';
      if (!this.state.sel) return this.setState({ sel: 'va' }, () => this.reveal(centerOf('va')));
      const c = centerOf(cur);
      let best = null, bestScore = Infinity;
      nodes().forEach(id => {
        if (id === cur) return;
        const p = centerOf(id), dx = p.x - c.x, dy = p.y - c.y;
        const along = dx * d[0] + dy * d[1];
        if (along <= 4) return;
        const across = Math.abs(dx * d[1] - dy * d[0]);
        if (across > along * 2.5) return;
        const score = along + across * 2.2;
        if (score < bestScore) { bestScore = score; best = id; }
      });
      if (best) this.setState({ sel: best }, () => this.reveal(centerOf(best)));
    };
    this.reveal = p => {
      const el = this.mapRef.current;
      if (!el) return;
      const s = this.state.zoom ?? Math.max(0.2, Math.min((this.state.mw - 48) / W, (this.state.mh - 48) / H));
      const inner = el.firstElementChild;
      const ox = inner ? inner.offsetLeft : 24, oy = inner ? inner.offsetTop : 24;
      el.scrollTo({ left: ox + p.x * s - el.clientWidth / 2, top: oy + p.y * s - el.clientHeight / 2, behavior: 'smooth' });
    };
    window.addEventListener('keydown', this.onKey);
    this.onMsg = e => {
      if (e.origin !== YT || !this.frameRef.current || e.source !== this.frameRef.current.contentWindow) return;
      let m; try { m = JSON.parse(e.data); } catch (_) { return; }
      const st = m.event === 'onStateChange' ? m.info : m.info && m.info.playerState;
      if (st === 0 && this.endedFor !== this.state.play) { this.endedFor = this.state.play; this.step(1)(); }
      else if (st === 1) this.endedFor = null;
    };
    window.addEventListener('message', this.onMsg);
  }
  componentWillUnmount() {
    this.ro && this.ro.disconnect();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('message', this.onMsg);
  }

  pick = id => e => { e && e.stopPropagation(); this.setState({ sel: id }); };

  renderVals() {
    const showInf = this.props.showInferred ?? true;
    const showTree = this.props.showBranches ?? true;
    const idleLinks = this.props.idleLinks ?? true;
    const { sel, mw, mh, zoom } = this.state;
    const links = LINKS.map((l, i) => ({ ...l, i })).filter(l => showInf || l.k === 'e');
    const isHubSel = sel && !!HUB_BY[sel];
    const isCodeSel = sel && !!CODE_BY[sel];
    const isVideoSel = sel && !!VIDEO_BY[sel];
    const isPostSel = sel && !isHubSel && !isCodeSel && !isVideoSel;
    const vidLayer = this.state.layer === 'videos';
    const showCode = (this.props.showCode ?? true) && !vidLayer;

    const linkCount = {};
    links.forEach(l => { linkCount[l.a] = (linkCount[l.a] || 0) + 1; linkCount[l.b] = (linkCount[l.b] || 0) + 1; });

    let focus = null;
    if (sel) {
      focus = new Set([sel]);
      if (isPostSel) {
        links.forEach(l => { if (l.a === sel) focus.add(l.b); if (l.b === sel) focus.add(l.a); });
        if (sel !== 'va') focus.add(POST_BY[sel].hub);
      } else if (isHubSel) {
        POSTS.filter(p => p.hub === sel).forEach(p => focus.add(p.id));
        focus.add('va');
        links.forEach(l => { if (l.a === sel) focus.add(l.b); if (l.b === sel) focus.add(l.a); });
      }
    }
    if (focus) {
      if (isCodeSel) {
        CODE_BY[sel].posts.forEach(id => { focus.add(id); focus.add(POST_BY[id].hub); });
        CLINKS.forEach(l => { if (l.k === 'pub' && (l.a === sel || l.b === sel)) { focus.add(l.a); focus.add(l.b); } });
      } else if (isPostSel) {
        CODE.forEach(c => { if (c.posts.includes(sel)) focus.add(c.id); });
      } else if (isHubSel) {
        CODE.forEach(c => { if (c.posts.some(id => POST_BY[id].hub === sel)) focus.add(c.id); });
      }
    }
    if (focus) {
      if (isVideoSel) VLINKS.forEach(l => { if (l.v === sel) { focus.add(l.a); if (l.a !== 'va') focus.add(hubOf(l.a)); } });
      if (isVideoSel) focus.add(VIDEO_BY[sel].hub);
      if (isPostSel) videosOf(sel).forEach(v => focus.add(v.id));
      if (isHubSel) VIDEOS.forEach(v => { if (v.hub === sel || v.posts.some(p => hubOf(p.a) === sel)) focus.add(v.id); });
    }
    const withVideo = new Set(VIDEOS.flatMap(v => v.posts.map(p => p.a)));
    // with nothing selected, layer 2 dims the posts that have no video
    const lit = id => focus ? focus.has(id) : !vidLayer || !POST_BY[id] || id === 'va' || withVideo.has(id);
    const incident = l => isPostSel ? (l.a === sel || l.b === sel)
      : isHubSel ? (l.a === sel || l.b === sel || hubOf(l.a) === sel || hubOf(l.b) === sel) : false;

    // connections for selected post, numbered by vertical position
    let conns = [];
    const badgeN = {};
    if (isPostSel) {
      conns = links.filter(incident).map(l => ({ l, other: l.a === sel ? l.b : l.a }))
        .sort((x, y) => yOf(x.other) - yOf(y.other));
      conns.forEach((c, n) => { badgeN[c.l.i] = n + 1; });
    }

    const e = React.createElement;
    const kids = [];
    if (showTree) TREE.forEach((t, k) => {
      const h = HUB_BY[t.hub];
      let op;
      if (!sel) op = t.leaf ? 0.4 : 0.55;
      else if (sel === t.hub || (t.leaf && sel === t.leaf) || (!t.leaf && sel === 'va')) op = 0.9;
      else op = 0.08;
      kids.push(e('path', { key: 't' + k, d: t.g.d, fill: 'none', stroke: col(h.h), strokeWidth: t.leaf ? 1.3 : 2.2, opacity: op }));
    });
    const badges = [];
    links.forEach(l => {
      const g = GEOM[l.i];
      const inc = incident(l);
      let op = !sel ? (idleLinks ? (vidLayer ? 0.06 : 0.3) : 0) : inc ? 1 : 0.05;
      const other = isPostSel ? (l.a === sel ? l.b : l.a) : null;
      const stroke = inc ? (isPostSel ? colorOf(other) : INK) : 'oklch(0.85 0.02 80)';
      kids.push(e('path', { key: 'l' + l.i, d: g.d, fill: 'none', stroke, strokeWidth: inc ? 2 : 1.2, strokeDasharray: l.k === 'i' ? '5 5' : undefined, opacity: op }));
      if (badgeN[l.i]) {
        badges.push(e('g', { key: 'b' + l.i },
          e('circle', { cx: g.mid.x, cy: g.mid.y, r: 11, fill: BG, stroke, strokeWidth: 1.5 }),
          e('text', { x: g.mid.x, y: g.mid.y + 0.5, fill: INK, fontSize: 11.5, fontFamily: 'IBM Plex Mono, monospace', textAnchor: 'middle', dominantBaseline: 'central' }, String(badgeN[l.i]))));
      }
    });
    if (showCode) CLINKS.forEach((l, i) => {
      const inc = !!sel && (l.a === sel || l.b === sel || (l.k === 'pub' ? focus.has(l.a) && focus.has(l.b) : isHubSel && POST_BY[l.a].hub === sel));
      const op = !sel ? (idleLinks ? 0.32 : 0) : inc ? 1 : 0.05;
      kids.push(e('path', { key: 'c' + i, d: CGEOM[i].d, fill: 'none', stroke: l.k === 'pub' ? NPM_C : colorOf(l.a), strokeWidth: inc ? 2 : 1.2, strokeDasharray: l.k === 'mention' ? '5 5' : undefined, opacity: op }));
    });
    if (vidLayer) VLINKS.forEach((l, i) => {
      const inc = !!sel && (l.v === sel || l.a === sel || (isHubSel && hubOf(l.a) === sel));
      kids.push(e('path', { key: 'v' + i, d: VGEOM[i].d, fill: 'none', stroke: colorOf(l.a), strokeWidth: inc ? 2 : 1.2, strokeDasharray: l.k === 'i' ? '5 5' : undefined, opacity: !sel ? 0.45 : inc ? 1 : 0.05 }));
    });
    const edges = e('svg', { width: W, height: H, style: { position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' } }, ...kids, ...badges);

    const lc = n => n ? `${n} link${n > 1 ? 's' : ''}` : '';
    const leaves = POSTS.filter(p => p.id !== 'va').map(p => {
      const h = HUB_BY[p.hub], pos = POS[p.id], on = sel === p.id;
      return {
        id: p.id, label: p.label, x: pos.x, y: pos.y,
        meta: p.r != null ? `${p.date} · ♡ ${p.r}` : p.date,
        color: col(h.h), linkLabel: vidLayer ? (videosOf(p.id).length ? '▶ ' + videosOf(p.id).length : '') : lc(linkCount[p.id]),
        dir: pos.side === 'L' ? 'row-reverse' : 'row', align: pos.side === 'L' ? 'flex-end' : 'flex-start',
        bg: on ? 'oklch(0.27 0.014 70)' : 'oklch(0.215 0.01 70)',
        border: on ? col(h.h) : col(h.h, 0.32),
        shadow: on ? `0 0 0 4px ${col(h.h, 0.22)}` : 'none',
        opacity: lit(p.id) ? 1 : 0.26,
        onClick: this.pick(p.id),
      };
    });
    const postsIn = id => POSTS.filter(p => p.hub === id);
    const hubs = HUBS.map(h => ({
      name: h.name, color: col(h.h), count: `${postsIn(h.id).length} posts`,
      x: HPOS[h.id].cx - 90, y: HPOS[h.id].cy - 25,
      opacity: lit(h.id) ? 1 : 0.3,
      shadow: sel === h.id ? `0 0 0 4px ${col(h.h, 0.25)}` : 'none',
      onClick: this.pick(h.id),
    }));

    const fit = Math.max(0.2, Math.min((mw - 48) / W, (mh - 48) / H));
    const s = zoom ?? fit;

    const vals = {
      ...(() => {
        const rel = new Set();
        if (isPostSel) links.forEach(l => { if (l.a === sel) rel.add(l.b); if (l.b === sel) rel.add(l.a); });
        if (isCodeSel) CODE_BY[sel].posts.forEach(id => rel.add(id));
        if (isVideoSel) VIDEO_BY[sel].posts.forEach(p => rel.add(p.a));
        const tlTicks = [...POSTS, ...VIDEOS].map(p => {
          const vid = !!VIDEO_BY[p.id];
          const on = sel === p.id || (isHubSel && p.hub === sel);
          const near = rel.has(p.id) || (vid && p.posts.some(x => x.a === sel));
          return { left: pctOf(tOf(p.date)), color: on || near ? col(HUB_BY[p.hub] ? HUB_BY[p.hub].h : 80) : vid ? VIDEO_C : 'oklch(0.72 0.015 75)', top: vid ? 34 : 20, h: vid ? 8 : 12, op: !sel ? 0.55 : on ? 1 : near ? 0.75 : 0.22, onClick: this.open(p.id) };
        });
        const tlYears = [
          ...TL_MONTHS.filter(b => b.m % 12 === 0).map(b => ({ left: b.x, label: mw < 520 ? '’' + String(b.m / 12).slice(2) : String(b.m / 12) })),
          ...TL_MONTHS.filter(b => b.w >= 6 && b.m % 12).map(b => ({ left: b.x, label: MONTHS[b.m % 12] })),
        ];
        let o = { tlBandL: 0, tlBandW: 100, tlBandOp: 0, tlMarkL: 50, tlMarkOp: 0, tlLabelL: 50, tlLabelOp: 0, tlLabel: '', tlColor: INK, tlBandBg: 'transparent' };
        if (isPostSel || isVideoSel) {
          const p = POST_BY[sel] || VIDEO_BY[sel], x = pctOf(tOf(p.date)), c = colorOf(isVideoSel ? p.hub : sel);
          o = { tlBandL: x, tlBandW: 0, tlBandOp: 0, tlMarkL: x, tlMarkOp: 1, tlLabelL: Math.max(4, Math.min(96, x)), tlLabelOp: 1, tlLabel: p.date, tlColor: c, tlBandBg: 'transparent' };
        } else if (isHubSel) {
          const ts = POSTS.filter(p => p.hub === sel).map(p => tOf(p.date)).sort((a, b) => a - b);
          const h = HUB_BY[sel], a = pctOf(ts[0]), b = pctOf(ts[ts.length - 1]);
          const fmt = t => MONTHS[Math.min(11, Math.floor((t % 1) * 12 + 1e-6))] + ' ' + Math.floor(t);
          o = { tlBandL: a, tlBandW: Math.max(0.6, b - a), tlBandOp: 1, tlMarkL: (a + b) / 2, tlMarkOp: 0, tlLabelL: Math.max(8, Math.min(92, (a + b) / 2)), tlLabelOp: 1, tlLabel: `${fmt(ts[0])} – ${fmt(ts[ts.length - 1])} · ${ts.length} posts`, tlColor: col(h.h), tlBandBg: col(h.h, 0.16) };
        } else {
          const all = POSTS.map(p => tOf(p.date)), a = pctOf(Math.min(...all)), b = pctOf(Math.max(...all));
          o = { ...o, tlBandL: a, tlBandW: b - a, tlBandOp: 0.5, tlMarkL: (a + b) / 2, tlLabelL: 50, tlLabelOp: 1, tlLabel: `Aug 2020 – ${LAST_DATE} · ${POSTS.length} posts · ${VIDEOS.length} videos`, tlColor: 'oklch(0.7 0.015 75)', tlBandBg: 'oklch(0.7 0.015 75 / 0.06)' };
        }
        return { tlTicks, tlYears, ...o };
      })(),
      headLine: `DEV.TO/PENGESZIKRA :: POST MAP · Aug 2020 – ${LAST_DATE}`,
      layerPosts: () => this.setLayer('posts'), layerVideos: () => this.setLayer('videos'), layerVideosLabel: `videos ${VIDEOS.length}`,
      lpBg: vidLayer ? 'transparent' : 'oklch(0.3 0.014 70)', lvBg: vidLayer ? 'oklch(0.52 0.17 28)' : 'transparent',
      tlMove: this.tlMove, tlLeave: this.tlLeave, hasTl: !!this.state.tl,
      tlPopL: this.state.tl ? this.state.tl.x : 0, tlPopShift: this.state.tl ? this.state.tl.x : 0,
      tlPop: !this.state.tl ? [] : this.state.tl.ids.map(id => {
        const v = VIDEO_BY[id], p = v || POST_BY[id];
        return { title: p.title, color: colorOf(v ? v.hub : id), isVid: !!v, isPst: !v, bg: v ? `url("${thumb(v)}")` : 'none', meta: v ? `${p.date} · video ${dur(v.sec)}` : `${p.date} · post${p.r != null ? ` · ♡ ${p.r}` : ''}`, onClick: this.open(id), onPlay: v ? this.play(id) : undefined };
      }),
      ...this.playerVals(e), ...this.videoVals(sel, isVideoSel, isPostSel, isHubSel, vidLayer, lit),
      showPanel: this.state.panel && !this.state.zen, showHeader: !this.state.zen, toast: this.state.toast,
      mapRef: this.mapRef, edges, leaves, hubs, s, boxW: Math.round(W * s), boxH: Math.round(H * s),
      zoomLabel: zoom == null ? 'fit' : Math.round(s * 100) + '%',
      zoomIn: () => this.setState({ zoom: Math.min(2, s * 1.2) }),
      zoomOut: () => this.setState({ zoom: Math.max(0.2, s / 1.2) }),
      zoomFit: () => this.setState({ zoom: null }),
      clearSel: () => this.setState({ sel: null }),
      selRoot: this.pick('va'),
      rootBorder: sel === 'va' ? INK : 'oklch(0.45 0.015 75)',
      rootShadow: sel === 'va' ? '0 0 0 4px oklch(0.93 0.02 80 / 0.18)' : 'none',
      rootOpacity: lit('va') ? 1 : 0.3,
      isOverview: !sel, isPost: !!isPostSel, isHub: !!isHubSel, isCode: !!isCodeSel, isVideo: !!isVideoSel,
      mapW: W, mapH: H, rootX: CX - 130, rootY: CY - 60,
      codeHeads: showCode ? CODE_HEADS : [],
      codes: showCode ? CODE.map(c => {
        const p = CPOS[c.id], on = sel === c.id, t = codeTag(c);
        return {
          name: c.name, meta: c.meta, kindLabel: t.kindLabel, pill: t.pill, x: p.x, y: p.y,
          tip: c.name + (c.desc ? ' — ' + c.desc : '') + ' · ' + c.posts.length + (c.posts.length > 1 ? ' posts' : ' post'),
          dir: p.side === 'L' ? 'row-reverse' : 'row', align: p.side === 'L' ? 'flex-end' : 'flex-start',
          bg: on ? 'oklch(0.27 0.014 70)' : 'oklch(0.2 0.009 250)',
          border: on ? t.color : codeAlpha(c, c.kind === 'repo' ? 0.4 : 0.45),
          shadow: on ? '0 0 0 4px ' + codeAlpha(c, 0.22) : 'none',
          opacity: lit(c.id) ? 1 : 0.26,
          onClick: this.pick(c.id),
        };
      }) : [],
    };

    const ne = links.filter(l => l.k === 'e').length, ni = links.length - ne;
    vals.overviewLine = `${POSTS.length} posts from August 2020 to ${LAST_DATE}, grouped into ${HUBS.length} threads and joined by ${links.length} connections: ${ne} you made yourself (links, citations, series) and ${ni} I inferred.`;
    if (showCode) vals.overviewLine += ` The outer columns hold the ${CODE.filter(c => c.kind === 'repo').length} GitHub repos, ${CODE.filter(c => c.kind === 'npm').length} npm packages and ${CODE.filter(c => c.kind === 'crate').length} Rust crates those posts link, install or mention.`;
    if (vidLayer) vals.overviewLine = `${VIDEOS.length} YouTube videos beside the posts they belong to. A solid line means the post embeds the video or the video links the post; a dashed line is inferred. Songs without a post hang on their thread. Press ▶ and the player keeps going through the thread while you browse.`;
    vals.overviewTitle = `${HUBS.length} threads run through six years of ${vidLayer ? 'posts and videos' : 'posts'}`;
    vals.hubList = HUBS.map(h => ({ name: h.name, color: col(h.h), count: vidLayer ? plural(VIDEOS.filter(v => v.hub === h.id).length, 'video') : `${postsIn(h.id).length} posts`, blurb: h.blurb, onClick: this.pick(h.id) }));

    if (isPostSel) {
      const p = POST_BY[sel];
      const h = HUB_BY[p.hub];
      Object.assign(vals, {
        pSummary: p.sum,
        pIlluBg: ILLU[p.id] ? 'url("' + illuSrc(p.id, colorOf(p.id)) + '")' : 'none', hasIllu: !!ILLU[p.id],
        pSumNote: p.read ? 'summary · from the full article' : 'summary · from title, tags & linked posts',
        pTitle: p.title, pUrl: postUrl(p),
        pHubName: h ? h.name : 'Root · the manifesto', pHubColor: h ? col(h.h) : INK,
        pHubClick: h ? this.pick(h.id) : this.pick(null),
        pMeta: (p.r != null ? `${p.date} · ♡ ${p.r} reaction${p.r === 1 ? '' : 's'}` : `${p.date} · just published`) + (orgOf(p) ? ` · on ${orgOf(p)}` : ''),
        pTags: p.tags.map(t => '#' + t).join('  '),
        hasPart: !!p.part, pPart: p.part ? `react-to-no-framework · part ${p.part}/12` : '',
        connCount: conns.length ? String(conns.length) : 'only its thread',
        conns: conns.map((c, n) => ({
          n: n + 1, label: POST_BY[c.other] ? POST_BY[c.other].title : HUB_BY[c.other].name + ' (thread)',
          color: colorOf(c.other), kind: c.l.k === 'e' ? 'you linked it' : 'inferred',
          reason: c.l.reason, onClick: this.pick(c.other),
        })),
      });
    }
    if (isPostSel) {
      const mine = showCode ? CODE.filter(c => c.posts.includes(sel)) : [];
      Object.assign(vals, {
        hasPCode: mine.length > 0, pCodeCount: String(mine.length),
        pCode: mine.map(c => ({ ...codeTag(c), name: c.name, meta: c.meta, url: c.url, onClick: this.pick(c.id) })),
      });
    }
    if (isCodeSel) {
      const c = CODE_BY[sel], t = codeTag(c), npm = c.kind === 'npm', crate = c.kind === 'crate';
      const rel = CLINKS.filter(l => l.k === 'pub' && (l.a === sel || l.b === sel)).map(l => CODE_BY[l.a === sel ? l.b : l.a]);
      Object.assign(vals, {
        cName: c.name, cKind: npm ? 'npm package' : crate ? 'crates.io crate' : 'GitHub repo', cKindLabel: t.kindLabel, cPill: t.pill, cColor: t.color,
        cMeta: c.meta, cDesc: c.desc, hasCDesc: !!c.desc, cUrl: c.url, cOpen: npm ? 'Open on npm ↗' : crate ? 'Open on crates.io ↗' : 'Open on GitHub ↗', hasCRepo: !!c.repo, cRepo: c.repo || '',
        hasCLive: !!c.live, cLive: withScheme(c.live), cPostCount: String(c.posts.length),
        cPosts: c.posts.map(id => POST_BY[id]).sort((a, b) => tOf(a.date) - tOf(b.date)).map(p => ({
          date: p.date, title: p.title, color: colorOf(p.id),
          how: (() => { const l = CLINKS.find(l => l.a === p.id && l.b === sel); return !l ? 'via its repo' : l.k === 'mention' ? 'mentions it' : npm ? 'installs it' : 'links it'; })(),
          onClick: this.pick(p.id),
        })),
        hasCRel: rel.length > 0, cRelTitle: npm ? 'Published from' : 'Published to npm',
        cRel: rel.map(r => ({ ...codeTag(r), name: r.name, meta: r.meta, url: r.url, onClick: this.pick(r.id) })),
      });
    }
    if (isHubSel) {
      const h = HUB_BY[sel];
      Object.assign(vals, {
        hName: h.name, hColor: col(h.h), hBlurb: h.blurb, hCount: `${postsIn(h.id).length} posts`,
        hPosts: postsIn(h.id).map(p => ({ date: p.date, title: p.title, color: col(h.h), links: lc(linkCount[p.id]), onClick: this.pick(p.id) })),
      });
    }
    return vals;
  }

  playerVals(e) {
    const v = VIDEO_BY[this.state.play];
    if (!v) return { isPlaying: false };
    const src = `${YT}/embed/${v.id}?autoplay=1&enablejsapi=1&rel=0&playsinline=1` + (/^http/.test(location.origin) ? `&origin=${encodeURIComponent(location.origin)}` : '');
    return {
      isPlaying: true, plTitle: v.title, plMeta: `${HUB_BY[v.hub].name} · ${dur(v.sec)}`, plColor: colorOf(v.hub),
      plW: v.short ? 236 : 400,
      plFrame: e('iframe', { key: v.id, ref: this.frameRef, src, title: v.title, onLoad: this.listen, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullScreen: true, referrerPolicy: 'strict-origin-when-cross-origin', style: { display: 'block', width: '100%', aspectRatio: v.short ? '9 / 16' : '16 / 9', border: 0, background: '#000' } }),
      plPrev: this.step(-1), plNext: this.step(1), plClose: this.play(null),
      plSelect: ev => { ev && ev.stopPropagation(); this.setState({ sel: v.id, layer: 'videos', panel: true, zen: false }); },
    };
  }

  videoVals(sel, isVideoSel, isPostSel, isHubSel, vidLayer, lit) {
    const row = v => ({ title: v.title, meta: `${v.date} · ${v.short ? 'short · ' : ''}${dur(v.sec)}`, bg: `url("${thumb(v)}")`, onPlay: this.play(v.id), onClick: ev => { ev && ev.stopPropagation(); this.setState({ sel: v.id, layer: 'videos' }); } });
    const mine = isPostSel ? videosOf(sel) : isHubSel ? VIDEOS.filter(v => v.hub === sel) : [];
    const out = {
      videoHeads: vidLayer ? VIDEO_HEADS : [], hasPVideo: mine.length > 0, pVideoCount: String(mine.length), pVideo: mine.map(row),
      videos: !vidLayer ? [] : VIDEOS.map(v => {
        const p = VPOS[v.id], on = sel === v.id || this.state.play === v.id, h = HUB_BY[v.hub].h;
        return { title: v.title, tip: `${v.title} · ${v.date}`, x: p.x, y: p.y, dur: v.short ? 'short' : dur(v.sec), bg: `url("${thumb(v)}")`, border: on ? col(h) : col(h, 0.4), shadow: on ? `0 0 0 4px ${col(h, 0.22)}` : 'none', opacity: lit(v.id) ? 1 : 0.22, onClick: this.pick(v.id), onPlay: this.play(v.id) };
      }),
    };
    if (isVideoSel) {
      const v = VIDEO_BY[sel], h = HUB_BY[v.hub];
      Object.assign(out, {
        vTitle: v.title, vMeta: `${v.date} · ${v.short ? 'short · ' : ''}${dur(v.sec)}`, vNote: v.note, hasVNote: !!v.note, vUrl: videoUrl(v), vBg: `url("${thumb(v)}")`,
        vHubName: h.name, vHubColor: col(h.h), vHubClick: this.pick(h.id), vPlay: this.play(v.id),
        hasVPosts: v.posts.length > 0,
        vPosts: v.posts.map(p => ({ title: POST_BY[p.a].title, date: POST_BY[p.a].date, color: colorOf(p.a), how: p.k === 'e' ? 'linked' : 'inferred', onClick: this.pick(p.a) })),
      });
    }
    return out;
  }
}
