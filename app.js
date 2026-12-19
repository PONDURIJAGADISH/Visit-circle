/* Visit Circle — digital stamp cards. One file, no build step. */
(() => {
'use strict';
const CFG = window.VC_CONFIG || {};
const API = String(CFG.supabaseUrl || '').replace(/\/+$/, '');
const KEY = CFG.supabaseKey || '';
const REMOTE = !!(API && KEY);
const DEF = CFG.business || 'demo';
const ART = !!CFG.artifact;
const SRV = !!CFG.localServer;
const BASE = CFG.base || (location.origin + location.pathname);
const artHash = path => { const p = String(path).replace(/^#?\/?/, '').split('/').filter(Boolean); if (!p.length) return ''; if (p[0] === 'new') return 'new'; if (p[0] === 'join' && p[2]) return `join-${p[1]}--ref-${p[2]}`; return p[0] + '-' + (p[1] || DEF); };
function parseHash() {
  const raw = decodeURIComponent(location.hash.slice(1));
  if (!raw || raw.startsWith('/')) return raw.replace(/^\/?/, '').split('/').filter(Boolean);
  if (raw === 'new') return ['new'];
  const m = raw.match(/^(join|card|staff|owner|poster)-(.+)$/); if (!m) return [];
  if (m[1] === 'join') { const [sl, rf] = m[2].split('--ref-'); return rf ? ['join', sl, rf] : ['join', sl]; }
  return [m[1], m[2]];
}
const app = document.getElementById('app');

/* ---------------- small helpers ---------------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const first = n => String(n || '').trim().split(/\s+/)[0] || 'Friend';
const DAY = 864e5;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const link = path => ART ? BASE + '#' + artHash(path) : BASE + '#/' + path;
const ago = t => { if (!t) return '—'; const m = Math.round((Date.now() - t) / 6e4); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + ' h ago'; const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d + ' days ago'; };
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const half = b => Math.ceil(b.total / 2);
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

const I = {
  scissors: '<g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/><path d="M8.6 15.3 18 3M15.4 15.3 6 3"/></g>',
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z" fill="currentColor"/><path d="M9 3c-1 1.5 1 2.5 0 4M13 3c-1 1.5 1 2.5 0 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  cup: '<path d="M4 8h12v5a6 6 0 0 1-12 0z" fill="currentColor"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/>',
  star: '<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" fill="currentColor"/>',
  paw: '<g fill="currentColor"><circle cx="6" cy="10" r="2.2"/><circle cx="10" cy="6" r="2.2"/><circle cx="14" cy="6" r="2.2"/><circle cx="18" cy="10" r="2.2"/><path d="M12 11c3 0 6 4 6 6.5 0 2-2 2.5-3 2.5s-2-.7-3-.7-2 .7-3 .7-3-.5-3-2.5C6 15 9 11 12 11z"/></g>',
  gift: '<g fill="currentColor"><rect x="3" y="9" width="18" height="4" rx="1"/><rect x="5" y="13" width="14" height="8" rx="1"/></g><path d="M12 9v12M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 .5 6-1.5S14 5 12 9" fill="none" stroke="var(--pc,#be185d)" stroke-width="1.6"/>'
};
const UI = {
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c1.9.7 3.1 2.5 3.5 5.4"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8" cy="12" r="1.6"/><circle cx="12.5" cy="12" r="1.6"/><circle cx="17" cy="12" r="1.6"/>',
  share: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  chat: '<path d="M4 20l1.5-4A8 8 0 1 1 9 19.5z"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gift: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12M12 9C10 5 6 5 6 7.5S10 9 12 9c2 0 6 .5 6-1.5S14 5 12 9"/>',
  download: '<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
};
const ui = (k, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[k]}</svg>`;
const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#e5402a"/>' +
  Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return `<circle cx="${(20 + 11 * Math.cos(a)).toFixed(1)}" cy="${(20 + 11 * Math.sin(a)).toFixed(1)}" r="3.1" fill="${i === 7 ? '#ffd84a' : '#fff'}" opacity="${i === 7 ? 1 : .55 + i * .06}"/>`; }).join('') + '</svg>';

const TYPES = {
  salon: { label: 'Salon', name: 'Glow Studio', color: '#be185d', reward: 'Free haircut', bonus: 'Free head massage', offer: '₹200 off your first visit', news: 'Keratin spa is 20% off this week', icon: 'scissors' },
  restaurant: { label: 'Restaurant', name: 'Spice Route Kitchen', color: '#c2410c', reward: 'Free main course', bonus: 'Free dessert', offer: '10% off your first bill', news: 'New this week: Hyderabadi biryani', icon: 'bowl' },
  cafe: { label: 'Café', name: 'Brew Lane Café', color: '#7c4a1e', reward: 'Free coffee and cake', bonus: 'Free cookie', offer: 'Buy 1 get 1 coffee', news: 'Try the new cold brew', icon: 'cup' },
  gym: { label: 'Gym', name: 'Iron House Gym', color: '#1d4ed8', reward: 'Free PT session', bonus: 'Free protein shake', offer: 'Free first-day pass', news: 'Morning HIIT batch starts Monday', icon: 'bolt' },
  pets: { label: 'Pet care', name: 'Happy Paws', color: '#0e7490', reward: 'Free grooming', bonus: 'Free treats pack', offer: '₹150 off the first groom', news: 'Tick and flea care is on offer', icon: 'paw' },
  other: { label: 'Other shop', name: 'My Shop', color: '#111827', reward: 'Free gift', bonus: 'Small surprise', offer: '10% off your first visit', news: '', icon: 'star' }
};
const COLORS = ['#be185d', '#e5402a', '#c2410c', '#7c4a1e', '#15803d', '#0e7490', '#1d4ed8', '#6d28d9', '#111827'];
const bizIcon = b => I[(TYPES[b.type] || TYPES.other).icon] || I.star;

/* ---------------- QR ---------------- */
const qrCache = new Map();
function qrMatrix(text) { const q = new QRLIB.QRCode(-1, QRLIB.ECL.M); q.addData(text); q.make(); const n = q.getModuleCount(); return { n, dark: (r, c) => q.isDark(r, c) }; }
function qr(text) {
  if (!qrCache.has(text)) {
    try { const m = qrMatrix(text); let d = ''; for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`; const s = m.n + 8;
      qrCache.set(text, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`);
    } catch (e) { qrCache.set(text, '<p class="small">QR unavailable</p>'); }
  }
  return `<div class="qr">${qrCache.get(text)}</div>`;
}

/* ---------------- toasts, confetti, sheet ---------------- */
function toast(t, kind) { const d = document.createElement('div'); d.textContent = t; if (kind) d.className = kind; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 4000); }
function buzz(ms = 60) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function confetti(colors = ['#e5402a', '#ffd84a', '#ffffff', '#16a34a', '#1d4ed8'], n = 110) {
  if (reduce) return;
  const cv = $('#fx'), cx = cv.getContext('2d'), W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 26 * devicePixelRatio, vy: (-Math.random() * 22 - 8) * devicePixelRatio, s: (5 + Math.random() * 7) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: colors[Math.floor(Math.random() * colors.length)] }));
  let t = 0; const step = () => { cx.clearRect(0, 0, W, H); t++; ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .9 * devicePixelRatio; p.vx *= .985; p.r += p.vr; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); cx.restore(); }); if (t < 110) requestAnimationFrame(step); else cx.clearRect(0, 0, W, H); };
  step();
}
let sheetClose = null;
function sheet(html, onClose) {
  closeSheet();
  const s = document.createElement('div'); s.className = 'scrim';
  s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  document.body.appendChild(s); document.body.style.overflow = 'hidden';
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); });
  sheetClose = () => { s.remove(); document.body.style.overflow = ''; sheetClose = null; onClose && onClose(); };
  const f = s.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 50);
  return s.firstChild;
}
function closeSheet() { if (sheetClose) sheetClose(); }
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
async function copyText(t, ok = 'Copied.') { try { await navigator.clipboard.writeText(t); toast(ok, 'good'); } catch (e) { toast('Copy this link: ' + t, 'warn'); } }
async function shareLink(title, text, url) { if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } copyText(url, 'Link copied. Paste it in WhatsApp or anywhere.'); }

/* ---------------- data: Supabase RPC, or a demo store on this device ---------------- */
let offline = false;
const clone = x => JSON.parse(JSON.stringify(x ?? null));
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/* Inside Claude: the same demo store, shared through the page's database so phones sync. */
const DBM = { on: false, db: null, cache: { biz: {}, cards: {}, events: [] }, ready: Promise.resolve(), pending: null };
/* Local server (server.py): same document store over HTTP, polled every 1.5 s. */
function srvDB() {
  const subs = []; let docs = {}, rev = -1, down = false;
  const pull = async () => {
    try { const r = await fetch('api/docs', { cache: 'no-store' }); const j = await r.json(); if (j.rev !== rev) { rev = j.rev; docs = j.docs; subs.forEach(f => f()); } if (down) { down = false; toast('Connected again.', 'good'); } }
    catch (e) { if (!down) { down = true; toast('Cannot reach the Visit Circle server. Is it still running on the laptop?', 'warn'); } }
  };
  setInterval(pull, 1500); pull();
  const coll = (name, ord, lim) => ({ orderBy: (f, d) => coll(name, [f, d], lim), limit: n => coll(name, ord, n),
    onSnapshot(cb) { const run = () => { let rows = Object.entries(docs).filter(([k]) => k.startsWith(name + '/')).map(([k, v]) => ({ id: k.slice(name.length + 1), v }));
      if (ord) rows.sort((a, b) => ord[1] === 'desc' ? b.v[ord[0]] - a.v[ord[0]] : a.v[ord[0]] - b.v[ord[0]]); if (lim) rows = rows.slice(0, lim);
      cb({ docs: rows.map(r => ({ id: r.id, exists: true, data: () => r.v })), metadata: { fromCache: false } }); }; subs.push(run); if (rev >= 0) run(); return () => {}; } });
  const write = async ops => { const r = await fetch('api/write', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) }); const j = await r.json(); if (!j.ok) throw new Error(j.error || 'write failed'); await pull(); };
  return { refresh: pull, collection: n => coll(n), batch: write, doc: p => ({ set: v => write([{ path: p, data: v }]), delete: () => write([{ path: p, delete: true }]) }) };
}
function initDB() {
  if (!(ART || SRV) || (ART && !(window.claude && window.claude.use))) return;
  DBM.ready = Promise.race([new Promise(r => setTimeout(r, 9000)), (async () => {
    let db = null; try { db = SRV ? srvDB() : await window.claude.use('db'); } catch (e) { db = null; }
    if (!db) return;
    DBM.db = db; DBM.on = true; DBM.refresh = db.refresh || null;
    const got = {};
    await new Promise(res => {
      const t = setTimeout(res, 10000);
      const done = (k, m) => { if (!m.fromCache) got[k] = 1; if (got.b && got.c && got.e) { clearTimeout(t); res(); } };
      const fail = () => res();
      db.collection('vcbiz').onSnapshot(q => { DBM.cache.biz = Object.fromEntries(q.docs.map(d => [d.id, clone(d.data())])); done('b', q.metadata); }, fail);
      db.collection('vccards').onSnapshot(q => { DBM.cache.cards = Object.fromEntries(q.docs.map(d => [d.id, clone(d.data())])); done('c', q.metadata); }, fail);
      db.collection('vcevents').orderBy('at', 'desc').limit(1000).onSnapshot(q => { DBM.cache.events = q.docs.map(d => ({ ...clone(d.data()), id: d.id })); done('e', q.metadata); }, fail);
    });
  })()]);
}
async function dbSave(d) {
  const db = DBM.db, before = DBM.cache, next = clone(d), jobs = [];
  next.events.sort((a, x) => x.at - a.at); DBM.cache = next;
  for (const [k, v] of Object.entries(next.biz)) if (JSON.stringify(v) !== JSON.stringify(before.biz[k])) jobs.push(() => db.doc('vcbiz/' + k).set(v));
  for (const k of Object.keys(before.biz)) if (!next.biz[k]) jobs.push(() => db.doc('vcbiz/' + k).delete());
  for (const [k, v] of Object.entries(next.cards)) if (JSON.stringify(v) !== JSON.stringify(before.cards[k])) jobs.push(() => db.doc('vccards/' + k).set(v));
  for (const k of Object.keys(before.cards)) if (!next.cards[k]) jobs.push(() => db.doc('vccards/' + k).delete());
  const old = new Set(before.events.map(e => e.id)), now = new Set(next.events.map(e => e.id));
  next.events.forEach(e => { if (!old.has(e.id)) { const { id, ...body } = e; jobs.push(() => db.doc('vcevents/' + id).set(body)); } });
  before.events.forEach(e => { if (!now.has(e.id)) jobs.push(() => db.doc('vcevents/' + e.id).delete()); });
  if (db.batch) { const ops = []; for (const [k, v] of Object.entries(next.biz)) if (JSON.stringify(v) !== JSON.stringify(before.biz[k])) ops.push({ path: 'vcbiz/' + k, data: v });
    for (const k of Object.keys(before.biz)) if (!next.biz[k]) ops.push({ path: 'vcbiz/' + k, delete: true });
    for (const [k, v] of Object.entries(next.cards)) if (JSON.stringify(v) !== JSON.stringify(before.cards[k])) ops.push({ path: 'vccards/' + k, data: v });
    for (const k of Object.keys(before.cards)) if (!next.cards[k]) ops.push({ path: 'vccards/' + k, delete: true });
    next.events.forEach(e => { if (!old.has(e.id)) { const { id, ...body } = e; ops.push({ path: 'vcevents/' + id, data: body }); } });
    before.events.forEach(e => { if (!now.has(e.id)) ops.push({ path: 'vcevents/' + e.id, delete: true }); });
    for (let i = 0; i < ops.length; i += 150) await db.batch(ops.slice(i, i + 150)); return; }
  for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map(f => f()));
}
async function rpc(fn, args = {}) {
  if (!REMOTE) {
    await DBM.ready; DBM.pending = null;
    if (DBM.refresh && !/^vc_(card|staff|owner|business_info)$/.test(fn)) await DBM.refresh();
    let r = LOCAL[fn](args);
    if (DBM.refresh && r && /not found/i.test(r.error || '')) { await DBM.refresh(); r = LOCAL[fn](args); }
    if (DBM.pending) { try { await DBM.pending; } catch (e) { return { error: SRV ? 'Could not save. Check that the Visit Circle server is still running on the laptop.' : 'Could not save. In the Claude preview, only accounts with edit access to this page can save.' }; } finally { DBM.pending = null; } }
    return r;
  }
  try {
    const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', apikey: KEY }, /^eyJ/.test(KEY) ? { Authorization: 'Bearer ' + KEY } : {}), body: JSON.stringify(args) });
    const j = await r.json().catch(() => null);
    if (!r.ok) { const m = (j && (j.message || j.hint)) || ''; if (/could not find the function|schema cache|does not exist/i.test(m)) { setTimeout(showSetup, 50); return { error: 'The database is not set up yet. In Supabase, open SQL Editor, paste setup.sql and press Run.', server: true, setup: true }; } if (r.status === 401 || /api key|apikey|jwt/i.test(m)) return { error: 'The Supabase key in config.js is not accepted. Check the URL and publishable key.', server: true }; return { error: m || 'Server error ' + r.status, server: true }; }
    if (offline) { offline = false; toast('Back online.', 'good'); }
    return j || {};
  } catch (e) {
    if (!offline) { offline = true; toast('No internet connection. Retrying…', 'warn'); }
    return { error: 'No internet connection.', network: true };
  }
}
/* Setup helper: shown when Supabase answers but setup.sql has not been run. */
const SB_REF = (API.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1] || '';
let setupOpen = false, setupSQL = '';
function showSetup() {
  if (setupOpen) return; setupOpen = true;
  const sqlUrl = SB_REF ? `https://supabase.com/dashboard/project/${SB_REF}/sql/new` : 'https://supabase.com/dashboard/projects';
  const el = sheet(`<div class="stack"><div class="row between" style="flex-wrap:nowrap"><h2 style="margin:0">Finish the database setup</h2><button class="btn sm" data-close aria-label="Close">${ui('x')}</button></div>
    <p class="muted" style="margin:0">Your Supabase project is connected, but the Visit Circle tables and functions are not in it yet. This takes about one minute, once.</p>
    <ol style="margin:0;padding-left:22px;line-height:1.7">
      <li>Tap <b>Copy setup script</b>.</li>
      <li>Tap <b>Open SQL Editor</b> and sign in to Supabase if asked.</li>
      <li>Paste into the empty query box and press <b>Run</b> (bottom right). You should see "Visit Circle is set up".</li>
      <li>Come back here and tap <b>Check again</b>.</li></ol>
    <button class="btn pri wide" id="su-copy">${ui('copy')}Copy setup script</button>
    <a class="btn dark wide" href="${esc(sqlUrl)}" target="_blank" rel="noopener">${ui('send')}Open SQL Editor</a>
    <button class="btn wide" id="su-check">${ui('check')}Check again</button>
    <p class="small muted" id="su-st" aria-live="polite" style="margin:0"></p>
    <details><summary class="small" style="cursor:pointer">Copy not working? Show the script</summary><textarea id="su-txt" readonly style="width:100%;height:220px;margin-top:8px;font:12px/1.4 monospace;border-radius:12px;border:1px solid var(--line2);background:var(--surface);color:var(--ink);padding:10px">Loading…</textarea></details></div>`, () => { setupOpen = false; });
  const load = setupSQL ? Promise.resolve(setupSQL) : fetch('setup.sql', { cache: 'no-store' }).then(r => r.ok ? r.text() : Promise.reject()).then(t => (setupSQL = t));
  load.then(t => { const x = $('#su-txt', el); if (x) x.value = t; }).catch(() => { const x = $('#su-txt', el); if (x) x.value = 'Could not load setup.sql. Open it from the GitHub repository instead.'; });
  $('#su-copy', el).onclick = async () => { const t = setupSQL || $('#su-txt', el).value;
    try { await navigator.clipboard.writeText(t); $('#su-st', el).textContent = 'Copied. Now open the SQL Editor and paste it.'; toast('Setup script copied.', 'good'); }
    catch (e) { const d = $('details', el); d.open = true; const x = $('#su-txt', el); x.focus(); x.select(); $('#su-st', el).textContent = 'Your browser blocked copying. The script is selected below: copy it from there.'; } };
  $('#su-check', el).onclick = async e => { const b = e.currentTarget; b.disabled = true; $('#su-st', el).textContent = 'Checking…';
    const r = await rpc('vc_business_info', { p_slug: DEF }); b.disabled = false;
    if (r.biz) { setupOpen = false; closeSheet(); confetti(); toast('Database is ready. Everything is live now!', 'good'); route(); }
    else { setupOpen = false; $('#su-st', el).textContent = r.setup ? 'Not set up yet. Make sure you pressed Run and saw "Visit Circle is set up".' : (r.error || 'Still not reachable.'); setupOpen = true; } };
}
/* Demo store: same functions and answers as setup.sql, kept in this browser only. */
const LOCAL = (() => {
  const K = 'vc-demo-db';
  const load = () => { if (DBM.on) return clone(DBM.cache); let d = ls.get(K); if (!d || !d.biz) { d = { biz: { demo: { design: { ...TYPES.salon, type: 'salon', total: 6, cool: 1, minBill: 0, staff: ['Anita', 'Ravi', 'Owner'] }, staff_pin: '1234', owner_pin: '4321', created: Date.now() } }, cards: {}, events: [], seq: 1 }; ls.set(K, d); } return d; };
  const save = d => { if (DBM.on) DBM.pending = dbSave(d); else ls.set(K, d); };
  const pub = (d, s) => ({ ...d.biz[s].design, slug: s });
  const cj = (c, ph) => ({ code: c.code, slug: c.slug, name: c.name, bday: c.bday, stamps: c.stamps, visits: c.visits, rewards: c.rewards, ref: c.ref, msg: c.msg, msgAt: c.msgAt, created: c.created, last: c.last, lastStamp: c.lastStamp, sample: !!c.sample, phone: ph ? c.phone : '••••••' + c.phone.slice(-4) });
  const ev = (d, e) => { d.events.unshift({ id: rid(), at: Date.now(), ...e }); if (d.events.length > 1500) d.events.length = 1500; };
  const code = d => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s; do { s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; } while (d.cards[s]); return s; };
  const okPin = (b, p) => p === b.staff_pin || p === b.owner_pin;
  const F = {
    vc_business_info({ p_slug }) { const d = load(); return d.biz[p_slug] ? { biz: pub(d, p_slug) } : { error: 'Business not found' }; },
    vc_join({ p_slug, p_name, p_phone, p_bday, p_ref }) {
      const d = load(); if (!d.biz[p_slug]) return { error: 'Business not found' };
      const name = String(p_name || '').trim(), ph = String(p_phone || '').replace(/\D/g, '');
      if (!name || name.length > 40) return { error: 'Please enter your first name.' };
      if (!/^\d{10}$/.test(ph)) return { error: 'Please enter a 10-digit mobile number.' };
      const dup = Object.values(d.cards).find(c => c.slug === p_slug && c.phone === ph); if (dup) return { code: dup.code, existing: true };
      const ref = d.cards[String(p_ref || '').toUpperCase()]?.slug === p_slug ? String(p_ref).toUpperCase() : null;
      const c = { code: code(d), slug: p_slug, name, phone: ph, bday: p_bday || null, stamps: 1, visits: 1, rewards: 0, ref, refPaid: false, msg: null, created: Date.now(), last: Date.now(), lastStamp: null };
      d.cards[c.code] = c; ev(d, { slug: p_slug, code: c.code, name, kind: 'join', n: 1 }); save(d); return { code: c.code, existing: false };
    },
    vc_card({ p_code }) { const d = load(), c = d.cards[String(p_code || '').toUpperCase()]; if (!c) return { error: 'Card not found' }; return { card: cj(c), biz: pub(d, c.slug), history: d.events.filter(e => e.code === c.code && ['join', 'stamp', 'redeem', 'referral', 'bonus'].includes(e.kind)).slice(0, 12) }; },
    vc_staff({ p_slug, p_pin }) { const d = load(), b = d.biz[p_slug]; if (!b) return { error: 'Business not found' }; if (!okPin(b, p_pin)) return { error: 'Wrong PIN' }; return { ok: true, biz: pub(d, p_slug), feed: d.events.filter(e => e.slug === p_slug && e.at > Date.now() - DAY && ['join', 'stamp', 'redeem', 'referral'].includes(e.kind)).slice(0, 60) }; },
    vc_stamp({ p_code, p_pin, p_staff, p_bill }) {
      const d = load(), c = d.cards[String(p_code || '').toUpperCase()]; if (!c) return { error: 'Card not found.' };
      const b = d.biz[c.slug], g = b.design, tot = g.total || 6; if (!okPin(b, p_pin)) return { error: 'Wrong staff PIN. Log in again.', auth: true };
      if (c.stamps >= tot) return { error: 'Card is full. Redeem the reward first.', ready: true, card: cj(c) };
      const cool = (g.cool ?? 240) * 6e4; if (c.lastStamp && Date.now() - c.lastStamp < cool) return { error: 'Already stamped for this visit. Next stamp allowed in ' + Math.ceil((cool - (Date.now() - c.lastStamp)) / 6e4) + ' min.', card: cj(c) };
      if ((g.minBill || 0) > 0 && !((+p_bill || 0) >= g.minBill)) return { error: 'Bill must be at least ₹' + g.minBill + ' for a stamp.', card: cj(c) };
      const refpay = c.ref && !c.refPaid; c.stamps++; c.visits++; c.last = c.lastStamp = Date.now(); if (c.ref) c.refPaid = true;
      ev(d, { slug: c.slug, code: c.code, name: c.name, kind: 'stamp', n: c.stamps, by: p_staff, bill: p_bill });
      let msg = `Stamp ${c.stamps} of ${tot} added for ${first(c.name)}.`;
      if (c.stamps >= tot) msg = `Card full! ${first(c.name)} unlocked: ${g.reward}.`;
      else if (c.stamps === Math.ceil(tot / 2)) { ev(d, { slug: c.slug, code: c.code, name: c.name, kind: 'bonus', n: c.stamps, by: p_staff }); msg += ` Give the half-way bonus: ${g.bonus}.`; }
      if (refpay) { const r = d.cards[c.ref]; if (r && r.stamps < tot) { r.stamps++; r.msg = `${first(c.name)} visited with your invite. You earned a bonus stamp!`; r.msgAt = Date.now(); ev(d, { slug: r.slug, code: r.code, name: r.name, kind: 'referral', n: r.stamps, info: c.name }); msg += ` ${first(r.name)} got a referral stamp.`; } }
      save(d); return { ok: true, msg, card: cj(c) };
    },
    vc_redeem({ p_code, p_pin, p_staff }) {
      const d = load(), c = d.cards[String(p_code || '').toUpperCase()]; if (!c) return { error: 'Card not found.' };
      const b = d.biz[c.slug], tot = b.design.total || 6; if (!okPin(b, p_pin)) return { error: 'Wrong staff PIN. Log in again.', auth: true };
      if (c.stamps < tot) return { error: (tot - c.stamps) + ' more stamps needed before the reward.', card: cj(c) };
      c.stamps = 0; c.rewards++; c.last = Date.now(); ev(d, { slug: c.slug, code: c.code, name: c.name, kind: 'redeem', by: p_staff, info: b.design.reward }); save(d);
      return { ok: true, msg: `Reward redeemed: ${b.design.reward}. A fresh card has started.`, card: cj(c) };
    },
    vc_owner({ p_slug, p_pin }) { const d = load(), b = d.biz[p_slug]; if (!b) return { error: 'Business not found' }; if (p_pin !== b.owner_pin) return { error: 'Wrong owner PIN' }; return { ok: true, biz: pub(d, p_slug), staffPin: b.staff_pin, cards: Object.values(d.cards).filter(c => c.slug === p_slug).sort((a, x) => x.last - a.last).map(c => cj(c, true)), events: d.events.filter(e => e.slug === p_slug).slice(0, 800) }; },
    vc_owner_save({ p_slug, p_pin, p_design, p_staff_pin, p_new_owner_pin }) { const d = load(), b = d.biz[p_slug]; if (!b || p_pin !== b.owner_pin) return { error: 'Wrong owner PIN' }; b.design = { ...b.design, ...p_design }; b.design.total = Math.min(12, Math.max(3, +b.design.total || 6)); if (/^\d{4}$/.test(p_staff_pin || '')) b.staff_pin = p_staff_pin; if (/^\d{4}$/.test(p_new_owner_pin || '')) b.owner_pin = p_new_owner_pin; save(d); return { ok: true, biz: pub(d, p_slug) }; },
    vc_owner_card({ p_slug, p_pin, p_code, p_action, p_text }) {
      const d = load(), b = d.biz[p_slug]; if (!b || p_pin !== b.owner_pin) return { error: 'Wrong owner PIN' };
      const c = d.cards[p_code]; if (!c || c.slug !== p_slug) return { error: 'Card not found' };
      if (p_action === 'stamp') return F.vc_stamp({ p_code, p_pin: b.owner_pin, p_staff: 'Owner', p_bill: b.design.minBill });
      if (p_action === 'redeem') return F.vc_redeem({ p_code, p_pin: b.owner_pin, p_staff: 'Owner' });
      if (p_action === 'void') { if (c.stamps < 1) return { error: 'No stamps to remove' }; c.stamps--; c.visits = Math.max(0, c.visits - 1); ev(d, { slug: p_slug, code: c.code, name: c.name, kind: 'void', n: c.stamps, by: 'Owner' }); save(d); return { ok: true, msg: 'One stamp removed.' }; }
      if (p_action === 'message') { c.msg = String(p_text || '').trim().slice(0, 120) || null; c.msgAt = Date.now(); ev(d, { slug: p_slug, code: c.code, name: c.name, kind: 'message', info: c.msg, by: 'Owner' }); save(d); return { ok: true, msg: `Message is now on ${first(c.name)}'s card.` }; }
      if (p_action === 'delete') { delete d.cards[c.code]; d.events = d.events.filter(e => e.code !== c.code); save(d); return { ok: true, msg: 'Customer deleted.' }; }
      return { error: 'Unknown action' };
    },
    vc_owner_bulk({ p_slug, p_pin, p_action, p_text }) {
      const d = load(), b = d.biz[p_slug]; if (!b || p_pin !== b.owner_pin) return { error: 'Wrong owner PIN' }; const tot = b.design.total || 6;
      if (p_action === 'winback') { let n = 0; Object.values(d.cards).forEach(c => { if (c.slug === p_slug && c.last < Date.now() - 21 * DAY && c.stamps < tot) { c.msg = p_text || `We miss you, ${first(c.name)}! Visit this week for a bonus stamp.`; c.msgAt = Date.now(); ev(d, { slug: p_slug, code: c.code, name: c.name, kind: 'message', info: 'win-back', by: 'Owner' }); n++; } }); save(d); return { ok: true, msg: `Win-back message sent to ${n} customers.`, count: n }; }
      if (p_action === 'clear') { Object.values(d.cards).forEach(c => { if (c.slug === p_slug) delete d.cards[c.code]; }); d.events = d.events.filter(e => e.slug !== p_slug); save(d); return { ok: true, msg: 'All customers deleted.' }; }
      if (p_action === 'samples') {
        const names = ['Kavya Rao','Imran Shaikh','Neha Patil','Vikram Thakur','Ananya Iyer','Rohit Verma','Sneha Kulkarni','Arjun Mehta','Pooja Nair','Faizan Khan','Divya Reddy','Karan Malhotra','Meera Joshi','Siddharth Das','Riya Kapoor','Aditya Singh','Lakshmi Menon','Harsh Gupta'];
        names.forEach((name, j) => { const i = j + 1, now = Date.now(), created = now - (3 + (i * 7) % 40) * DAY - ((i * 3) % 10) * 36e5, visits = 1 + (i * 5) % 7;
          let last = i % 6 === 3 ? now - (22 + i) * DAY : now - (2 + (i * 13) % 200) * 36e5; if (last < created) last = created + 36e5;
          const c = { code: code(d), slug: p_slug, name, phone: '98' + String((i * 7351911) % 1e8).padStart(8, '0'), bday: 1 + i % 12, stamps: Math.min(visits, tot), visits, rewards: i % 5 === 0 ? 1 : 0, ref: null, refPaid: true, msg: null, created, last, lastStamp: last - 72e5, sample: true };
          d.cards[c.code] = c; d.events.push({ id: rid(), slug: p_slug, code: c.code, name, kind: 'join', n: 1, at: created });
          for (let k = 2; k <= Math.min(visits, tot); k++) { let at = last - (Math.min(visits, tot) - k) * (2 + i % 4) * DAY; if (at <= created) at = created + k * 36e5; d.events.push({ id: rid(), slug: p_slug, code: c.code, name, kind: 'stamp', n: k, by: ['Anita', 'Ravi'][k % 2], at }); } });
        d.events.sort((a, x) => x.at - a.at); save(d); return { ok: true, msg: `Added ${names.length} sample customers.` };
      }
      return { error: 'Unknown action' };
    },
    vc_create({ p_design, p_owner_pin, p_staff_pin }) { const d = load(), name = String(p_design?.name || '').trim(); if (name.length < 2) return { error: 'Please enter the business name.' }; if (!/^\d{4}$/.test(p_owner_pin || '')) return { error: 'Owner PIN must be 4 digits.' };
      let slug; do { slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Math.random().toString(36).slice(2, 6); } while (d.biz[slug]);
      d.biz[slug] = { design: p_design, staff_pin: /^\d{4}$/.test(p_staff_pin || '') ? p_staff_pin : '1234', owner_pin: p_owner_pin, created: Date.now() }; save(d); return { ok: true, slug }; }
  };
  return F;
})();

/* ---------------- sessions on this device ---------------- */
const myCards = () => ls.get('vc-my') || {};
const setMyCard = (slug, code) => { const m = myCards(); m[slug] = code; ls.set('vc-my', m); };
const staffSess = slug => ls.get('vc-staff:' + slug);
const ownerPin = slug => ls.get('vc-owner:' + slug);

/* ---------------- router ---------------- */
let leave = [];
const onLeave = f => leave.push(f);
function poll(fn, ms) {
  let alive = true, t; const tick = async () => { if (!alive) return; try { await fn(); } catch (e) { console.error(e); } if (alive) t = setTimeout(tick, document.hidden ? ms * 4 : ms); };
  tick(); const vis = () => { if (!document.hidden && alive) { clearTimeout(t); tick(); } }; document.addEventListener('visibilitychange', vis);
  onLeave(() => { alive = false; clearTimeout(t); document.removeEventListener('visibilitychange', vis); });
}
function route() {
  leave.forEach(f => { try { f(); } catch (e) {} }); leave = []; closeSheet();
  const p = parseHash();
  const [v, a, b] = p; window.scrollTo(0, 0);
  if (v === 'join') return vJoin(a || DEF, b);
  if (v === 'card') return vCard(String(a || '').toUpperCase());
  if (v === 'staff') return vStaff(a || DEF);
  if (v === 'owner') return vOwner(a || DEF);
  if (v === 'poster') return vPoster(a || DEF);
  if (v === 'new') return vNew();
  return vHub();
}
addEventListener('hashchange', route);
const go = h => { const t = ART ? artHash(h) : h.replace(/^#/, ''); if (location.hash.slice(1) === t) route(); else location.hash = t; };
if (ART) document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return; e.preventDefault(); go(a.getAttribute('href')); });

const modePill = () => REMOTE ? '<span class="pill on"><i></i>Live database</span>' : DBM.on && SRV ? '<span class="pill on"><i></i>Live on Wi-Fi</span>' : DBM.on ? '<span class="pill on"><i></i>Live in Claude</span>' : '<span class="pill"><i></i>Demo mode</span>';
const topBar = (right = '') => `<header class="bar"><a class="logo" href="#/">${LOGO}<span>Visit Circle</span></a><span style="flex:1"></span>${right}</header>`;

/* ================= HUB ================= */
function vHub() {
  document.title = 'Visit Circle';
  if (REMOTE && !vHub.checked) { vHub.checked = 1; rpc('vc_business_info', { p_slug: DEF }); }
  const s = DEF, demo = { ...TYPES.salon, type: 'salon', total: 6 };
  const local = SRV && /^(localhost|127\.)/.test(location.hostname);
  app.innerHTML = `
  <style>
    .hh{background:radial-gradient(120% 90% at 85% 10%,#ff7a59 0,#e5402a 38%,#9f1d0f 100%);color:#fff;padding:0 0 34px;overflow:hidden;position:relative}
    .hh .bar{background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;color:#fff;position:relative}.hh .pill{background:rgba(255,255,255,.18);color:#fff}
    .hh .in{max-width:1100px;margin:0 auto;padding:10px 20px 0;display:grid;gap:26px;align-items:center}
    @media(min-width:860px){.hh .in{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr)}}
    .hh h1{font-size:clamp(38px,8vw,62px);margin:0 0 12px}
    .hh p{font-size:18px;opacity:.92;max-width:34ch}
    .mock{width:min(300px,82%);margin:0 auto;background:#120e0c;border-radius:42px;padding:12px;box-shadow:0 40px 80px rgba(60,5,0,.45);transform:rotate(-4deg)}
    .mock .scr{background:#f4efeb;border-radius:32px;padding:16px 12px 18px;color:#1a1410}
    .mock .pass{transform:none}
    .roles{display:grid;gap:14px;max-width:1100px;margin:-6px auto 0;padding:0 20px}
    @media(min-width:860px){.roles{grid-template-columns:repeat(3,minmax(0,1fr))}}
    .role{background:var(--surface);border-radius:26px;padding:20px;text-decoration:none;box-shadow:var(--shadow);display:grid;gap:10px;align-content:start;transition:transform .15s}
    .role:hover{transform:translateY(-3px)}
    .role .ic{width:54px;height:54px;border-radius:18px;display:grid;place-items:center;color:#fff}.role .ic svg{width:28px;height:28px}
    .role b{font:800 20px Archivo,sans-serif}.role span{color:var(--mute);font-size:15px}
    .role em{font-style:normal;font-weight:700;color:var(--chili);font-size:14px}
    .how{max-width:1100px;margin:28px auto 40px;padding:0 20px;display:grid;gap:14px}
    @media(min-width:860px){.how{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
    .steps{counter-reset:s;display:grid;gap:12px;margin:0;padding:0;list-style:none}
    .steps li{display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;align-items:start}
    .steps li::before{counter-increment:s;content:counter(s);width:36px;height:36px;border-radius:50%;background:var(--ink);color:var(--bg);display:grid;place-items:center;font-weight:800}
  </style>
  <section class="hh">${topBar(modePill())}
    <div class="in"><div><h1>Good to see you, again.</h1><p>Digital stamp cards that bring customers back. They join by scanning a QR at the counter. No app, no SMS.</p>
      <div class="row" style="margin-top:18px"><a class="btn gold" href="#/join/${esc(s)}">${ui('card')}Try the customer card</a><a class="btn" style="background:rgba(255,255,255,.16);color:#fff" href="#/new">${ui('plus')}Create your business</a></div></div>
      <div class="mock"><div class="scr"><p style="margin:0 6px 2px;font-size:13px;opacity:.7">Good afternoon</p><p style="margin:0 6px 10px;font:800 20px Archivo,sans-serif">Good to see you, Priya!</p>${passHTML(demo, { code: 'DEMO01', name: 'Priya', stamps: 4, rewards: 1 }, { qr: false })}</div></div></div>
  </section>
  <div class="roles">
    <a class="role" href="#/join/${esc(s)}"><span class="ic" style="background:#be185d">${ui('card')}</span><b>Customer</b><span>Join with name and phone. The card updates live on every visit.</span><em>Open card →</em></a>
    <a class="role" href="#/staff/${esc(s)}"><span class="ic" style="background:#1a1410">${ui('scan')}</span><b>Staff app</b><span>Scan the card QR and tap Add stamp. Works on any phone.</span><em>PIN 1234 →</em></a>
    <a class="role" href="#/owner/${esc(s)}"><span class="ic" style="background:var(--chili)">${ui('home')}</span><b>Owner dashboard</b><span>Customers, rewards, card design, counter QR and settings.</span><em>PIN 4321 →</em></a>
  </div>
  <div class="how">
    <div class="box"><h3>Test with two phones</h3><ol class="steps">
      <li><span><b>Customer phone:</b> scan the QR on the right with the normal camera, then tap Try the customer card.</span></li>
      <li><span><b>Staff phone:</b> scan it too, open Staff app, PIN 1234.</span></li>
      <li><span><b>Stamp:</b> point the staff phone's camera app at the customer's card QR, then tap Add stamp. The customer's card updates in seconds.</span></li></ol></div>
    <div class="box" style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:16px;align-items:center">${qr(BASE)}<div><b>Open on your phone</b><p class="muted small" style="margin:6px 0 0">${local ? 'You opened this as "localhost", which phones cannot reach. Open the address printed in the server window instead.' : SRV ? 'Phones must be on the same Wi-Fi as this laptop.' : REMOTE ? 'Works on any phone with internet.' : DBM.on ? 'Inside Claude, phones open the Claude app instead. Use the zip version for phone tests.' : 'Demo mode: each phone keeps its own data.'}</p></div></div>
  </div>`;
}

/* ================= PASS ================= */
function passHTML(b, c, o = {}) {
  const tot = b.total || 6, cols = tot <= 6 ? 3 : tot <= 8 ? 4 : tot <= 10 ? 5 : 6, ready = c.stamps >= tot, left = tot - c.stamps;
  let slots = '';
  for (let i = 1; i <= tot; i++) { const on = i <= c.stamps, g = i === tot; slots += `<div class="slot${on ? ' on' : ''}${g ? ' gift' : ''}${o.fresh && i === c.stamps ? ' new' : ''}">${on || g ? `<svg viewBox="0 0 24 24">${g ? I.gift : bizIcon(b)}</svg>` : i}</div>`; }
  return `<div class="pass${ready ? ' ready' : ''}" style="--pc:${esc(b.color || '#be185d')}">
    <div class="ph"><div class="lg">${esc((b.name || 'V').trim()[0])}</div><div class="nm">${esc(b.name)}</div><div class="ct">Stamps<b>${c.stamps}/${tot}</b></div></div>
    <div class="stamps" style="--cols:${cols}">${slots}</div>
    <div class="prog"><i style="width:${Math.min(100, c.stamps / tot * 100)}%"></i></div>
    <div class="rew">${ready ? `🎉 Reward unlocked: <b>${esc(b.reward)}</b>. Show this card to staff.` : `${left === 1 ? '1 more visit' : left + ' more visits'} to <b>${esc(b.reward)}</b>${c.stamps < half(b) ? ` · bonus at visit ${half(b)}: ${esc(b.bonus)}` : ''}`}</div>
    ${o.qr === false ? '<div style="height:18px"></div>' : `<button class="qa" type="button" data-bigqr>${qr(link('card/' + c.code))}<span><b>Show at the counter</b><span>Staff scan this QR to add your stamp. Tap to enlarge.</span><br><span>Card ${esc(c.code)}</span></span></button>`}
  </div>`;
}
function bigQR(code, b) {
  sheet(`<div style="text-align:center"><h2 style="margin-bottom:4px">${esc(b.name)}</h2><p class="muted">Card ${esc(code)} · turn your screen brightness up</p>
    <div style="background:#fff;padding:18px;border-radius:24px;max-width:340px;margin:0 auto">${qr(link('card/' + code))}</div>
    <button class="btn wide" data-close style="margin-top:16px">Done</button></div>`);
}

/* ================= JOIN ================= */
async function vJoin(slug, ref) {
  app.innerHTML = `${topBar()}<main class="wrap"><div class="skel" style="height:460px"></div></main>`;
  const r = await rpc('vc_business_info', { p_slug: slug });
  if (r.error) { app.innerHTML = `${topBar()}<main class="wrap"><div class="box"><h2>${r.network ? 'No connection' : 'Business not found'}</h2><p class="muted">${esc(r.error)}</p><a class="btn pri" href="#/">Go home</a></div></main>`; return; }
  const b = r.biz; document.title = 'Join ' + b.name;
  const mine = myCards()[slug];
  let refName = '';
  if (ref) { const rr = await rpc('vc_card', { p_code: ref }); if (rr.card && rr.card.slug === slug) refName = first(rr.card.name); }
  app.innerHTML = `
  <style>
    .jh{background:linear-gradient(160deg,color-mix(in srgb,${b.color} 80%,#fff),${b.color} 60%);color:#fff;padding:max(26px,env(safe-area-inset-top)) 20px 90px;text-align:center}
    .jh .lg{width:64px;height:64px;border-radius:50%;background:#fff;color:${b.color};display:grid;place-items:center;font:800 30px Archivo,sans-serif;margin:0 auto 12px;box-shadow:0 10px 24px rgba(0,0,0,.2)}
    .jh h1{font-size:clamp(28px,7vw,38px)}
    .perk{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:14px}
    .perk span{background:rgba(255,255,255,.2);border-radius:999px;padding:6px 12px;font-size:14px;font-weight:600}
    .jform{margin-top:-64px}
    .pfx{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;border:1.5px solid var(--line2);border-radius:14px;background:var(--surface);overflow:hidden}
    .pfx span{padding:0 12px;font-weight:700;color:var(--mute);border-right:1.5px solid var(--line2);align-self:stretch;display:grid;place-items:center}
    .pfx input{border:0!important;box-shadow:none!important}
    .ok{display:flex;gap:12px;align-items:flex-start;font-weight:500;font-size:14px;line-height:1.4}
    .ok input{width:22px;height:22px;flex:none;accent-color:var(--chili);margin-top:1px}
    .err{color:#dc2626;font-weight:600;font-size:14px;min-height:1.3em}
  </style>
  <section class="jh"><div class="lg">${esc(b.name[0])}</div><h1>${esc(b.name)}</h1>
    <p style="opacity:.95;margin:0">Collect ${b.total} stamps, get <b>${esc(b.reward)}</b></p>
    <div class="perk"><span>Stamp 1 free today</span><span>Bonus at visit ${half(b)}</span>${b.offer ? '<span>Bring a friend, earn stamps</span>' : ''}</div></section>
  <main class="wrap jform stack">
    ${mine ? `<div class="box" style="border:2px solid var(--chili)"><h3>Welcome back!</h3><p class="muted">This phone already has a ${esc(b.name)} card.</p><a class="btn pri wide" href="#/card/${esc(mine)}">Open my card</a></div>` : ''}
    ${refName ? `<div class="box" style="background:var(--butter);color:#1a1410"><b>${esc(refName)} invited you.</b> Your first-visit treat: ${esc(b.offer)}.</div>` : ''}
    <form class="box stack" id="jf" novalidate autocomplete="on">
      <h2 style="margin:0">${mine ? 'Make another card' : 'Get your free card'}</h2>
      <label class="field" for="jn">First name<input id="jn" name="given-name" autocomplete="given-name" maxlength="30" placeholder="Priya" required></label>
      <label class="field" for="jp">Mobile number<span class="pfx"><span>+91</span><input id="jp" inputmode="tel" autocomplete="tel-national" maxlength="16" placeholder="98765 43210"></span></label>
      <label class="field" for="jb">Birthday month <span class="muted small">(optional, for a birthday treat)</span><select id="jb"><option value="">Skip</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></label>
      <label class="ok" for="jo"><input type="checkbox" id="jo"><span>${esc(b.name)} may keep my name and number for this card and show me offers on it. I can ask them to delete it any time.</span></label>
      <div class="err" id="je" aria-live="polite"></div>
      <button class="btn pri wide" id="jg">Get my card</button>
      <p class="muted small" style="text-align:center;margin:0">No app. No password. Your card opens right here.</p>
    </form>
  </main>`;
  $('#jf').onsubmit = async e => {
    e.preventDefault();
    const name = $('#jn').value.trim(), ph = $('#jp').value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''), err = $('#je');
    if (!name) return err.textContent = 'Please enter your first name.';
    if (!/^\d{10}$/.test(ph)) return err.textContent = 'Please enter your 10-digit mobile number.';
    if (!$('#jo').checked) return err.textContent = 'Please tick the box to agree.';
    err.textContent = ''; const g = $('#jg'); g.disabled = true; g.textContent = 'Creating your card…';
    const res = await rpc('vc_join', { p_slug: slug, p_name: name, p_phone: ph, p_bday: +$('#jb').value || null, p_ref: ref || null });
    g.disabled = false; g.textContent = 'Get my card';
    if (res.error) return err.textContent = res.error;
    setMyCard(slug, res.code); sessionStorage.setItem('vc-welcome', res.existing ? 'back' : 'new');
    go('#/card/' + res.code);
  };
}

/* ================= CUSTOMER CARD ================= */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
function vCard(code) {
  app.innerHTML = `<main class="wrap stack" id="cv" style="padding-top:16px"><div class="skel" style="height:520px"></div></main><div id="sbar"></div><span class="pill" id="cl" style="position:fixed;right:12px;top:max(12px,env(safe-area-inset-top));z-index:25;background:rgba(0,0,0,.35);color:#fff;backdrop-filter:blur(6px)"><i></i>Connecting</span>`;
  let last = null, biz = null, rendered = false;
  const welcome = sessionStorage.getItem('vc-welcome'); sessionStorage.removeItem('vc-welcome');
  poll(async () => {
    const r = await rpc('vc_card', { p_code: code });
    const pill = $('#cl');
    if (r.network) { pill && (pill.className = 'pill', pill.lastChild.textContent = 'Offline'); return; }
    if (r.error) { $('#cv').innerHTML = `<div class="box"><h2>Card not found</h2><p class="muted">The code ${esc(code)} doesn't match a card. It may have been deleted.</p><a class="btn pri" href="#/">Go home</a></div>`; return; }
    if (pill) { pill.className = 'pill on'; pill.lastChild.textContent = REMOTE || DBM.on ? 'Live' : 'Demo'; }
    const c = r.card, b = r.biz; biz = b;
    const staff = staffSess(c.slug);
    if (!staff && !myCards()[c.slug]) setMyCard(c.slug, c.code);
    let fresh = false;
    if (last) {
      if (c.stamps > last.stamps) { fresh = true; buzz(120); confetti([b.color, '#ffd84a', '#ffffff']); toast(c.stamps >= b.total ? `Reward unlocked! ${b.reward} is yours.` : `Stamp added! ${c.stamps} of ${b.total}.`, 'good'); }
      else if (c.rewards > last.rewards) { buzz(200); confetti(); toast(`Enjoy your ${String(b.reward).toLowerCase()}! A fresh card has started.`, 'good'); }
      else if (c.msg && c.msgAt !== last.msgAt) toast('New message from ' + b.name, 'warn');
    }
    const changed = !last || c.stamps !== last.stamps || c.rewards !== last.rewards || c.msgAt !== last.msgAt || JSON.stringify(b) !== JSON.stringify(rendered);
    last = c;
    if (changed) { renderCard(c, b, r.history, fresh, staff); rendered = b; }
    if (welcome === 'new' && !vCard.w) { vCard.w = 1; setTimeout(() => { confetti([b.color, '#ffd84a', '#fff']); toast('Welcome! Your first stamp is already on the card.', 'good'); }, 300); }
    if (welcome === 'back' && !vCard.w) { vCard.w = 1; toast('Good to see you again! This number already had a card.', 'warn'); }
  }, 3000);
  onLeave(() => { vCard.w = 0; });
}
function renderCard(c, b, history, fresh, staff) {
  document.title = b.name + ' card';
  const mine = myCards()[c.slug] === c.code && !staff;
  const iOS = /iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone;
  $('#cv').innerHTML = `
    <div style="margin:-16px -16px -84px;padding:20px 20px 100px;background:linear-gradient(160deg,color-mix(in srgb,${esc(b.color)} 70%,#fff),${esc(b.color)} 55%,color-mix(in srgb,${esc(b.color)} 70%,#000));color:#fff;border-radius:0 0 36px 36px"><p style="margin:0 0 4px;opacity:.9">${greet()}${mine ? '' : ' · card ' + esc(c.code)}</p><h1 style="font-size:clamp(28px,7.5vw,38px);margin:0">Good to see you, ${esc(first(c.name))}!</h1><p style="margin:8px 0 0;opacity:.92">${c.stamps >= b.total ? 'Your reward is ready. Show this card at the counter.' : `${b.total - c.stamps} more ${b.total - c.stamps === 1 ? 'visit' : 'visits'} to ${esc(b.reward)}`}</p></div>
    <div style="position:relative;z-index:1">${passHTML(b, c, { fresh })}</div>
    ${b.news ? `<div class="box" style="background:var(--butter);color:#1a1410;box-shadow:none"><b style="display:block">This week at ${esc(b.name)}</b>${esc(b.news)}</div>` : ''}
    ${c.msg ? `<div class="box" style="border-left:5px solid var(--chili)"><b style="display:block">Message for you</b>${esc(c.msg)}</div>` : ''}
    <div class="box"><div class="row between"><h3 style="margin:0">Invite a friend</h3><span class="pill">+1 stamp for you</span></div>
      <p class="muted" style="margin:8px 0 12px">Your friend gets ${esc(b.offer)}. You get a bonus stamp when they make their first visit.</p>
      <div class="row"><button class="btn pri" id="cs">${ui('send')}Share my invite</button><button class="btn" id="cq">${ui('share')}Show invite QR</button></div></div>
    ${history && history.length ? `<div class="box"><h3>Your visits</h3>${history.map(e => `<div class="row between" style="padding:9px 0;border-top:1px solid var(--line2)"><span>${e.kind === 'join' ? 'Joined, welcome stamp' : e.kind === 'stamp' ? 'Visit stamped (' + e.n + '/' + b.total + ')' : e.kind === 'redeem' ? '🎁 Reward redeemed' : e.kind === 'referral' ? 'Bonus stamp from a friend' : 'Half-way bonus'}</span><span class="muted small">${ago(e.at)}</span></div>`).join('')}</div>` : ''}
    ${mine ? `<div class="box"><h3>Keep your card handy</h3><p class="muted" style="margin:0 0 12px">${installEvt ? 'Add Visit Circle to your home screen. It opens straight to this card.' : iOS ? 'In Safari, tap the Share button, then "Add to Home Screen". It opens straight to this card.' : 'Bookmark this page or add it to your home screen from the browser menu.'}</p>${installEvt ? `<button class="btn dark" id="ci">${ui('download')}Add to home screen</button>` : ''}<p class="muted small" style="margin:12px 0 0">Google Wallet and Apple Wallet cards come in the full version.</p></div>` : ''}`;
  $('[data-bigqr]', $('#cv'))?.addEventListener('click', () => bigQR(c.code, b));
  $('#cs').onclick = () => shareLink(b.name, `Join ${b.name}'s stamp card and get ${b.offer}!`, link('join/' + c.slug + '/' + c.code));
  $('#cq').onclick = () => sheet(`<div style="text-align:center"><h2>Invite to ${esc(b.name)}</h2><p class="muted">Let your friend scan this with their camera.</p><div style="background:#fff;padding:16px;border-radius:22px;max-width:300px;margin:0 auto">${qr(link('join/' + c.slug + '/' + c.code))}</div><button class="btn wide" data-close style="margin-top:16px">Done</button></div>`);
  if ($('#ci')) $('#ci').onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#ci').remove(); };
  renderStaffBar(c, b, staff);
}
function renderStaffBar(c, b, staff) {
  const el = $('#sbar'); if (!el) return;
  if (!staff) { el.innerHTML = ''; $('#cv').classList.remove('has-tabs'); return; }
  $('#cv').classList.add('has-tabs');
  const ready = c.stamps >= b.total, needBill = (b.minBill || 0) > 0 && !ready;
  el.innerHTML = `<div style="position:fixed;left:0;right:0;bottom:0;z-index:30;background:#1a1410;color:#fff;padding:12px 16px calc(12px + var(--safe-b));box-shadow:0 -12px 30px rgba(0,0,0,.3)"><div style="max-width:520px;margin:0 auto;display:grid;gap:10px">
    <div class="row between"><b>Staff: ${esc(staff.name)}</b><a href="#/staff/${esc(c.slug)}" style="color:#ffd84a;font-weight:600;text-decoration:none">Back to scanner</a></div>
    ${needBill ? `<input id="sbill" inputmode="numeric" placeholder="Bill amount in ₹ (minimum ${esc(b.minBill)})" style="min-height:48px;border-radius:12px;border:0;padding:0 14px;background:#2d241f;color:#fff">` : ''}
    ${ready ? `<button class="btn gold wide" id="sact">${ui('gift')}Redeem: ${esc(b.reward)}</button>` : `<button class="btn pri wide" id="sact">${ui('check', 3)}Add stamp ${c.stamps + 1} of ${b.total}</button>`}
  </div></div>`;
  $('#sact').onclick = async e => { const btn = e.currentTarget; btn.disabled = true;
    const r = await staffAction(ready ? 'redeem' : 'stamp', c.code, c.slug, $('#sbill')?.value);
    btn.disabled = false; if (r.ok) { route(); } };
}
async function staffAction(kind, code, slug, bill) {
  const s = staffSess(slug); if (!s) { toast('Log in to the staff app first.', 'warn'); go('#/staff/' + slug); return {}; }
  const r = kind === 'redeem' ? await rpc('vc_redeem', { p_code: code, p_pin: s.pin, p_staff: s.name }) : await rpc('vc_stamp', { p_code: code, p_pin: s.pin, p_staff: s.name, p_bill: bill ? +String(bill).replace(/\D/g, '') : null });
  if (r.auth) { ls.set('vc-staff:' + slug, null); toast(r.error, 'bad'); go('#/staff/' + slug); return r; }
  if (r.ok) { buzz(80); toast(r.msg, 'good'); } else toast(r.error, 'warn');
  return r;
}

const avColor = s => COLORS[[...String(s)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLORS.length];
const ring = (c, b, sz = 46) => `<span class="ring" style="--p:${Math.min(100, c.stamps / b.total * 100)};--rc:${esc(b.color)};--s:${sz}px"><b>${c.stamps}/${b.total}</b></span>`;
/* ================= STAFF ================= */
function pinPad(id) { return `<div class="pdots" id="${id}-d"></div><div class="err" id="${id}-e" style="text-align:center;color:#dc2626;font-weight:600;min-height:1.4em" aria-live="polite"></div>
  <div class="keys" id="${id}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`).join('')}</div>`; }
function wirePad(id, onFull) {
  let buf = ''; const draw = () => { const dd = $('#' + id + '-d'); if (!dd) return; dd.innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < buf.length ? 'f' : ''}"></i>`).join(''); };
  draw();
  const press = async k => { if (k === '⌫') buf = buf.slice(0, -1); else if (buf.length < 4) buf += k; $('#' + id + '-e').textContent = ''; draw(); buzz(10);
    if (buf.length === 4) { const p = buf; buf = ''; const msg = await onFull(p); if (msg) { $('#' + id + '-e').textContent = msg; buzz(200); const pad = $('#' + id); pad.animate && pad.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 250 }); } draw(); } };
  $('#' + id).onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k != null) press(k); };
  const kd = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); };
  document.addEventListener('keydown', kd); onLeave(() => document.removeEventListener('keydown', kd));
}
async function vStaff(slug) {
  const s = staffSess(slug);
  if (!s) return staffLogin(slug);
  document.title = 'Staff · Visit Circle';
  app.innerHTML = `<div class="night">${topBar(`<span class="row" style="gap:8px"><span class="av" style="width:34px;height:34px;font-size:14px;background:${avColor(s.name)}">${esc(s.name[0])}</span><b style="font-size:15px">${esc(s.name)}</b></span><button class="btn sm" id="slock" aria-label="Lock">${ui('lock')}</button>`)}
  <style>
    .cam{position:relative;border-radius:26px;overflow:hidden;background:#0d0a08;aspect-ratio:3/4;max-height:62dvh;width:100%;display:grid;place-items:center;color:#fff}
    .cam video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .cam .frame{position:absolute;inset:18% 14%;border-radius:24px;box-shadow:0 0 0 999px rgba(0,0,0,.38)}
    .cam .frame::before,.cam .frame::after{content:"";position:absolute;inset:0;border:4px solid #ffd84a;border-radius:24px;clip-path:polygon(0 0,28% 0,28% 6%,6% 6%,6% 28%,0 28%,0 72%,6% 72%,6% 94%,28% 94%,28% 100%,72% 100%,72% 94%,94% 94%,94% 72%,100% 72%,100% 28%,94% 28%,94% 6%,72% 6%,72% 0,100% 0,100% 100%,0 100%)}
    .cam .line{position:absolute;left:16%;right:16%;height:3px;background:linear-gradient(90deg,transparent,#ffd84a,transparent);top:20%;animation:scanl 2.2s ease-in-out infinite alternate}
    @keyframes scanl{to{top:80%}}
    .cam .hint{position:absolute;bottom:14px;left:0;right:0;text-align:center;font-weight:600;text-shadow:0 1px 6px #000}
    .stat{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    .stat div{background:var(--surface);border-radius:18px;padding:12px 14px;border:1px solid var(--line2)}
    .stat b{display:block;font:800 28px Archivo,sans-serif}.stat div:first-child b{color:#ffd84a}
    .alt{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
    .alt>*{min-height:64px;border-radius:18px;background:var(--surface);border:1px solid var(--line2);color:var(--ink);font-weight:700;display:flex;align-items:center;justify-content:center;gap:8px;position:relative;overflow:hidden;cursor:pointer;padding:8px}
    .alt svg{width:22px;height:22px}
    .feed div{display:flex;justify-content:space-between;gap:10px;padding:11px 0;border-top:1px solid var(--line2);font-size:15px}
    .feed div.fresh{animation:flash 1.8s}
    @keyframes flash{from{background:var(--butter)}}
  </style>
  <main class="wrap stack has-tabs" id="sv"></main>
  <nav class="tabs" aria-label="Staff"><button data-t="scan" aria-current="true">${ui('scan')}Scan</button><button data-t="today">${ui('list')}Today</button></nav></div>`;
  $('#slock').onclick = () => { ls.set('vc-staff:' + slug, null); stopCam(); toast('Staff app locked.'); route(); };
  let tab = 'scan', feed = [], biz = null, seen = new Set(), firstLoad = true;
  const tabs = $$('.tabs [data-t]');
  tabs.forEach(t => t.onclick = () => { tab = t.dataset.t; tabs.forEach(x => x.setAttribute('aria-current', x === t)); draw(); });
  const draw = () => {
    const v = $('#sv'); if (!v) return;
    if (tab === 'scan') {
      if (!$('#cam')) {
        v.innerHTML = `<div><p class="muted" style="margin:0" id="sbiz">${esc(biz?.name || '')}</p><h2 style="margin:0">Scan a customer card</h2></div>
        <div class="stat" id="sstat"></div>
        <div class="cam" id="cam"><div style="text-align:center;padding:20px;position:relative;z-index:2" id="camoff"><span style="display:inline-block;width:64px;height:64px;color:#ffd84a">${ui('scan', 1.6)}</span><p style="margin:10px 0 14px;opacity:.85">Point the camera at the QR on the customer's card</p><button class="btn gold" id="camgo">Start camera</button></div></div>
        <div class="alt"><label>${ui('download')}Photo of QR<input type="file" id="ph" accept="image/*" capture="environment" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label><button type="button" id="typec">${ui('list')}Type code</button></div>
        <form class="row" id="mf" style="flex-wrap:nowrap" hidden><input id="mc" maxlength="6" autocapitalize="characters" placeholder="6-letter card code" aria-label="Card code" style="flex:1;min-height:54px;border-radius:16px;border:1px solid var(--line2);background:var(--surface);padding:0 16px;text-transform:uppercase;letter-spacing:.2em;font-weight:700"><button class="btn gold" style="min-height:54px">Open</button></form>
        <p class="muted small" style="margin:0">Fastest: the phone's normal camera app. Point it at the card QR and the card opens with an Add stamp button.</p>`;
        $('#typec').onclick = () => { $('#mf').hidden = false; $('#mc').focus(); };
        $('#camgo').onclick = () => startCam(code => openStaffCard(code));
        $('#ph').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) scanPhoto(f, code => openStaffCard(code)); };
        $('#mf').onsubmit = e => { e.preventDefault(); const m = $('#mc').value.toUpperCase().trim(); if (/^[A-Z0-9]{6}$/.test(m)) openStaffCard(m); else toast('Card codes have 6 letters and numbers.', 'warn'); };
        if (ls.get('vc-cam-ok')) startCam(code => openStaffCard(code));
      }
    } else {
      stopCam();
      const t0 = new Date(); t0.setHours(0, 0, 0, 0); const today = feed.filter(e => e.at >= +t0);
      v.innerHTML = `<h2 style="margin:0">Today at the counter</h2>
      <div class="stat"><div><span class="muted small">Stamps</span><b>${today.filter(e => e.kind === 'stamp').length}</b></div><div><span class="muted small">New members</span><b>${today.filter(e => e.kind === 'join').length}</b></div><div><span class="muted small">Rewards</span><b>${today.filter(e => e.kind === 'redeem').length}</b></div></div>
      <div class="box feed">${today.length ? today.map(e => `<div class="${!firstLoad && !seen.has(e.id) ? 'fresh' : ''}"><span><b>${esc(first(e.name))}</b> ${e.kind === 'stamp' ? 'stamp ' + e.n + '/' + (biz?.total || 6) : e.kind === 'join' ? 'joined' : e.kind === 'redeem' ? 'redeemed a reward' : 'got a referral stamp'}</span><span class="muted small">${e.by ? esc(e.by) + ' · ' : ''}${ago(e.at)}</span></div>`).join('') : '<p class="empty">No activity yet today.</p>'}</div>`;
    }
    const t1 = new Date(); t1.setHours(0, 0, 0, 0); const td = feed.filter(e => e.at >= +t1);
    if ($('#sstat')) $('#sstat').innerHTML = `<div><span class="muted small">Stamps today</span><b>${td.filter(e => e.kind === 'stamp').length}</b></div><div><span class="muted small">New members</span><b>${td.filter(e => e.kind === 'join').length}</b></div><div><span class="muted small">Rewards</span><b>${td.filter(e => e.kind === 'redeem').length}</b></div>`;
    feed.forEach(e => seen.add(e.id)); if (feed.length) firstLoad = false;
  };
  draw();
  poll(async () => { const r = await rpc('vc_staff', { p_slug: slug, p_pin: s.pin }); if (r.error && !r.network) { ls.set('vc-staff:' + slug, null); toast(r.error, 'bad'); return route(); } if (r.ok) { biz = r.biz; const nf = r.feed; const changed = JSON.stringify(nf.map(e => e.id)) !== JSON.stringify(feed.map(e => e.id)); feed = nf; if (changed || tab === 'scan') { if (tab === 'today') draw(); else { const p = $('#sbiz'); if (p) p.textContent = biz.name; draw(); } } } }, 6000);
  onLeave(stopCam);
}
async function staffLogin(slug) {
  app.innerHTML = `<main class="wrap"><div class="skel" style="height:460px;margin-top:30px"></div></main>`;
  const r = await rpc('vc_business_info', { p_slug: slug });
  if (r.error) { app.innerHTML = `${topBar()}<main class="wrap"><div class="box"><h2>Business not found</h2><p class="muted">${esc(r.error)}</p><a class="btn pri" href="#/">Go home</a></div></main>`; return; }
  const b = r.biz, names = (Array.isArray(b.staff) ? b.staff : String(b.staff || 'Staff').split(',')).map(x => String(x).trim()).filter(Boolean);
  let who = ls.get('vc-last-staff') && names.includes(ls.get('vc-last-staff')) ? ls.get('vc-last-staff') : names[0] || 'Staff';
  document.title = 'Staff login · ' + b.name;
  app.innerHTML = `<div class="login" style="--pc:${esc(b.color)}"><section class="lhead" style="--pc:${esc(b.color)}"><a href="#/" style="position:absolute;left:16px;top:16px;color:#fff;width:28px" aria-label="Home">${ui('back')}</a><div class="lg">${esc(b.name[0])}</div><h2 style="margin:0 0 10px">${esc(b.name)}</h2><span class="role">${ui('scan')} Staff app</span></section>
    <div class="lcard" style="text-align:center"><p style="margin:0 0 10px;font-weight:700">Who's at the counter?</p>
      <div class="row" id="who" style="justify-content:center">${names.map(n => `<button class="chip" data-w="${esc(n)}" aria-pressed="${n === who}"><span class="av" style="width:24px;height:24px;font-size:12px;display:inline-grid;margin-right:6px;vertical-align:middle;background:${avColor(n)}">${esc(n[0])}</span>${esc(n)}</button>`).join('')}</div>
      ${pinPad('sp')}<p class="muted small" style="margin:16px 0 0">${slug === 'demo' ? 'Demo PIN: 1234' : 'Ask the owner for the staff PIN'}</p></div></div>`;
  $('#who').onclick = e => { const w = e.target.closest('[data-w]')?.dataset.w; if (!w) return; who = w; $$('#who .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.w === w)); };
  wirePad('sp', async pin => { const r2 = await rpc('vc_staff', { p_slug: slug, p_pin: pin }); if (!r2.ok) return r2.error || 'Wrong PIN'; ls.set('vc-staff:' + slug, { pin, name: who }); ls.set('vc-last-staff', who); toast('Welcome, ' + who + '!', 'good'); route(); });
}
async function openStaffCard(code) {
  pauseCam = true;
  const r = await rpc('vc_card', { p_code: code });
  if (r.error) { toast(r.error, 'warn'); pauseCam = false; return; }
  const c = r.card, b = r.biz, s = staffSess(c.slug);
  if (!s) { toast('This card belongs to another business.', 'warn'); pauseCam = false; return; }
  buzz(40);
  const draw = (c, done) => {
    const ready = c.stamps >= b.total, needBill = (b.minBill || 0) > 0 && !ready;
    return `<div class="stack">
      <div class="row between" style="flex-wrap:nowrap"><div class="row" style="flex-wrap:nowrap"><span class="av" style="width:52px;height:52px;font-size:21px;background:${avColor(c.name)}">${esc(c.name[0])}</span><div><h2 style="margin:0">${esc(c.name)}</h2><span class="muted small">${c.visits} visits · ${c.rewards} rewards · last ${ago(c.last)}</span></div></div><button class="btn sm" data-close aria-label="Close">${ui('x')}</button></div>
      ${done ? `<div style="text-align:center;padding:10px 0"><div style="width:84px;height:84px;border-radius:50%;background:var(--ok);color:#fff;display:grid;place-items:center;margin:0 auto 10px;animation:stampIn .5s">${ui('check', 3)}</div><b style="font-size:18px">${esc(done)}</b></div>` : ''}
      ${passHTML(b, c, { qr: false, fresh: !!done })}
      ${done ? `<button class="btn dark wide" data-close>Scan next customer</button>` : `
        ${needBill ? `<label class="field" for="bill">Bill amount (₹) <span class="muted small">minimum ₹${esc(b.minBill)} for a stamp</span><input id="bill" inputmode="numeric" autofocus></label>` : ''}
        ${ready ? `<button class="btn gold wide" id="act" style="min-height:58px;font-size:18px">${ui('gift')}Redeem: ${esc(b.reward)}</button>` : `<button class="btn pri wide" id="act" style="min-height:58px;font-size:18px">${ui('check', 3)}Add stamp ${c.stamps + 1} of ${b.total}</button>`}`}
    </div>`;
  };
  const el = sheet(draw(c), () => { pauseCam = false; });
  const wire = () => { const a = $('#act', el); if (!a) return; a.onclick = async () => { a.disabled = true; const ready = c.stamps >= b.total;
    const res = await staffAction(ready ? 'redeem' : 'stamp', c.code, c.slug, $('#bill', el)?.value);
    if (res.ok) { confetti([b.color, '#ffd84a', '#fff'], 70); el.innerHTML = '<div class="grab"></div>' + draw(res.card, res.msg); setTimeout(() => { if (sheetClose && el.isConnected) closeSheet(); }, 4500); } else a.disabled = false; }; };
  wire();
}
/* camera scanner */
async function scanPhoto(file, onCode) {
  toast('Reading the QR…');
  try {
    const bmp = await createImageBitmap(file); let txt = null;
    if ('BarcodeDetector' in window) { try { const r = await new BarcodeDetector({ formats: ['qr_code'] }).detect(bmp); txt = r[0]?.rawValue || null; } catch (e) {} }
    if (!txt) { await loadJsQR(); const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas'); cv.width = bmp.width * k | 0; cv.height = bmp.height * k | 0; const cx = cv.getContext('2d'); cx.drawImage(bmp, 0, 0, cv.width, cv.height); const r = window.jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); txt = r?.data || null; }
    const m = txt && (txt.match(/card[\/-]([A-Za-z0-9]{6})/) || txt.match(/^([A-Z0-9]{6})$/));
    if (m) onCode(m[1].toUpperCase()); else toast('No card QR found in that photo. Try closer, or type the code.', 'warn');
  } catch (e) { toast('Could not read the photo. Type the code instead.', 'warn'); }
}
let camStream = null, camRAF = 0, pauseCam = false, detector = null;
async function loadJsQR() { if (window.jsQR) return; await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function startCam(onCode) {
  const box = $('#cam'); if (!box || camStream) return;
  if (!navigator.mediaDevices?.getUserMedia) { toast('This browser cannot open the camera here. Type the code, or use the phone camera app.', 'warn'); return; }
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
  } catch (e) { camStream = null; ls.set('vc-cam-ok', null); toast(ART ? 'The live camera is blocked inside Claude. Use "Take a photo of the card QR" or the phone camera app.' : 'Camera permission was not given. Allow it in the browser, or type the code.', 'warn'); return; }
  ls.set('vc-cam-ok', true);
  box.innerHTML = '<video playsinline muted autoplay></video><div class="frame"></div><div class="line"></div><div class="hint">Hold the card QR inside the frame</div>';
  const v = $('video', box); v.srcObject = camStream; try { await v.play(); } catch (e) {}
  if ('BarcodeDetector' in window) { try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; } }
  if (!detector) { try { await loadJsQR(); } catch (e) { toast('Scanner could not load. Type the code instead.', 'warn'); } }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let lastT = 0, lastCode = '', lastAt = 0;
  const tick = async t => {
    if (!camStream) return; camRAF = requestAnimationFrame(tick);
    if (pauseCam || t - lastT < 180 || v.readyState < 2) return; lastT = t;
    let txt = null;
    try {
      if (detector) { const r = await detector.detect(v); txt = r[0]?.rawValue || null; }
      else if (window.jsQR) { const w = 520, h = Math.round(w * v.videoHeight / v.videoWidth) || 520; cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h); const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); txt = r?.data || null; }
    } catch (e) {}
    if (!txt) return;
    const m = txt.match(/card[\/-]([A-Za-z0-9]{6})/) || txt.match(/^([A-Z0-9]{6})$/);
    if (!m) { if (Date.now() - lastAt > 3000) { toast('That QR is not a Visit Circle card.', 'warn'); lastAt = Date.now(); } return; }
    const code = m[1].toUpperCase(); if (code === lastCode && Date.now() - lastAt < 2500) return; lastCode = code; lastAt = Date.now();
    onCode(code);
  };
  camRAF = requestAnimationFrame(tick);
}
function stopCam() { cancelAnimationFrame(camRAF); if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; } }

/* ================= OWNER ================= */
async function vOwner(slug) {
  const pin = ownerPin(slug);
  if (!pin) return ownerLogin(slug);
  document.title = 'Dashboard · Visit Circle';
  app.innerHTML = `${topBar(`${modePill()}<button class="btn sm" id="olock" aria-label="Log out">${ui('lock')}</button>`)}
  <style>
    .kpi{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(min-width:600px){.kpi{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(min-width:1100px){.kpi{grid-template-columns:repeat(6,minmax(0,1fr))}}
    .kpi button{border:0;text-align:left;background:var(--surface);border-radius:20px;padding:14px;box-shadow:var(--shadow);cursor:pointer;display:grid;gap:2px}
    .kpi button span{font-size:13px;color:var(--mute);font-weight:600}
    .kpi button b{font:800 clamp(26px,6vw,34px)/1.05 Archivo,sans-serif}
    .kpi button small{font-size:12px;color:var(--mute)}
    .kpi .hot{background:var(--chili);color:#fff}.kpi .hot span,.kpi .hot small{color:#ffe1d9}
    .kpi .gold{background:var(--butter);color:#1a1410}.kpi .gold span,.kpi .gold small{color:#5a4a10}
    .chart{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:6px;align-items:end;height:170px;padding-top:18px}
    .chart div{display:grid;align-items:end;height:100%;position:relative}
    .chart i{display:block;background:var(--chili);border-radius:7px 7px 3px 3px;min-height:3px;transition:height .5s cubic-bezier(.2,1,.3,1)}
    .chart div:last-child i{background:var(--butter)}
    .chart b{position:absolute;left:0;right:0;text-align:center;font-size:11px;font-weight:700}
    .chart span{position:absolute;bottom:-20px;left:0;right:0;text-align:center;font-size:11px;color:var(--mute)}
    .g2{display:grid;gap:16px;align-items:start}@media(min-width:1000px){.g2{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}}
    .act .ev{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line2);font-size:14px}
    .act .ev>i{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:13px;background:var(--soft)}
    .act .ev>i.stamp{background:var(--chili);color:#fff}.act .ev>i.redeem{background:var(--butter);color:#1a1410}.act .ev>i.join{background:var(--ink);color:var(--bg)}
    .act .ev.fresh{animation:flash 1.8s}@keyframes flash{from{background:var(--butter)}}
    .cust{display:grid;gap:8px}
    .cust button{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:12px;align-items:center;text-align:left;border:0;background:var(--surface);border-radius:18px;padding:12px 14px;cursor:pointer;box-shadow:var(--shadow)}
    .av{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font:800 17px Archivo,sans-serif;color:#fff}
    .dotsrow{display:flex;gap:3px;margin-top:4px}.dotsrow i{width:9px;height:9px;border-radius:50%;border:1.5px solid var(--chili)}.dotsrow i.f{background:var(--chili)}
    .tag{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--soft);white-space:nowrap}
    .tag.ready{background:var(--butter);color:#1a1410}.tag.risk{background:#fde2dd;color:#9b1c0c}
    .sw{display:flex;flex-wrap:wrap;gap:10px}.sw button{width:42px;height:42px;border-radius:50%;border:3px solid transparent;cursor:pointer}
    .sw button[aria-pressed=true]{border-color:var(--ink);box-shadow:inset 0 0 0 3px var(--bg)}
    .des{display:grid;gap:18px}@media(min-width:1000px){.des{grid-template-columns:minmax(0,1fr) 380px}.des .pv{position:sticky;top:80px;align-self:start}}
    .f2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(max-width:520px){.f2{grid-template-columns:minmax(0,1fr)}}
    .stand{border-radius:28px;padding:26px 22px;text-align:center;color:#fff}
    .ohero{border-radius:28px;padding:22px;color:#fff;background:radial-gradient(120% 120% at 90% 0,color-mix(in srgb,var(--pc) 60%,#fff) 0,var(--pc) 40%,color-mix(in srgb,var(--pc) 55%,#000) 100%);box-shadow:0 20px 40px color-mix(in srgb,var(--pc) 30%,transparent);display:grid;gap:18px}
    .ohero .olg{width:52px;height:52px;border-radius:16px;background:#fff;color:var(--pc);display:grid;place-items:center;font:800 24px Archivo,sans-serif;flex:none}
    .ohero h1{font-size:clamp(26px,5vw,36px);margin:0}
    .today{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    .today div{background:rgba(255,255,255,.16);border-radius:18px;padding:12px 14px}
    .today b{display:block;font:800 clamp(26px,6vw,36px)/1 Archivo,sans-serif}.today span{font-size:13px;opacity:.9}
    .kpi button i{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;background:var(--soft);color:var(--chili);margin-bottom:6px}.kpi button i svg{width:18px;height:18px}
    .kpi .hot i,.kpi .gold i{background:rgba(255,255,255,.3);color:inherit}
    .lst>div{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line2)}
    .medal{font:800 13px Inter,sans-serif;color:var(--mute);width:18px;text-align:center}
  </style>
  <div class="ow"><nav class="tabs" aria-label="Dashboard">
    <button data-t="home" aria-current="true">${ui('home')}Home</button><button data-t="cust">${ui('users')}Customers</button><button data-t="card">${ui('card')}Card</button><button data-t="share">${ui('share')}QR codes</button><button data-t="set">${ui('gear')}Settings</button></nav>
    <main class="has-tabs" style="padding:16px 16px 0" id="ov"><div class="skel" style="height:500px"></div></main></div>`;
  $('#olock').onclick = () => { ls.set('vc-owner:' + slug, null); toast('Logged out.'); route(); };
  const st = { tab: sessionStorage.getItem('vc-otab') || 'home', data: null, filter: 'all', q: '', sort: 'last', seen: new Set(), firstLoad: true, dirty: false };
  const tabs = $$('.tabs [data-t]');
  const setTab = t => { st.tab = t; sessionStorage.setItem('vc-otab', t); tabs.forEach(x => x.setAttribute('aria-current', x.dataset.t === t)); st.formDrawn = false; drawOwner(st, slug, pin, load); window.scrollTo(0, 0); };
  tabs.forEach(t => t.onclick = () => setTab(t.dataset.t));
  const load = async () => {
    const r = await rpc('vc_owner', { p_slug: slug, p_pin: pin });
    if (r.network) return;
    if (r.error) { ls.set('vc-owner:' + slug, null); toast(r.error, 'bad'); return route(); }
    const prev = st.data && JSON.stringify([st.data.cards, st.data.events.slice(0, 5), st.data.biz]);
    st.data = r;
    if (!prev || prev !== JSON.stringify([r.cards, r.events.slice(0, 5), r.biz])) drawOwner(st, slug, pin, load, true);
  };
  setTab(st.tab);
  poll(load, 5000);
}
async function ownerLogin(slug) {
  app.innerHTML = `<main class="wrap"><div class="skel" style="height:460px;margin-top:30px"></div></main>`;
  const r = await rpc('vc_business_info', { p_slug: slug });
  if (r.error) { app.innerHTML = `${topBar()}<main class="wrap"><div class="box"><h2>Business not found</h2><p class="muted">${esc(r.error)}</p><a class="btn pri" href="#/">Go home</a></div></main>`; return; }
  const b = r.biz; document.title = 'Owner login · ' + b.name;
  app.innerHTML = `<div class="login" style="--pc:${esc(b.color)}"><section class="lhead" style="--pc:${esc(b.color)}"><a href="#/" style="position:absolute;left:16px;top:16px;color:#fff;width:28px" aria-label="Home">${ui('back')}</a><div class="lg">${esc(b.name[0])}</div><h2 style="margin:0 0 10px">${esc(b.name)}</h2><span class="role">${ui('home')} Owner dashboard</span></section>
    <div class="lcard" style="text-align:center"><p style="margin:0;font-weight:700">Enter your owner PIN</p>${pinPad('op')}<p class="muted small" style="margin:16px 0 0">${slug === 'demo' ? 'Demo PIN: 4321' : 'The PIN you chose when creating the card'}</p></div></div>`;
  wirePad('op', async pin => { const r2 = await rpc('vc_owner', { p_slug: slug, p_pin: pin }); if (!r2.ok) return r2.error || 'Wrong PIN'; ls.set('vc-owner:' + slug, pin); toast('Welcome back!', 'good'); route(); });
}
const isRisk = (c, b) => Date.now() - c.last > 21 * DAY && c.stamps < b.total;
function drawOwner(st, slug, pin, reload, fromPoll) {
  const v = $('#ov'); if (!v || !st.data) return;
  const d = st.data, b = d.biz, cards = d.cards, ev = d.events, now = Date.now(), wk = now - 7 * DAY;
  if (fromPoll && (st.tab === 'card' || st.tab === 'set') && st.formDrawn) return;
  const markSeen = () => { ev.forEach(e => st.seen.add(e.id)); if (ev.length) st.firstLoad = false; };
  if (st.tab === 'home') {
    const k = { members: cards.length, newWk: cards.filter(c => c.created > wk).length, visits: ev.filter(e => e.kind === 'stamp' && e.at > wk).length, ready: cards.filter(c => c.stamps >= b.total).length, risk: cards.filter(c => isRisk(c, b)).length, back: cards.length ? Math.round(cards.filter(c => c.visits >= 2).length / cards.length * 100) : 0, red: ev.filter(e => e.kind === 'redeem').length };
    const d0 = new Date(); d0.setHours(0, 0, 0, 0); const days = Array.from({ length: 14 }, (_, i) => +d0 - (13 - i) * DAY);
    const tdy = { visits: ev.filter(e => e.kind === 'stamp' && e.at >= +d0).length, joins: ev.filter(e => e.kind === 'join' && e.at >= +d0).length, rewards: ev.filter(e => e.kind === 'redeem' && e.at >= +d0).length };
    const readyL = cards.filter(c => c.stamps >= b.total).slice(0, 5), topL = [...cards].sort((a, x) => x.visits - a.visits).slice(0, 5);
    const counts = days.map(t => ev.filter(e => e.kind === 'stamp' && e.at >= t && e.at < t + DAY).length), mx = Math.max(4, ...counts);
    v.innerHTML = `<div class="stack" style="max-width:1100px">
      <section class="ohero" style="--pc:${esc(b.color)}"><div class="row between"><div class="row" style="flex-wrap:nowrap"><span class="olg">${esc(b.name[0])}</span><div><span style="opacity:.9;font-size:14px">${greet()}</span><h1>${esc(b.name)}</h1></div></div><div class="row"><a class="btn gold" href="#/staff/${esc(slug)}">${ui('scan')}Open scanner</a><button class="btn" id="hq" style="background:rgba(255,255,255,.18);color:#fff">${ui('share')}Join QR</button></div></div>
        <div class="today"><div><span>Visits today</span><b>${tdy.visits}</b></div><div><span>New members today</span><b>${tdy.joins}</b></div><div><span>Rewards today</span><b>${tdy.rewards}</b></div></div></section>
      ${cards.length < 2 ? `<div class="box" style="background:var(--butter);color:#1a1410"><h3>Start testing in 1 minute</h3><ol style="margin:0 0 12px;padding-left:20px;line-height:1.7"><li>Open <b>QR codes</b> and scan the join QR with your phone.</li><li>On a second phone, open the scanner and log in with staff PIN <b>${esc(d.staffPin)}</b>.</li><li>Scan the customer card. Watch this page update.</li></ol><button class="btn dark" id="samp">Or add 18 sample customers</button></div>` : ''}
      <div class="kpi">
        <button data-f="all"><i>${ui('users')}</i><span>Members</span><b>${k.members}</b><small>+${k.newWk} this week</small></button>
        <button data-f="all"><i>${ui('check')}</i><span>Visits</span><b>${k.visits}</b><small>stamps this week</small></button>
        <button data-f="ready" class="${k.ready ? 'gold' : ''}"><i>${ui('gift')}</i><span>Rewards ready</span><b>${k.ready}</b><small>to redeem</small></button>
        <button data-f="all"><i>${ui('spark')}</i><span>Came back</span><b>${k.back}%</b><small>2 or more visits</small></button>
        <button data-f="risk" class="${k.risk ? 'hot' : ''}"><i>${ui('send')}</i><span>Slipping away</span><b>${k.risk}</b><small>21+ days away</small></button>
        <button data-f="all"><i>${ui('gift')}</i><span>Rewards given</span><b>${k.red}</b><small>all time</small></button>
      </div>
      <div class="g2">
        <div class="box"><div class="row between"><h3 style="margin:0">Visits, last 14 days</h3><span class="muted small">${counts.reduce((a, x) => a + x, 0)} stamps</span></div>
          <div class="chart" style="margin-bottom:24px">${counts.map((n, i) => `<div title="${new Date(days[i]).toLocaleDateString([], { day: 'numeric', month: 'short' })}: ${n}"><i style="height:${n / mx * 100}%"></i>${n ? `<b style="bottom:calc(${n / mx * 100}% + 3px)">${n}</b>` : ''}<span>${i === 13 ? 'Today' : i % 2 ? new Date(days[i]).getDate() : ''}</span></div>`).join('')}</div></div>
        <div class="box act"><div class="row between" style="padding-bottom:6px"><h3 style="margin:0">Live activity</h3><span class="pill on"><i></i>live</span></div>
          ${ev.slice(0, 8).map(e => `<div class="ev ${!st.firstLoad && !st.seen.has(e.id) ? 'fresh' : ''}"><i class="${esc(e.kind)}">${e.kind === 'stamp' ? '+1' : e.kind === 'redeem' ? '★' : e.kind === 'join' ? 'J' : e.kind === 'referral' ? '♥' : '•'}</i><span><b>${esc(first(e.name))}</b> ${evText(e, b)}</span><span class="muted small">${ago(e.at)}</span></div>`).join('') || '<p class="empty">Activity appears here the moment it happens.</p>'}</div>
      </div>
      <div class="g2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))">
        <div class="box lst"><div class="row between" style="border:0;padding-top:0;display:flex"><h3 style="margin:0">Rewards ready to give</h3><span class="tag ready">${k.ready}</span></div>
          ${readyL.map(c => `<div><span class="av" style="background:${avColor(c.name)}">${esc(c.name[0])}</span><span><b>${esc(c.name)}</b><span class="muted small" style="display:block">${esc(b.reward)}</span></span><button class="btn sm gold" data-red="${esc(c.code)}">Redeem</button></div>`).join('') || '<p class="muted" style="margin:8px 0 0">No rewards waiting. Full cards appear here.</p>'}</div>
        <div class="box lst"><div class="row between" style="border:0;padding-top:0;display:flex"><h3 style="margin:0">Top regulars</h3><span class="muted small">by visits</span></div>
          ${topL.map((c, i) => `<div style="grid-template-columns:18px 44px minmax(0,1fr) auto"><span class="medal">${i + 1}</span><span class="av" style="background:${avColor(c.name)}">${esc(c.name[0])}</span><span><b>${esc(c.name)}</b><span class="muted small" style="display:block">${c.visits} visits · ${c.rewards} rewards</span></span>${ring(c, b, 42)}</div>`).join('') || '<p class="muted" style="margin:8px 0 0">Your most loyal customers will show here.</p>'}</div>
      </div></div>`;
    $$('[data-red]', v).forEach(x => x.onclick = async () => { x.disabled = true; const r = await rpc('vc_owner_card', { p_slug: slug, p_pin: pin, p_code: x.dataset.red, p_action: 'redeem' }); toast(r.msg || r.error, r.ok ? 'good' : 'warn'); if (r.ok) confetti(undefined, 60); reload(); });
    $('#hq').onclick = () => sheet(`<div style="text-align:center"><h2>Scan to join ${esc(b.name)}</h2><p class="muted">Show this to a customer at the bill counter.</p><div style="background:#fff;padding:16px;border-radius:22px;max-width:320px;margin:0 auto">${qr(link('join/' + slug))}</div><button class="btn wide" data-close style="margin-top:16px">Done</button></div>`);
    $$('.kpi button', v).forEach(x => x.onclick = () => { st.filter = x.dataset.f; $$('.tabs [data-t]').find(t => t.dataset.t === 'cust').click(); });
    if ($('#samp')) $('#samp').onclick = async e => { e.target.disabled = true; e.target.textContent = 'Adding…'; const r = await rpc('vc_owner_bulk', { p_slug: slug, p_pin: pin, p_action: 'samples' }); toast(r.msg || r.error, r.ok ? 'good' : 'warn'); reload(); };
    markSeen();
  } else if (st.tab === 'cust') {
    const focus = document.activeElement?.id === 'oq';
    if (!$('#oq')) v.innerHTML = `<div class="stack" style="max-width:900px"><div class="row between"><h1 style="margin:0;font-size:clamp(28px,6vw,40px)">Customers</h1><button class="btn" id="wb">${ui('send')}Win back</button></div>
      <input id="oq" type="search" placeholder="Search name, phone or card code" style="min-height:50px;border-radius:14px;border:1.5px solid var(--line2);background:var(--surface);padding:0 14px" aria-label="Search">
      <div class="row"><div class="row" id="of"></div><select id="os" class="chip" aria-label="Sort"><option value="last">Last visit</option><option value="stamps">Most stamps</option><option value="visits">Most visits</option><option value="new">Newest</option><option value="name">Name</option></select></div>
      <p class="muted small" id="oc" style="margin:0"></p><div class="cust" id="ol"></div></div>`;
    const list = () => {
      $('#of').innerHTML = [['all', 'All'], ['ready', 'Reward ready'], ['risk', 'Slipping'], ['new', 'New'], ['ref', 'Referred']].map(([f, l]) => `<button class="chip" data-f="${f}" aria-pressed="${st.filter === f}">${l}</button>`).join('');
      $('#os').value = st.sort;
      const q = st.q.toLowerCase();
      let rows = cards.filter(c => st.filter === 'ready' ? c.stamps >= b.total : st.filter === 'risk' ? isRisk(c, b) : st.filter === 'new' ? c.created > wk : st.filter === 'ref' ? !!c.ref : true).filter(c => !q || (c.name + ' ' + c.phone + ' ' + c.code).toLowerCase().includes(q));
      rows.sort({ last: (a, x) => x.last - a.last, stamps: (a, x) => x.stamps - a.stamps, visits: (a, x) => x.visits - a.visits, new: (a, x) => x.created - a.created, name: (a, x) => a.name.localeCompare(x.name) }[st.sort]);
      $('#oc').textContent = `${rows.length} of ${cards.length} customers`;
      $('#ol').innerHTML = rows.map(c => `<button data-c="${esc(c.code)}"><span class="av" style="background:${avColor(c.name)}">${esc(c.name[0])}</span><span><b>${esc(c.name)}</b> ${c.stamps >= b.total ? '<span class="tag ready">Reward ready</span>' : isRisk(c, b) ? '<span class="tag risk">Slipping</span>' : c.created > wk ? '<span class="tag">New</span>' : ''}<span class="muted small" style="display:block;margin-top:2px">${c.visits} visits · last ${ago(c.last)}</span></span>${ring(c, b)}</button>`).join('') || `<p class="empty">${cards.length ? 'No customers match.' : 'No customers yet. Share your join QR to get the first one.'}</p>`;
    };
    list();
    $('#oq').value = st.q; if (focus) $('#oq').focus();
    $('#oq').oninput = e => { st.q = e.target.value; list(); };
    $('#os').onchange = e => { st.sort = e.target.value; list(); };
    $('#of').onclick = e => { const f = e.target.closest('[data-f]')?.dataset.f; if (f) { st.filter = f; list(); } };
    $('#ol').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) custSheet(st, slug, pin, c, reload); };
    $('#wb').onclick = async e => { const n = cards.filter(c => isRisk(c, b)).length; if (!n) return toast('No slipping customers right now.', 'warn'); e.currentTarget.disabled = true; const r = await rpc('vc_owner_bulk', { p_slug: slug, p_pin: pin, p_action: 'winback' }); toast(r.msg || r.error, r.ok ? 'good' : 'warn'); e.target.disabled = false; reload(); };
  } else if (st.tab === 'card') {
    st.formDrawn = true; drawDesigner(v, st, slug, pin, reload);
  } else if (st.tab === 'share') {
    const join = link('join/' + slug), staff = link('staff/' + slug);
    v.innerHTML = `<div class="stack" style="max-width:900px"><h1 style="margin:0;font-size:clamp(28px,6vw,40px)">QR codes</h1>
      <div class="g2"><div class="stand" style="background:${esc(b.color)}" id="post">${posterInner(b, join)}</div>
      <div class="stack"><div class="box"><h3>Counter poster</h3><p class="muted">Customers scan this with their camera to join. Print it or keep it on a tablet at the bill counter.</p><div class="row"><button class="btn pri" id="dl">${ui('download')}Download poster</button><a class="btn" href="#/poster/${esc(slug)}">Full screen</a><button class="btn" id="cj">${ui('copy')}Copy link</button></div></div>
      <div class="box"><h3>Staff app</h3><div style="display:grid;grid-template-columns:110px minmax(0,1fr);gap:14px;align-items:center"><div style="background:#fff;padding:8px;border-radius:14px">${qr(staff)}</div><p class="muted" style="margin:0">Staff scan this once to open the scanner, then log in with PIN <b>${esc(d.staffPin)}</b>.</p></div><button class="btn" id="cs" style="margin-top:12px">${ui('copy')}Copy staff link</button></div></div></div></div>`;
    $('#dl').onclick = () => downloadPoster(b, join);
    $('#cj').onclick = () => copyText(join, 'Join link copied.');
    $('#cs').onclick = () => copyText(staff, 'Staff link copied.');
  } else if (st.tab === 'set') {
    st.formDrawn = true;
    v.innerHTML = `<div class="stack" style="max-width:700px"><h1 style="margin:0;font-size:clamp(28px,6vw,40px)">Settings</h1>
      <form class="box stack" id="sf">
        <h3 style="margin:0">Staff and security</h3>
        <label class="field" for="sn">Staff names (comma separated)<input id="sn" value="${esc((Array.isArray(b.staff) ? b.staff : [b.staff || '']).join(', '))}" maxlength="120"></label>
        <div class="f2"><label class="field" for="spn">Staff PIN<input id="spn" inputmode="numeric" maxlength="4" value="${esc(d.staffPin)}"></label><label class="field" for="opn">New owner PIN <span class="muted small">(leave empty to keep)</span><input id="opn" inputmode="numeric" maxlength="4"></label></div>
        <h3 style="margin:8px 0 0">Stamp rules</h3>
        <div class="f2"><label class="field" for="sc">Time between stamps on one card<select id="sc">${[[1, '1 minute (testing)'], [60, '1 hour'], [240, '4 hours'], [720, '12 hours'], [1440, '1 day']].map(([m, l]) => `<option value="${m}" ${+b.cool === m ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field" for="sm">Minimum bill for a stamp (₹)<input id="sm" inputmode="numeric" maxlength="6" value="${esc(b.minBill || 0)}"></label></div>
        <button class="btn pri" id="ss">Save settings</button></form>
      <div class="box stack"><h3 style="margin:0">Test data</h3><p class="muted" style="margin:0">Fill the dashboard with made-up customers, or wipe everything before going live.</p>
        <div class="row"><button class="btn" id="sx">${ui('spark')}Add 18 sample customers</button><button class="btn line" id="sclr" style="color:#dc2626">Delete all customers</button></div></div>
      <p class="muted small">Business link code: <b>${esc(slug)}</b> · ${REMOTE ? 'connected to your Supabase database' : 'demo mode on this device'}</p></div>`;
    $('#sf').onsubmit = async e => { e.preventDefault(); const sp = $('#spn').value.replace(/\D/g, ''), op = $('#opn').value.replace(/\D/g, '');
      if (sp.length !== 4) return toast('Staff PIN must be 4 digits.', 'warn'); if (op && op.length !== 4) return toast('Owner PIN must be 4 digits.', 'warn');
      const r = await rpc('vc_owner_save', { p_slug: slug, p_pin: pin, p_design: { staff: $('#sn').value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 12), cool: +$('#sc').value, minBill: +$('#sm').value.replace(/\D/g, '') || 0 }, p_staff_pin: sp, p_new_owner_pin: op || null });
      if (r.ok) { if (op) ls.set('vc-owner:' + slug, op); toast('Settings saved.', 'good'); if (op) return route(); reload(); } else toast(r.error, 'bad'); };
    $('#sx').onclick = async e => { e.currentTarget.disabled = true; const r = await rpc('vc_owner_bulk', { p_slug: slug, p_pin: pin, p_action: 'samples' }); toast(r.msg || r.error, r.ok ? 'good' : 'warn'); e.target.disabled = false; reload(); };
    $('#sclr').onclick = async e => { const btn = e.currentTarget; if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = 'Tap again to delete every customer'; setTimeout(() => { if (btn.isConnected) { btn.dataset.sure = ''; btn.textContent = 'Delete all customers'; } }, 5000); return; }
      btn.disabled = true; const r = await rpc('vc_owner_bulk', { p_slug: slug, p_pin: pin, p_action: 'clear' }); toast(r.msg || r.error, r.ok ? 'good' : 'warn'); const m = myCards(); delete m[slug]; ls.set('vc-my', m); reload(); btn.disabled = false; btn.dataset.sure = ''; btn.textContent = 'Delete all customers'; };
  }
}
const evText = (e, b) => ({ join: 'joined', stamp: `got stamp ${e.n}/${b.total}`, bonus: 'reached the half-way bonus', redeem: 'redeemed a reward', void: 'had a stamp removed', referral: 'earned a referral stamp', message: 'was sent a message' }[e.kind] || esc(e.kind)) + (e.by ? ` <span class="muted small">· ${esc(e.by)}</span>` : '');
function custSheet(st, slug, pin, code, reload) {
  const draw = () => {
    const c = st.data.cards.find(x => x.code === code), b = st.data.biz; if (!c) { closeSheet(); return ''; }
    const hist = st.data.events.filter(e => e.code === code).slice(0, 20);
    const ready = c.stamps >= b.total;
    return `<div class="stack"><div class="row between"><div class="row"><span class="av" style="background:${avColor(c.name)}">${esc(c.name[0])}</span><div><h2 style="margin:0">${esc(c.name)}</h2><span class="muted small">Joined ${new Date(c.created).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}${c.bday ? ' · birthday in ' + MONTHS[c.bday - 1] : ''}</span></div></div><button class="btn sm" data-close aria-label="Close">${ui('x')}</button></div>
      <div class="row"><a class="btn sm" href="tel:+91${esc(c.phone)}">${ui('phone')}Call</a><a class="btn sm" href="https://wa.me/91${esc(c.phone)}" target="_blank" rel="noopener">${ui('chat')}WhatsApp</a><span class="muted small">+91 ${esc(c.phone)} · ${esc(c.code)}</span></div>
      ${passHTML(b, c, { qr: false })}
      <div class="row">${ready ? `<button class="btn gold" data-a="redeem">${ui('gift')}Redeem reward</button>` : `<button class="btn pri" data-a="stamp">${ui('plus')}Add stamp</button>`}<button class="btn" data-a="void" ${c.stamps ? '' : 'disabled'}>Remove a stamp</button></div>
      <form class="row" id="mf" style="flex-wrap:nowrap"><input id="mt" maxlength="120" placeholder="Message on their card, e.g. Happy birthday!" value="${esc(c.msg || '')}" style="flex:1;min-height:48px;border-radius:14px;border:1.5px solid var(--line2);background:var(--surface);padding:0 12px" aria-label="Message"><button class="btn dark">${ui('send')}</button></form>
      <div class="box" style="box-shadow:none;border:1px solid var(--line2)"><h3>History</h3>${hist.map(e => `<div class="row between" style="padding:7px 0;border-top:1px solid var(--line2);font-size:14px"><span>${evText(e, b)}</span><span class="muted small">${ago(e.at)}</span></div>`).join('') || '<p class="muted">No history.</p>'}</div>
      <button class="btn line" data-a="delete" style="color:#dc2626;justify-self:start">Delete customer</button></div>`;
  };
  const el = sheet(draw());
  const wire = () => {
    $$('[data-a]', el).forEach(x => x.onclick = async () => {
      const a = x.dataset.a;
      if (a === 'delete' && !x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Tap again to delete for good'; return; }
      x.disabled = true; const r = await rpc('vc_owner_card', { p_slug: slug, p_pin: pin, p_code: code, p_action: a });
      toast(r.msg || r.error, r.ok ? 'good' : 'warn'); if (r.ok && (a === 'stamp' || a === 'redeem')) confetti(undefined, 60);
      await reload(); if (a === 'delete') return closeSheet(); el.innerHTML = '<div class="grab"></div>' + draw(); wire(); });
    $('#mf', el).onsubmit = async e => { e.preventDefault(); const r = await rpc('vc_owner_card', { p_slug: slug, p_pin: pin, p_code: code, p_action: 'message', p_text: $('#mt', el).value }); toast(r.msg || r.error, r.ok ? 'good' : 'warn'); reload(); };
  };
  wire();
}
function drawDesigner(v, st, slug, pin, reload) {
  const b = { ...st.data.biz }; let color = b.color;
  v.innerHTML = `<div class="stack" style="max-width:1100px"><h1 style="margin:0;font-size:clamp(28px,6vw,40px)">Card design</h1>
    <div class="des"><form class="box stack" id="df" autocomplete="off">
      <div class="field">Business type<div class="row" id="dt">${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${b.type === k}">${t.label}</button>`).join('')}</div></div>
      <label class="field" for="dn">Business name<input id="dn" maxlength="30" value="${esc(b.name)}"></label>
      <div class="f2"><label class="field" for="dtot">Stamps to reward<select id="dtot">${[4, 5, 6, 7, 8, 9, 10, 12].map(n => `<option ${+b.total === n ? 'selected' : ''} value="${n}">${n} visits</option>`).join('')}</select></label>
      <label class="field" for="dr">Reward<input id="dr" maxlength="40" value="${esc(b.reward)}"></label>
      <label class="field" for="db">Half-way bonus<input id="db" maxlength="40" value="${esc(b.bonus)}"></label>
      <label class="field" for="do">Friend's first-visit offer<input id="do" maxlength="40" value="${esc(b.offer)}"></label></div>
      <label class="field" for="dw">Offer of the week (shown at the top of every card)<input id="dw" maxlength="90" value="${esc(b.news || '')}" placeholder="e.g. 20% off hair spa this week"></label>
      <div class="field">Card colour<div class="sw" id="dc">${COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === color}"></button>`).join('')}</div></div>
      <div class="row"><button class="btn pri" id="ds">Save and update every card</button><span class="muted small" id="dst"></span></div>
    </form><div class="pv"><p class="muted small" style="margin:0 0 8px">Live preview</p><div id="dp"></div></div></div></div>`;
  const val = () => ({ type: $('[data-k][aria-pressed=true]', v)?.dataset.k || b.type, name: $('#dn').value.trim() || 'My business', total: +$('#dtot').value, reward: $('#dr').value.trim() || 'Free reward', bonus: $('#db').value.trim() || 'Small treat', offer: $('#do').value.trim() || 'a first-visit treat', news: $('#dw').value.trim(), color });
  const prev = () => { const x = { ...b, ...val() }; $('#dp').innerHTML = passHTML(x, { code: 'SAMPLE', name: 'Priya', stamps: Math.min(3, x.total), rewards: 0 }); };
  prev();
  $('#df').oninput = () => { $('#dst').textContent = 'Unsaved changes'; prev(); };
  $('#dt').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; $$('#dt .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k)); const t = TYPES[k]; $('#dr').value = t.reward; $('#db').value = t.bonus; $('#do').value = t.offer; $('#dw').value = t.news; color = t.color; $$('#dc button').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === color)); $('#dst').textContent = 'Unsaved changes'; prev(); };
  $('#dc').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; color = c; $$('#dc button').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === c)); $('#dst').textContent = 'Unsaved changes'; prev(); };
  $('#df').onsubmit = async e => { e.preventDefault(); const btn = $('#ds'); btn.disabled = true; const r = await rpc('vc_owner_save', { p_slug: slug, p_pin: pin, p_design: val() }); btn.disabled = false;
    if (r.ok) { $('#dst').textContent = 'Saved. Every card shows the new design.'; toast('Saved and pushed to every card.', 'good'); confetti([color, '#ffd84a', '#fff'], 50); st.data.biz = r.biz; } else toast(r.error, 'bad'); };
}

/* ================= POSTER ================= */
function posterInner(b, url) {
  return `<div style="width:64px;height:64px;border-radius:50%;background:#fff;color:${esc(b.color)};display:grid;place-items:center;font:800 30px Archivo,sans-serif;margin:0 auto">${esc(b.name[0])}</div>
    <p style="margin:10px 0 0;font-weight:700">${esc(b.name)}</p><h2 style="font-size:clamp(30px,7vw,40px);margin:8px 0">Your ${b.total}th visit is on us</h2>
    <p style="margin:0 auto;opacity:.95">${esc(b.reward)}. Join our stamp card in 15 seconds.</p>
    <div style="background:#fff;border-radius:22px;padding:14px;margin:18px auto;width:min(250px,100%)">${qr(url)}</div>
    <p style="margin:0;font-weight:700">Scan with your phone camera. No app needed.</p><p style="margin:6px 0 0;opacity:.8;font-size:13px">Powered by Visit Circle</p>`;
}
async function vPoster(slug) {
  const r = await rpc('vc_business_info', { p_slug: slug });
  if (r.error) { app.innerHTML = `${topBar()}<main class="wrap"><div class="box"><h2>Business not found</h2></div></main>`; return; }
  const b = r.biz, url = link('join/' + slug); document.title = b.name + ' · scan to join';
  app.innerHTML = `${topBar(`<button class="btn sm pri" id="pd">${ui('download')}Download</button>`)}<main style="min-height:calc(100dvh - 60px);display:grid;place-items:center;padding:16px"><div class="stand" style="background:${esc(b.color)};width:min(440px,100%);border-radius:30px;padding:30px 24px;text-align:center;color:#fff;box-shadow:0 30px 60px rgba(0,0,0,.25)">${posterInner(b, url)}</div></main>`;
  $('#pd').onclick = () => downloadPoster(b, url);
}
function downloadPoster(b, url) {
  const W = 1240, H = 1754, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.fillStyle = b.color; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 190, 80, 0, Math.PI * 2); x.fill();
  x.fillStyle = b.color; x.font = '800 90px Archivo, Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.name[0], W / 2, 196);
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.font = '700 48px Inter, sans-serif'; x.fillText(b.name, W / 2, 340);
  x.font = '800 104px Archivo, Inter, sans-serif'; wrapText(x, `Your ${b.total}th visit is on us`, W / 2, 470, W - 160, 112);
  x.font = '500 44px Inter, sans-serif'; wrapText(x, `${b.reward}. Join our stamp card in 15 seconds.`, W / 2, 740, W - 220, 56);
  const m = qrMatrix(url), size = 640, cell = Math.floor(size / (m.n + 8)), qs = cell * (m.n + 8), ox = (W - qs) / 2, oy = 860;
  x.fillStyle = '#fff'; roundRect(x, ox - 30, oy - 30, qs + 60, qs + 60, 40); x.fill();
  x.fillStyle = '#111'; for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) x.fillRect(ox + (c + 4) * cell, oy + (r + 4) * cell, cell, cell);
  x.fillStyle = '#fff'; x.font = '700 46px Inter, sans-serif'; x.fillText('Scan with your phone camera. No app needed.', W / 2, oy + qs + 120);
  x.globalAlpha = .75; x.font = '500 30px Inter, sans-serif'; x.fillText('Powered by Visit Circle', W / 2, H - 60); x.globalAlpha = 1;
  if (ART) { cv.toBlob(async bl => { let dl = null; try { dl = await window.claude.use('downloads'); } catch (e) {} if (!dl) return toast('Saving files is not available here. Open the full-screen poster and take a screenshot.', 'warn');
    try { await dl.save({ filename: b.name.replace(/[^\w]+/g, '-') + '-counter-qr.png', data: bl }); toast('Poster saved. Print it at A5 or A4.', 'good'); } catch (e) { if (e && e.code !== 'declined') toast('Could not save the poster: ' + (e.message || e.code), 'warn'); } }, 'image/png'); return; }
  cv.toBlob(bl => { const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = b.name.replace(/[^\w]+/g, '-') + '-counter-qr.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Poster downloaded. Print it at A5 or A4.', 'good'); }, 'image/png');
}
function wrapText(x, t, cx, y, maxW, lh) { const words = t.split(' '); let line = ''; for (const w of words) { const test = line ? line + ' ' + w : w; if (x.measureText(test).width > maxW && line) { x.fillText(line, cx, y); line = w; y += lh; } else line = test; } x.fillText(line, cx, y); }
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

/* ================= NEW BUSINESS ================= */
function vNew() {
  document.title = 'Create a card · Visit Circle';
  let type = 'salon', color = TYPES.salon.color;
  app.innerHTML = `${topBar()}<main class="wrap stack"><div><h1 style="margin:0">Create your stamp card</h1><p class="muted">Takes one minute. You get your own join QR, staff app and dashboard.</p></div>
    <form class="box stack" id="nf" autocomplete="off">
      <div class="field">Type of business<div class="row" id="nt">${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${k === type}">${t.label}</button>`).join('')}</div></div>
      <label class="field" for="nn">Business name<input id="nn" maxlength="30" placeholder="${esc(TYPES.salon.name)}"></label>
      <label class="field" for="nr">Reward on the last stamp<input id="nr" maxlength="40" value="${esc(TYPES.salon.reward)}"></label>
      <div class="f2" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px"><label class="field" for="ntot">Stamps<select id="ntot">${[4, 5, 6, 7, 8, 10].map(n => `<option ${n === 6 ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="field" for="np">Owner PIN (4 digits)<input id="np" inputmode="numeric" maxlength="4" placeholder="Choose a PIN"></label></div>
      <div class="field">Colour<div class="sw" id="nc" style="display:flex;flex-wrap:wrap;gap:10px">${COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c};width:42px;height:42px;border-radius:50%;border:3px solid ${c === color ? 'var(--ink)' : 'transparent'};cursor:pointer" aria-label="Colour ${c}"></button>`).join('')}</div></div>
      <div id="np2"></div>
      <div class="err" id="ne" style="color:#dc2626;font-weight:600;min-height:1.3em" aria-live="polite"></div>
      <button class="btn pri wide" id="ng">Create my card</button>
      <p class="muted small" style="margin:0">Staff PIN starts as 1234. Change it in Settings.</p></form></main>`;
  const pv = () => { const t = TYPES[type]; $('#np2').innerHTML = passHTML({ ...t, type, name: $('#nn').value.trim() || t.name, reward: $('#nr').value.trim() || t.reward, total: +$('#ntot').value, color }, { code: 'SAMPLE', name: 'Priya', stamps: 2, rewards: 0 }, { qr: false }); };
  pv();
  $('#nt').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; type = k; color = TYPES[k].color; $$('#nt .chip').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k)); $('#nr').value = TYPES[k].reward; $('#nn').placeholder = TYPES[k].name; $$('#nc button').forEach(x => x.style.borderColor = x.dataset.c === color ? 'var(--ink)' : 'transparent'); pv(); };
  $('#nc').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; color = c; $$('#nc button').forEach(x => x.style.borderColor = x.dataset.c === c ? 'var(--ink)' : 'transparent'); pv(); };
  $('#nf').oninput = pv;
  $('#nf').onsubmit = async e => { e.preventDefault(); const name = $('#nn').value.trim(), p = $('#np').value.replace(/\D/g, '');
    if (name.length < 2) return $('#ne').textContent = 'Please enter the business name.';
    if (p.length !== 4) return $('#ne').textContent = 'Choose a 4-digit owner PIN.';
    $('#ne').textContent = ''; $('#ng').disabled = true;
    const t = TYPES[type]; const design = { type, name, color, total: +$('#ntot').value, reward: $('#nr').value.trim() || t.reward, bonus: t.bonus, offer: t.offer, news: t.news, cool: 240, minBill: 0, staff: ['Staff 1', 'Staff 2', 'Owner'] };
    const r = await rpc('vc_create', { p_design: design, p_owner_pin: p, p_staff_pin: '1234' }); $('#ng').disabled = false;
    if (!r.ok) return $('#ne').textContent = r.error || 'Could not create it.';
    ls.set('vc-owner:' + r.slug, p); sessionStorage.setItem('vc-otab', 'share'); confetti([color, '#ffd84a', '#fff']); toast(name + ' is ready! Here are your QR codes.', 'good'); go('#/owner/' + r.slug); };
}

/* ---------------- start ---------------- */
if (!ART && 'serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
initDB();
DBM.ready.then(() => { if (!parseHash().length) route(); });
route();
})();
