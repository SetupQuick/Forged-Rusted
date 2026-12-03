'use strict';
(() => {
// =====================================================================
//  Zimní chata – vánoční únikovka
// =====================================================================
const CFG = Object.assign({ proKoho: 'tátu', osloveni: 'Milý tati,', zprava: '', podpis: '' }, window.DAREK || {});
const SAVE_KEY = 'zimni-chata-save-v1';
const $ = s => document.querySelector(s);
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function btn(label, cls, fn) { const b = el('button', cls || 'btn', label); b.type = 'button'; b.addEventListener('click', fn); return b; }
function p(html) { return el('p', null, html); }

// ---------------------------------------------------------------------
//  Data
// ---------------------------------------------------------------------
const BOOKS = [
  { t: 'Kronika zimních nocí', y: 1823, c: '#7a2e2e' },
  { t: 'O hvězdách a pastýřích', y: 1847, c: '#2e4a7a' },
  { t: 'Lesy pod sněhem', y: 1869, c: '#2f5d3a' },
  { t: 'Elegie o svíčce', y: 1888, c: '#8a6a2a' },
  { t: 'Dějiny vánočního kapra', y: 1902, c: '#5a3a6e' },
  { t: 'Almanach hlavolamů', y: 1925, c: '#7a4a24' },
];
const CLOCK_ANSWER = 4 * 60 + 15;             // 4:15  (2 svíčky × 2 punčochy, 3 dárky → :15)
const SN = 4;                                  // posuvný hlavolam SN×SN
const PN = 4;                                  // obraz PN×PN dílků
const ROWS = 5;                                // řady žárovek na stromečku
const TREE_HINT_AFTER = 40;                    // napovídání žárovky až po tolika klepnutích
const ALBUM = Array.isArray(CFG.album) ? CFG.album.filter(a => a && a.otazka && a.odpovedi && a.odpovedi.length) : [];
const ALBUM_ON = ALBUM.length > 0;
const ALBUM_REVEAL_AFTER = 3;                  // po tolika chybách (a s nápovědou) jde odpověď prozradit
// Trezor: s albem má pět symbolů, bez alba čtyři.
const SAFE_SYMS = ALBUM_ON ? ['🔔', '⭐', '🎁', '❄️', '🕯️'] : ['🔔', '⭐', '❄️', '🕯️'];
const SAFE_CODE = ALBUM_ON ? [8, 3, 4, 6, 1] : [8, 3, 6, 1];
const CARD_IDS = ['k_hvezda', 'k_zvonek', 'k_svicka', 'k_vlocka'].concat(ALBUM_ON ? ['k_darek'] : []);
const RW = ALBUM_ON ? 1370 : 1200;             // šířka místnosti v SVG jednotkách
const RH = 700;
function norm(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const CRYPT_WORD = 'SVETLO';
// Knižní šifra: kniha (pořadí podle roku) · slovo · písmeno
const CIPHER = 'III-3-1 · IV-3-2 · IV-1-3 · II-4-4 · VI-2-2 · I-3-2';
function roman(n) {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let r = ''; for (const [v, l] of t) while (n >= v) { r += l; n -= v; } return r;
}
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const ITEMS = {
  klicek:   { name: 'Malý klíček', icon: '🔑', desc: 'Malý mosazný klíček. Pasoval by do zámku nějakého nábytku.' },
  zapisnik: { name: 'Dědečkův zápisník', icon: '📔', open: () => openNotebook() },
  // card: [symbol, co je napsané na kartičce, skutečná číslice]
  k_hvezda: { name: 'Kartička s hvězdou', card: ['⭐', '√9', 3] },
  k_zvonek: { name: 'Kartička se zvonkem', card: ['🔔', '2³', 8] },
  k_svicka: { name: 'Kartička se svíčkou', card: ['🕯️', 'I', 1] },
  k_vlocka: { name: 'Kartička s vločkou', card: ['❄️', '3!', 6] },
  k_darek:  { name: 'Kartička s dárkem', card: ['🎁', '||||', 4] },
  kryptex:  { name: 'Kryptex', icon: '📜', open: () => openCryptex() },
  klic:     { name: 'Velký železný klíč', icon: '🗝️', desc: 'Těžký, starý železný klíč. Vypadá jako od vchodových dveří!' },
};

// Stromeček: 10 žárovek v trojúhelníku (řady 1-2-3-4). Klepnutí přepne žárovku i sousedy.
const BULBS = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c <= r; c++) BULBS.push({ r, c });
const bidx = (r, c) => (r < 0 || r >= ROWS || c < 0 || c > r) ? -1 : r * (r + 1) / 2 + c;
const NB = BULBS.map(({ r, c }) =>
  [[r, c], [r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c], [r + 1, c + 1]]
    .map(([a, b]) => bidx(a, b)).filter(i => i >= 0));
const BULB_COLORS = ['#ff4d4d', '#ffd84a', '#4dc3ff', '#7dff7a', '#ff9ef0'];
function bulbPos(i) { const { r, c } = BULBS[i]; return [965 + (c - r / 2) * 36, [250, 312, 372, 425, 497][r]]; }
function pressLights(arr, i) { for (const j of NB[i]) arr[j] = !arr[j]; }

// ---------------------------------------------------------------------
//  Stav a ukládání
// ---------------------------------------------------------------------
function fresh() {
  return { v: 1, started: false, finished: false, playMs: 0, inv: [], flags: {},
    slide: null, lights: null, clock: 10 * 60 + 50, books: null, rot: null,
    safe: [0, 0, 0, 0, 0], crypt: null, album: null, sound: true, nums: false, seenIntroTip: false };
}
function load() {
  try {
    const o = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (o && o.v === 1) return Object.assign(fresh(), o);
  } catch (e) { /* nic */ }
  return fresh();
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* nic */ } }
let S = load();

function initPuzzles() {
  const NS = SN * SN, EMPTY = NS - 1;
  if (!S.slide || S.slide.length !== NS) {
    const a = [...Array(NS).keys()];
    let prev = -1;
    for (let k = 0; k < 600 || isSolvedSlide(a); k++) {
      const e = a.indexOf(EMPTY);
      const opts = slideNeighbors(e).filter(n => n !== prev);
      const n = opts[Math.floor(Math.random() * opts.length)];
      [a[e], a[n]] = [a[n], a[e]]; prev = e;
    }
    S.slide = a;
  }
  if (!S.lights || S.lights.length !== BULBS.length) {
    const L = Array(BULBS.length).fill(true);
    [2, 4, 7, 11, 13, 14].forEach(i => pressLights(L, i));
    S.lights = L;
  }
  if (!S.books) S.books = [4, 5, 0, 3, 1, 2];
  if (!S.rot || S.rot.length !== PN * PN) S.rot = [1, 3, 2, 0, 2, 1, 3, 1, 3, 2, 1, 2, 0, 3, 1, 2];
  if (!S.crypt) S.crypt = [3, 14, 7, 20, 1, 9];
  if (S.treeTaps == null) S.treeTaps = 0;
  while (S.safe.length < SAFE_CODE.length) S.safe.push(0);
  if (!S.album) S.album = { ok: [], tries: [], hint: [], page: 0 };
  save();
}

const has = id => S.inv.includes(id);
let newItem = null;
function give(id) { if (!has(id)) { S.inv.push(id); newItem = id; sfx.item(); } save(); renderInv(); }
function take(id) { S.inv = S.inv.filter(x => x !== id); save(); renderInv(); }

// ---------------------------------------------------------------------
//  Zvuk a vibrace
// ---------------------------------------------------------------------
let actx = null;
function tone(f, d, type = 'sine', vol = 0.12, delay = 0) {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + delay;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.05);
  } catch (e) { /* nic */ }
}
function buzz(pat) { try { if (navigator.vibrate) navigator.vibrate(pat); } catch (e) { /* nic */ } }
const sfx = {
  tap: () => { tone(520, 0.06, 'triangle', 0.05); buzz(8); },
  ok: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.09)); buzz([30, 40, 30]); },
  bad: () => { tone(150, 0.25, 'sawtooth', 0.05); buzz(90); },
  item: () => { tone(880, 0.12, 'sine', 0.1); tone(1320, 0.25, 'sine', 0.08, 0.08); },
  win: () => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.6, 'triangle', 0.12, i * 0.13)); buzz([60, 60, 60, 60, 200]); },
};

// ---------------------------------------------------------------------
//  UI pomocníci: toast, modal
// ---------------------------------------------------------------------
let toastT = null;
function say(text, ms = 3800) {
  const t = $('#toast'); t.innerHTML = text; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

let modalOpen = false;
function modal(title, body) {
  $('#mTitle').textContent = title;
  const b = $('#mBody'); b.innerHTML = '';
  if (typeof body === 'string') b.innerHTML = body; else b.append(body);
  $('#modal').classList.remove('hidden');
  $('#modal .sheet').scrollTop = 0;
  if (!modalOpen) { modalOpen = true; history.pushState({ modal: 1 }, ''); }
}
function closeModal() { if (modalOpen) history.back(); }
function hideModal() {
  modalOpen = false; $('#modal').classList.add('hidden'); $('#mBody').innerHTML = '';
  renderRoom();
}
window.addEventListener('popstate', () => { if (modalOpen) hideModal(); });
$('#mClose').addEventListener('click', closeModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

// ---------------------------------------------------------------------
//  Místnost (SVG)
// ---------------------------------------------------------------------
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const DECOR_BOOKS = (() => {
  const R = rng(42), cols = ['#6b2a2a', '#2a4a6b', '#3a5a2a', '#6b5a2a', '#4a2a5a', '#5a3a1a', '#2a5a5a', '#7a6a4a'];
  const rows = [[152, 250], [360, 450], [460, 548]];
  const out = [];
  rows.forEach(([top, bot], ri) => {
    let x = 452;
    const end = ri === 0 ? 590 : 618;
    while (x < end) {
      const w = 9 + Math.floor(R() * 9), hgt = (bot - top) * (0.62 + R() * 0.3);
      if (R() < 0.12) { x += 10; continue; }
      if (x + w > end) break;
      out.push(`<rect x="${x}" y="${bot - hgt}" width="${w}" height="${hgt}" fill="${cols[Math.floor(R() * cols.length)]}" stroke="#1a0f08" stroke-width="1"/>`,
        `<rect x="${x}" y="${bot - hgt + 8}" width="${w}" height="3" fill="#d9b45a" opacity=".55"/>`);
      x += w + 1;
    }
  });
  return out.join('');
})();

function clockHands(cx, cy, t, lh, lm, wh, wm, col) {
  const ha = t / 2 * Math.PI / 180, ma = (t % 60) * 6 * Math.PI / 180;
  return `<line x1="${cx}" y1="${cy}" x2="${cx + lh * Math.sin(ha)}" y2="${cy - lh * Math.cos(ha)}" stroke="${col}" stroke-width="${wh}" stroke-linecap="round"/>
    <line x1="${cx}" y1="${cy}" x2="${cx + lm * Math.sin(ma)}" y2="${cy - lm * Math.cos(ma)}" stroke="${col}" stroke-width="${wm}" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${cy}" r="${wh}" fill="${col}"/>`;
}

function treeSVG(big) {
  const F = S.flags, lit = !!F.tree;
  const br = big ? 13 : 7;
  let s = '';
  s += `<rect x="955" y="520" width="20" height="25" fill="#4a2a17"/>
    <path d="M932 535 H998 L990 566 H940Z" fill="#8a3a2a"/><rect x="928" y="530" width="74" height="9" rx="3" fill="#a5483a"/>
    <polygon points="965,190 905,330 1025,330" fill="#1f6b3e" stroke="#124a2a" stroke-width="3"/>
    <polygon points="965,255 888,425 1042,425" fill="#1c6238" stroke="#124a2a" stroke-width="3"/>
    <polygon points="965,335 873,528 1057,528" fill="#195a33" stroke="#124a2a" stroke-width="3"/>
    <path d="M935 300 Q965 315 995 296" stroke="#e7b74e" stroke-width="3" fill="none"/>
    <path d="M915 385 Q965 405 1018 380" stroke="#e7b74e" stroke-width="3" fill="none"/>
    <path d="M900 465 Q965 490 1035 460" stroke="#e7b74e" stroke-width="3" fill="none"/>`;
  S.lights.forEach((on, i) => {
    const [x, y] = bulbPos(i), col = BULB_COLORS[i % BULB_COLORS.length];
    if (on) s += `<circle cx="${x}" cy="${y}" r="${br * 2}" fill="${col}" opacity=".28"/>`;
    s += `<circle class="bulb" data-i="${i}" cx="${x}" cy="${y}" r="${br}" fill="${on ? col : '#3a3a3a'}" stroke="${on ? '#fff8' : '#111'}" stroke-width="2"/>`;
  });
  const star = 'M965 160 l7 15 17 2 -12 12 3 17 -15 -8 -15 8 3 -17 -12 -12 17 -2z';
  if (lit) s += `<circle cx="965" cy="178" r="34" fill="#ffd84a" opacity=".3" class="twinkle"/>`;
  s += `<path d="${star}" fill="${lit ? '#ffe36b' : '#6e6240'}" stroke="${lit ? '#fff6c0' : '#3a3220'}" stroke-width="2"/>`;
  return s;
}

function roomSVG() {
  const F = S.flags;
  let s = `<defs>
    <linearGradient id="rWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d19"/><stop offset="1" stop-color="#4f372b"/></linearGradient>
    <pattern id="rPaper" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M30 10 L37 30 L30 50 L23 30Z" fill="#fff" opacity=".04"/><rect width="2" height="60" fill="#000" opacity=".12"/></pattern>
    <linearGradient id="rFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3a22"/><stop offset="1" stop-color="#2e1c10"/></linearGradient>
    <radialGradient id="rGlow" cx="150" cy="480" r="430" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".33"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <radialGradient id="rLamp" cx="850" cy="370" r="220" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd27a" stop-opacity=".25"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
    <linearGradient id="rNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1633"/><stop offset="1" stop-color="#3a5590"/></linearGradient>
    <linearGradient id="rWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5b3720"/><stop offset=".5" stop-color="#7f4f2d"/><stop offset="1" stop-color="#5b3720"/></linearGradient>
    <linearGradient id="rSteel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9aa3ad"/><stop offset="1" stop-color="#3d434a"/></linearGradient>
    <clipPath id="rWinClip"><rect x="680" y="120" width="140" height="170"/></clipPath>
    <clipPath id="rDoorClip"><rect x="1088" y="218" width="90" height="337"/></clipPath>
  </defs>`;

  // stěna, strop, podlaha
  s += `<rect width="${RW}" height="565" fill="url(#rWall)"/><rect width="${RW}" height="565" fill="url(#rPaper)"/>
    <rect width="${RW}" height="30" fill="#1e140f"/><rect y="30" width="${RW}" height="6" fill="#140d0a"/>
    <rect y="560" width="${RW}" height="140" fill="url(#rFloor)"/>`;
  for (let i = 0; i < 5; i++) {
    const y = 560 + i * 28;
    s += `<line x1="0" y1="${y + 28}" x2="${RW}" y2="${y + 28}" stroke="#24150b" stroke-width="2"/>`;
    for (let x = (i % 2) * 90 + 40; x < RW; x += 180) s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 28}" stroke="#24150b" stroke-width="2"/>`;
  }
  s += `<rect y="550" width="${RW}" height="12" fill="#2b1a10"/>
    <ellipse cx="160" cy="628" rx="150" ry="42" fill="#7a1f1f"/>
    <ellipse cx="160" cy="628" rx="124" ry="31" fill="none" stroke="#d9a74a" stroke-width="4" stroke-dasharray="10 6"/>`;

  // --- krb ---
  let stones = '';
  for (let r = 0, y = 368; y < 552; r++, y += 23)
    for (let x = 47 - (r % 2) * 20; x < 253; x += 42) {
      const x1 = Math.max(x, 47), x2 = Math.min(x + 40, 253);
      stones += `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="21" rx="4" fill="${['#7d7066', '#6c6058', '#857a70'][(r + x) % 3]}"/>`;
    }
  s += `<g class="hot" data-obj="krb">
    <rect x="45" y="362" width="210" height="193" fill="#4f453e"/>${stones}
    <path d="M88 555 V445 Q150 395 212 445 V555Z" fill="#140b07"/>
    <rect x="104" y="538" width="96" height="14" rx="7" fill="#4a2a17"/><rect x="116" y="528" width="72" height="12" rx="6" fill="#5a3320"/>
    <g class="flame">
      <path d="M108 540 Q112 495 134 468 Q138 503 150 512 Q155 466 176 446 Q182 498 196 540Z" fill="#ff7b1c"/>
      <path d="M124 540 Q130 512 145 494 Q150 518 160 522 Q166 498 178 484 Q183 518 184 540Z" fill="#ffc23d"/>
    </g>
    <rect x="28" y="344" width="244" height="20" rx="3" fill="#3d2414"/>
    <rect x="48" y="316" width="10" height="28" fill="#f3e6c4"/><path d="M53 304 q5 7 0 12 q-5 -5 0 -12z" fill="#ffc23d" class="twinkle"/>
    <rect x="242" y="322" width="10" height="22" fill="#f3e6c4"/><path d="M247 310 q5 7 0 12 q-5 -5 0 -12z" fill="#ffc23d" class="twinkle"/>
    <path d="M92 364 h24 v40 q0 12 12 14 l10 2 q6 12 -6 16 l-26 -4 q-14 -2 -14 -18z" fill="#b3202a"/><rect x="90" y="364" width="28" height="11" fill="#f4f0e8"/>
    <path d="M184 364 h24 v40 q0 12 12 14 l10 2 q6 12 -6 16 l-26 -4 q-14 -2 -14 -18z" fill="#2a7a44"/><rect x="182" y="364" width="28" height="11" fill="#f4f0e8"/>
  </g>`;

  // --- obraz / trezor ---
  s += `<g class="hot" data-obj="obraz">`;
  if (!F.painting) {
    s += `<rect x="62" y="92" width="176" height="176" fill="#b8892f" stroke="#6e5018" stroke-width="3"/>
      <rect x="72" y="102" width="156" height="156" fill="#7a5a1c"/>`;
    const pw = 150 / PN, aw = 300 / PN;
    for (let i = 0; i < PN * PN; i++) {
      const c = i % PN, r = Math.floor(i / PN);
      s += `<svg x="${75 + c * pw}" y="${105 + r * pw}" width="${pw}" height="${pw}" viewBox="${c * aw} ${r * aw} ${aw} ${aw}">
        <g transform="rotate(${(S.rot[i] % 4) * 90} ${c * aw + aw / 2} ${r * aw + aw / 2})"><use href="#paintArt" width="300" height="300"/></g></svg>`;
    }
  } else {
    s += `<rect x="72" y="102" width="156" height="156" fill="#1a1310"/>
      <rect x="82" y="112" width="136" height="136" rx="8" fill="url(#rSteel)" stroke="#2d3238" stroke-width="3"/>`;
    if (!F.safe) {
      s += `<circle cx="150" cy="172" r="26" fill="#2d3238"/><circle cx="150" cy="172" r="18" fill="#5c646d"/>
        <line x1="150" y1="172" x2="150" y2="156" stroke="#ddd" stroke-width="3"/>
        <rect x="190" y="160" width="12" height="26" rx="4" fill="#2d3238"/>
        <text x="150" y="232" text-anchor="middle" font-size="${SAFE_SYMS.length > 4 ? 12 : 14}">${SAFE_SYMS.join('')}</text>`;
    } else {
      s += `<rect x="92" y="122" width="116" height="116" fill="#0e0b0a"/><rect x="92" y="200" width="116" height="5" fill="#3d434a"/>
        <polygon points="218,112 248,98 248,262 218,248" fill="#6b737c" stroke="#2d3238" stroke-width="2"/>`;
    }
    s += `<polygon points="62,92 26,74 26,286 62,268" fill="#8a6522" stroke="#5a4010" stroke-width="3"/>
      <polygon points="58,100 32,86 32,274 58,260" fill="#3a2a14"/>`;
  }
  s += `</g>`;

  // --- hodiny ---
  s += `<g class="hot" data-obj="hodiny">
    <rect x="300" y="250" width="90" height="300" fill="url(#rWood)" stroke="#2b190d" stroke-width="3"/>
    <path d="M292 256 V178 Q345 122 398 178 V256Z" fill="#6b4024" stroke="#2b190d" stroke-width="3"/>
    <circle cx="345" cy="212" r="37" fill="#f3e6c4" stroke="#c99a3a" stroke-width="4"/>`;
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    s += `<line x1="${345 + 30 * Math.sin(a)}" y1="${212 - 30 * Math.cos(a)}" x2="${345 + 34 * Math.sin(a)}" y2="${212 - 34 * Math.cos(a)}" stroke="#3a2a1c" stroke-width="${k % 3 ? 1.5 : 3}"/>`;
  }
  s += clockHands(345, 212, S.clock, 18, 28, 3.5, 2.2, '#2a1a0c');
  s += `<rect x="321" y="272" width="48" height="175" rx="22" fill="#1c120c" stroke="#c99a3a" stroke-width="3"/>
    <g class="pend${F.clock ? ' swing' : ''}"><line x1="345" y1="285" x2="345" y2="408" stroke="#c99a3a" stroke-width="3"/><circle cx="345" cy="418" r="14" fill="#d8aa46"/></g>`;
  if (F.clock) s += `<rect x="320" y="465" width="50" height="68" fill="#120b07"/><polygon points="320,465 302,458 302,540 320,533" fill="#5b3720" stroke="#2b190d" stroke-width="2"/>`;
  else s += `<rect x="320" y="465" width="50" height="68" fill="#5b3720" stroke="#2b190d" stroke-width="2"/><circle cx="362" cy="499" r="3" fill="#c99a3a"/>`;
  s += `<rect x="293" y="545" width="104" height="14" fill="#3d2414"/></g>`;

  // --- knihovna ---
  s += `<g class="hot" data-obj="knihovna">
    <rect x="436" y="138" width="198" height="422" fill="#4a2c18" stroke="#24150b" stroke-width="4"/>
    <rect x="448" y="150" width="174" height="398" fill="#1d1109"/>${DECOR_BOOKS}
    <path d="M598 248 l8 -30 h10 l-8 30z M600 218 h16" fill="#c9a14a" stroke="#c9a14a"/>`;
  S.books.forEach((b, i) => {
    const x = 456 + i * 21, hgt = 66 + (b * 7) % 14;
    s += `<rect x="${x}" y="${350 - hgt}" width="19" height="${hgt}" fill="${BOOKS[b].c}" stroke="#120a05"/>
      <rect x="${x}" y="${350 - hgt + 8}" width="19" height="3" fill="#e7c86a"/><rect x="${x}" y="${350 - 14}" width="19" height="3" fill="#e7c86a"/>`;
  });
  s += F.books
    ? `<rect x="590" y="296" width="28" height="52" fill="#060302"/><polygon points="590,296 580,302 580,352 590,348" fill="#5a3320"/>`
    : `<rect x="590" y="296" width="28" height="52" fill="#2a180c"/>`;
  [250, 350, 450].forEach(y => { s += `<rect x="448" y="${y}" width="174" height="10" fill="#5a3620"/>`; });
  s += `<rect x="430" y="548" width="210" height="12" fill="#3d2414"/></g>`;

  // --- okno ---
  let flakes = '';
  const R = rng(7);
  for (let k = 0; k < 16; k++) flakes += `<circle class="flake" cx="${684 + R() * 132}" cy="${110 + R() * 10}" r="${1.5 + R() * 2}" fill="#fff" style="animation-duration:${4 + R() * 4}s;animation-delay:-${R() * 8}s"/>`;
  s += `<g class="hot" data-obj="okno">
    <rect x="668" y="108" width="164" height="194" fill="#3d2414"/>
    <rect x="680" y="120" width="140" height="170" fill="url(#rNight)"/>
    <g clip-path="url(#rWinClip)">
      <circle cx="790" cy="150" r="13" fill="#fdf3c4"/>
      <path d="M680 250 Q730 230 780 248 T820 240 V290 H680Z" fill="#dfe8f6"/>
      <g fill="#14281f"><polygon points="700,205 688,252 712,252"/><polygon points="800,215 790,250 810,250"/></g>
      ${flakes}
    </g>
    <rect x="747" y="120" width="6" height="170" fill="#3d2414"/><rect x="680" y="202" width="140" height="6" fill="#3d2414"/>
    <rect x="660" y="298" width="180" height="11" rx="2" fill="#4a2c18"/>
    <path d="M660 104 H700 Q690 200 708 300 H660Z" fill="#8e1e24"/><path d="M840 104 H800 Q810 200 792 300 H840Z" fill="#8e1e24"/>
    <rect x="652" y="98" width="196" height="9" rx="4" fill="#2b190d"/>
  </g>`;

  // --- stůl, zásuvka, krabička, lampa ---
  s += `<rect x="645" y="424" width="232" height="15" rx="2" fill="#6b4024" stroke="#2b190d" stroke-width="2"/>
    <rect x="652" y="439" width="14" height="116" fill="#5a3320"/><rect x="856" y="439" width="14" height="116" fill="#5a3320"/>
    <path d="M850 423 h-16 q8 -8 16 -8 q8 0 16 8z" fill="#3a2a1c"/><rect x="848" y="360" width="4" height="58" fill="#3a2a1c"/>
    <polygon points="826,362 874,362 864,328 836,328" fill="#c9a14a" stroke="#8a6a2a" stroke-width="2"/>
    <g class="hot" data-obj="zasuvka">
      <rect x="666" y="439" width="190" height="56" fill="#5b3720" stroke="#2b190d" stroke-width="2"/>`;
  if (F.drawer) s += `<rect x="676" y="452" width="170" height="60" fill="#7f4f2d" stroke="#2b190d" stroke-width="2"/><rect x="684" y="456" width="154" height="20" fill="#2a180c"/>`;
  else s += `<rect x="680" y="448" width="162" height="38" fill="#6b4024" stroke="#2b190d"/><circle cx="761" cy="463" r="4" fill="#c9a14a"/><rect x="759.5" y="465" width="3" height="9" fill="#c9a14a"/>`;
  s += `</g><g class="hot" data-obj="krabicka">
      <rect x="716" y="392" width="88" height="33" fill="#8a5a32" stroke="#3a2010" stroke-width="2"/>
      <rect x="716" y="404" width="88" height="3" fill="#c9a14a"/>`;
  if (F.box) s += `<polygon points="716,392 722,346 810,346 804,392" fill="#6b4024" stroke="#3a2010" stroke-width="2"/>
      <svg x="736" y="352" width="44" height="34" viewBox="0 0 300 300" preserveAspectRatio="none"><use href="#boxArt" width="300" height="300"/></svg>
      <rect x="720" y="388" width="80" height="6" fill="#ffe9a0" opacity=".6"/>`;
  else s += `<rect x="712" y="380" width="96" height="14" fill="#7a4a24" stroke="#3a2010" stroke-width="2"/>
      <line x1="744" y1="381" x2="744" y2="393" stroke="#3a2010"/><line x1="776" y1="381" x2="776" y2="393" stroke="#3a2010"/>`;
  s += `</g>`;

  // --- stromeček a dárky ---
  s += `<g class="hot" data-obj="stromek">${treeSVG(false)}</g>
    <g class="hot" data-obj="darky">
      <rect x="876" y="518" width="52" height="40" fill="#b3202a"/><rect x="897" y="518" width="10" height="40" fill="#e7b74e"/><rect x="876" y="533" width="52" height="8" fill="#e7b74e"/>
      <rect x="1004" y="528" width="54" height="30" fill="#2a5a9a"/><rect x="1026" y="528" width="10" height="30" fill="#dfe8f6"/>
      <rect x="1014" y="504" width="32" height="24" fill="#2a7a44"/><rect x="1026" y="504" width="8" height="24" fill="#e7b74e"/>
    </g>`;

  // --- rodinný koutek: fotky na zdi a křeslo s albem ---
  if (ALBUM_ON) s += familyCorner();

  // --- dveře (posunuté doprava, aby se vešel rodinný koutek) ---
  s += `<g class="hot" data-obj="dvere" transform="translate(${RW - 1200} 0)"><rect x="1078" y="208" width="110" height="352" fill="#2b190d"/>`;
  if (!F.door) {
    s += `<rect x="1088" y="218" width="90" height="337" fill="url(#rWood)"/>
      <rect x="1100" y="236" width="66" height="120" rx="4" fill="none" stroke="#3d2414" stroke-width="4"/>
      <rect x="1100" y="380" width="66" height="155" rx="4" fill="none" stroke="#3d2414" stroke-width="4"/>
      <circle cx="1133" cy="290" r="25" fill="none" stroke="#1f6b3e" stroke-width="12"/>
      <circle cx="1120" cy="275" r="3.5" fill="#d7263d"/><circle cx="1150" cy="298" r="3.5" fill="#d7263d"/><circle cx="1128" cy="312" r="3.5" fill="#d7263d"/>
      <path d="M1133 312 l-12 12 M1133 312 l12 12" stroke="#d7263d" stroke-width="5"/><circle cx="1133" cy="312" r="5" fill="#d7263d"/>
      <rect x="1094" y="380" width="16" height="44" rx="4" fill="#c9a14a"/><circle cx="1102" cy="392" r="4" fill="#3a2a1c"/>
      <path d="M1100 404 h4 v12 h-4z" fill="#3a2a1c"/>`;
  } else {
    s += `<rect x="1088" y="218" width="90" height="337" fill="url(#rNight)"/>
      <g clip-path="url(#rDoorClip)">
        <path d="M1088 470 Q1130 450 1178 465 V555 H1088Z" fill="#e8eef8"/>
        <polygon points="1150,380 1136,440 1164,440" fill="#14281f"/><polygon points="1110,400 1100,450 1120,450" fill="#14281f"/>
        <circle cx="1160" cy="260" r="10" fill="#fdf3c4"/>
      </g>
      <polygon points="1088,218 1060,206 1060,568 1088,555" fill="#6b4024" stroke="#2b190d" stroke-width="2"/>`;
  }
  s += `</g>`;

  // světlo z krbu a lampy (neblokuje klepání)
  s += `<rect width="${RW}" height="700" fill="url(#rGlow)" pointer-events="none"/>
    <rect width="${RW}" height="700" fill="url(#rLamp)" pointer-events="none"/>`;
  return s;
}

function familyCorner() {
  const frames = [[1092, 128, 74, 92], [1182, 150, 62, 76], [1112, 248, 96, 68]];
  let s = `<g class="hot" data-obj="album">`;
  frames.forEach(([x, y, w, h], i) => {
    const a = ALBUM[i % ALBUM.length];
    s += `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" fill="#b8892f" stroke="#5a4010" stroke-width="2"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#222"/>
      <image href="${esc(a.fotka)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
  });
  // křeslo
  s += `<rect x="1090" y="380" width="160" height="110" rx="28" fill="#1f5a44" stroke="#123a2c" stroke-width="3"/>
    <rect x="1080" y="440" width="34" height="100" rx="14" fill="#1a4d3a" stroke="#123a2c" stroke-width="3"/>
    <rect x="1226" y="440" width="34" height="100" rx="14" fill="#1a4d3a" stroke="#123a2c" stroke-width="3"/>
    <rect x="1108" y="470" width="124" height="52" rx="10" fill="#236a50" stroke="#123a2c" stroke-width="3"/>
    <rect x="1094" y="530" width="10" height="28" fill="#3a2214"/><rect x="1236" y="530" width="10" height="28" fill="#3a2214"/>
    <path d="M1180 400 l40 10 -6 70 -46 -8z" fill="#b3202a" opacity=".85"/>
    <path d="M1180 400 l40 10 M1176 430 l42 10 M1172 460 l42 9" stroke="#f4f0e8" stroke-width="3" opacity=".7"/>`;
  // album na sedáku
  s += S.flags.album
    ? `<path d="M1122 470 l34 -6 34 6 v-12 l-34 -6 -34 6z" fill="#e8dcc0" stroke="#5a3320" stroke-width="2"/>`
    : `<rect x="1124" y="452" width="62" height="20" rx="3" fill="#7a2e2e" stroke="#3a1010" stroke-width="2"/>
       <rect x="1128" y="456" width="54" height="3" fill="#e7c86a"/><rect x="1150" y="462" width="12" height="6" fill="#e7c86a"/>`;
  return s + `</g>`;
}

function renderRoom() { const r = $('#room'); r.setAttribute('viewBox', `0 0 ${RW} ${RH}`); r.innerHTML = roomSVG(); sizeRoom(); }
function sizeRoom() {
  const wrap = $('#roomWrap'), hgt = wrap.clientHeight;
  $('#room').style.width = Math.round(hgt * RW / RH) + 'px';
}
window.addEventListener('resize', sizeRoom);

// ---------------------------------------------------------------------
//  Inventář
// ---------------------------------------------------------------------
function renderInv() {
  const inv = $('#inv'); inv.innerHTML = '';
  if (!S.inv.length) { inv.append(el('div', 'empty', 'Inventář je zatím prázdný. Klepej na věci v místnosti.')); return; }
  S.inv.forEach(id => {
    const it = ITEMS[id];
    const b = el('button', 'slot' + (it.card ? ' card' : '') + (id === newItem ? ' new' : ''));
    b.type = 'button'; b.setAttribute('aria-label', it.name);
    b.innerHTML = it.card ? `<span class="sym">${it.card[0]}</span><span class="num">${esc(it.card[1])}</span>` : it.icon;
    b.addEventListener('click', () => { sfx.tap(); showItem(id); });
    inv.append(b);
  });
  newItem = null;
}
function showItem(id) {
  const it = ITEMS[id];
  if (it.open) return it.open();
  if (it.card) {
    return modal(it.name, `<div class="center"><div class="paper" style="display:inline-block;font-style:normal;padding:20px 34px">
      <div style="font-size:54px">${it.card[0]}</div><div style="font-size:60px;font-weight:bold">${esc(it.card[1])}</div></div>
      <p>Kartička z tvrdého papíru. Místo obyčejné číslice je na ní tenhle zápis. Na rubu je razítko s malým trezorem.</p></div>`);
  }
  modal(it.name, `<div class="center" style="font-size:64px">${it.icon}</div><p>${it.desc}</p>`);
}

// ---------------------------------------------------------------------
//  Objekty v místnosti
// ---------------------------------------------------------------------
const OBJ = {
  krabicka: openBox, zasuvka: openDrawer, hodiny: openClock, knihovna: openBooks,
  stromek: openTree, obraz: openPainting, dvere: openDoor, album: openAlbum,
  krb: () => say('V krbu útulně praská oheň. Na římse visí dvě punčochy, obě prázdné. Tady by dědeček nic neschoval, shořelo by to.'),
  okno: () => say('Venku hustě sněží a stmívá se. Okno je zamrzlé a nejde otevřít.'),
  darky: () => say('Na dárcích je cedulka: „Neotvírat před Štědrým večerem!“ Raději je nechám být.'),
};
$('#room').addEventListener('click', e => {
  const g = e.target.closest('[data-obj]');
  if (g && OBJ[g.dataset.obj]) { sfx.tap(); OBJ[g.dataset.obj](); }
});

// ---- 1) Krabička: posuvný hlavolam ----
function slideNeighbors(e) {
  const r = Math.floor(e / SN), c = e % SN, n = [];
  if (r > 0) n.push(e - SN); if (r < SN - 1) n.push(e + SN); if (c > 0) n.push(e - 1); if (c < SN - 1) n.push(e + 1);
  return n;
}
function isSolvedSlide(a) { return a.every((t, i) => t === i); }

function openBox() {
  if (S.flags.box) {
    return modal('Dřevěná krabička', `<p>Krabička je otevřená a prázdná. Na dně je vyrytý nápis:</p>
      <div class="paper"><p>„Kdo umí počkat, ten se dočká. A kdo umí hledat, ten najde.“</p></div>`);
  }
  const wrap = el('div');
  wrap.append(p('Na stole stojí krabička z ořechového dřeva. Víko tvoří <b>posuvný hlavolam</b> s patnácti dílky. Posouvej dílky do prázdného místa, dokud nesložíš obrázek.'));
  const board = el('div', 'slide');
  const tiles = [];
  const EMPTY = SN * SN - 1, TW = 300 / SN, PCT = 100 / SN + '%';
  for (let t = 0; t <= EMPTY; t++) {
    const r = Math.floor(t / SN), c = t % SN;
    const d = el('div', 'stile', `<svg viewBox="${c * TW} ${r * TW} ${TW} ${TW}"><use href="#boxArt" width="300" height="300"/></svg>` + (t < EMPTY ? `<span class="n">${t + 1}</span>` : ''));
    d.style.width = d.style.height = PCT;
    if (t < EMPTY) d.addEventListener('click', () => move(t));
    tiles.push(d); board.append(d);
  }
  const last = tiles.pop();
  last.style.opacity = 0; last.style.transition = 'opacity .6s'; last.style.pointerEvents = 'none';
  last.style.transform = `translate(${(SN - 1) * 100}%,${(SN - 1) * 100}%)`;
  board.append(last);
  const nums = el('label', 'toggle', `<input type="checkbox" ${S.nums ? 'checked' : ''}> Zobrazit čísla dílků`);
  nums.querySelector('input').addEventListener('change', e => { S.nums = e.target.checked; save(); place(); });
  const msg = el('div');
  wrap.append(board, el('div', 'center'), msg);
  wrap.children[2].append(nums);

  function place() {
    S.slide.forEach((t, pos) => {
      if (t === EMPTY) return;
      tiles[t].style.transform = `translate(${(pos % SN) * 100}%, ${Math.floor(pos / SN) * 100}%)`;
      tiles[t].querySelector('.n').style.display = S.nums ? '' : 'none';
    });
  }
  let done = false;
  function move(t) {
    if (done) return;
    const pos = S.slide.indexOf(t), e = S.slide.indexOf(EMPTY);
    if (!slideNeighbors(e).includes(pos)) return;
    S.slide[e] = t; S.slide[pos] = EMPTY; tone(300 + t * 25, 0.05, 'triangle', 0.05); save(); place();
    if (isSolvedSlide(S.slide)) {
      done = true; board.classList.add('done'); last.style.opacity = 1;
      tiles.forEach(x => x.querySelector('.n').style.display = 'none');
      sfx.ok();
      setTimeout(() => {
        S.flags.box = true; save();
        give('klicek'); give('k_hvezda');
        msg.innerHTML = '';
        msg.append(p('<b class="success">Cvak!</b> Víko se odklopilo. Uvnitř na sametu leží <b>malý mosazný klíček</b> a <b>kartička s hvězdou</b>. Místo čísla je na ní podivný zápis. Obojí si bereš.'));
      }, 900);
    }
  }
  place();
  modal('Dřevěná krabička', wrap);
}

// ---- 2) Zásuvka + zápisník ----
function openDrawer() {
  if (S.flags.drawer) return say('Zásuvka je vysunutá a prázdná. Zápisník už máš v inventáři.');
  if (!has('klicek')) { sfx.bad(); return say('Zásuvka psacího stolu je zamčená. Má malou mosaznou klíčovou dírku.'); }
  take('klicek'); S.flags.drawer = true; save(); sfx.ok();
  give('zapisnik');
  const w = el('div');
  w.append(p('Malý klíček pasuje! Zásuvka se se zaskřípáním vysunula. Uvnitř leží <b>dědečkův zápisník</b>. Najdeš ho dole v inventáři.'));
  w.append(btn('📔 Otevřít zápisník', 'btn primary', openNotebook));
  modal('Zásuvka', w);
}

function openNotebook() {
  modal('Dědečkův zápisník', `
    <div class="paper">
      <h3>Hodiny</h3>
      <p>Hodiny se zase zastavily. Rozejdou se, jen když jim vrátím ten správný čas. Kdo se v téhle světnici umí dívat, ten ho najde:</p>
      <p style="padding-left:12px"><b>Malá ručička</b> – kolik plamínků hoří nad krbem, tolikrát kolik punčoch pod nimi visí.<br>
      <b>Velká ručička</b> – ukáže na číslo podle toho, kolik dárků čeká pod stromkem.</p>
      <h3>Knihovna</h3>
      <p>Někdo mi zase přerovnal knihy podle barev. Hloupost! Knihy patří seřazené podle <b>roku vydání</b>, nejstarší vlevo – ta je první.
      Staří tiskaři psali letopočty po římsku. Kdo knihy srovná a zná jejich pořadí, ten umí číst i mezi řádky.</p>
      <h3>Stromeček</h3>
      <p>Ta světélka zapojoval nějaký dráteník. Každá žárovka je propojená se všemi, které jsou hned vedle ní – kdo cvakne jednou, přepne i sousedy. Hvězda se rozsvítí, až budou svítit všechny najednou.</p>
      <h3>Trezor</h3>
      <p>Číslice od trezoru jsem rozdal svým ${ALBUM_ON ? 'pěti' : 'čtyřem'} pokladům. Každý dostal jednu kartičku – a protože zloději neumí počítat, žádná číslice na nich není napsaná obyčejně. Pořadí symbolů je vyryté na dvířkách.</p>
      ${ALBUM_ON ? '<h3>Rodinné album</h3><p>Největší poklad je stejně rodina. Album v křesle otevře jen ten, kdo ji dobře zná. A kdo si nevzpomene, ať se na fotky pořádně podívá.</p>' : ''}
      <p style="text-align:right">— D.</p>
    </div>`);
}

// ---- 3) Hodiny ----
function openClock() {
  if (S.flags.clock) return modal('Hodiny', '<p>Hodiny spokojeně tikají a kyvadlo se houpe. Dvířka dole jsou otevřená a prázdná.</p>');
  const w = el('div');
  w.append(p('Staré kyvadlové hodiny stojí. Ručičky jdou otáčet. Možná hodiny čekají na nějaký konkrétní čas.'));
  const face = el('div');
  const ctrl = el('div', 'ctrl');
  const msg = el('div');
  w.append(face, ctrl, msg);
  let done = false;
  function draw() {
    let s = `<svg class="clockface" viewBox="0 0 240 240"><circle cx="120" cy="120" r="114" fill="#6b4024"/>
      <circle cx="120" cy="120" r="104" fill="#f3e6c4" stroke="#c99a3a" stroke-width="5"/>`;
    for (let k = 1; k <= 12; k++) {
      const a = k * Math.PI / 6;
      s += `<text x="${120 + 82 * Math.sin(a)}" y="${120 - 82 * Math.cos(a) + 7}" text-anchor="middle" font-size="20" font-family="Georgia" fill="#3a2a1c">${k}</text>`;
    }
    for (let k = 0; k < 60; k++) {
      const a = k * Math.PI / 30, r1 = k % 5 ? 98 : 94;
      s += `<line x1="${120 + r1 * Math.sin(a)}" y1="${120 - r1 * Math.cos(a)}" x2="${120 + 102 * Math.sin(a)}" y2="${120 - 102 * Math.cos(a)}" stroke="#3a2a1c" stroke-width="${k % 5 ? 1 : 2.5}"/>`;
    }
    s += clockHands(120, 120, S.clock, 52, 80, 7, 4, '#2a1a0c') + '</svg>';
    face.innerHTML = s;
  }
  function step(d) {
    if (done) return;
    S.clock = ((S.clock + d) % 720 + 720) % 720; save(); draw(); tone(900, 0.03, 'square', 0.03);
    if (S.clock === CLOCK_ANSWER) {
      done = true; sfx.ok();
      setTimeout(() => {
        S.flags.clock = true; save(); give('k_zvonek');
        msg.innerHTML = '';
        msg.append(p('<b class="success">Tik… tak… tik…</b> Hodiny se rozešly, kyvadlo se rozhoupalo a ozval se zvonek. Dole se otevřela dvířka, za kterými ležela <b>kartička se zvonkem</b>.'));
      }, 700);
    }
  }
  ctrl.append(el('div', null, 'Malá ručička'), btn('⟲', 'btn', () => step(-60)), btn('⟳', 'btn', () => step(60)),
    el('div', null, 'Velká ručička'), btn('⟲', 'btn', () => step(-5)), btn('⟳', 'btn', () => step(5)));
  draw();
  modal('Kyvadlové hodiny', w);
}

// ---- 4) Knihovna ----
function openBooks() {
  const w = el('div');
  const solved = !!S.flags.books;
  w.append(p(solved
    ? 'Knihy stojí v pořádku seřazené. Skrýš ve stěně knihovny je otevřená a prázdná.'
    : 'Na jedné polici stojí šest starých knih se zlatou ražbou. Klepni na dvě knihy a prohodí se.'));
  const shelf = el('div', 'shelf');
  const msg = el('div');
  w.append(shelf, msg);
  let sel = -1;
  function draw() {
    shelf.innerHTML = '';
    S.books.forEach((b, i) => {
      const B = BOOKS[b];
      const d = el('button', 'book' + (i === sel ? ' sel' : ''), `<span class="bt">${B.t}</span><span class="by">${roman(B.y)}</span>`);
      d.style.background = B.c; d.style.height = (88 + (b * 7) % 12) + '%';
      d.addEventListener('click', () => pick(i));
      shelf.append(d);
    });
  }
  function pick(i) {
    if (S.flags.books) return;
    if (sel < 0) { sel = i; tone(600, 0.05, 'triangle', 0.05); }
    else if (sel === i) sel = -1;
    else { [S.books[sel], S.books[i]] = [S.books[i], S.books[sel]]; sel = -1; tone(400, 0.08, 'triangle', 0.06); save(); }
    draw();
    if (S.books.every((b, k) => b === k)) {
      sfx.ok();
      setTimeout(() => {
        S.flags.books = true; save(); give('k_vlocka');
        msg.innerHTML = '';
        msg.append(p('<b class="success">Cvak!</b> Vedle knih odskočila malá dvířka skryté schránky. Uvnitř je <b>kartička s vločkou</b>.'));
      }, 700);
    }
  }
  draw();
  modal('Knihovna', w);
}

// ---- 5) Stromeček ----
function solveLights(state) {
  let best = null;
  const n = BULBS.length;
  for (let m = 0; m < (1 << n); m++) {
    const st = state.slice(); let cnt = 0;
    for (let i = 0; i < n; i++) if (m >> i & 1) { cnt++; pressLights(st, i); }
    if (st.every(x => x) && (!best || cnt < best.cnt)) best = { m, cnt };
  }
  return best;
}
function openTree() {
  const w = el('div');
  if (S.flags.tree) {
    w.append(p('Stromeček krásně svítí a hvězda na špičce září. 🎄'));
  } else {
    w.append(p('Většina světýlek na stromečku nesvítí. Klepnutím na žárovku přepneš <b>ji i všechny sousední</b>. Rozsviť všechny.'));
  }
  const box = el('div');
  const tools = el('div', 'row');
  const msg = el('div');
  w.append(box, tools, msg);
  let done = !!S.flags.tree;
  function draw(flash = -1) {
    box.innerHTML = `<svg class="treesvg" viewBox="862 145 206 425">${treeSVG(true)}</svg>`;
    if (flash >= 0) box.querySelector(`.bulb[data-i="${flash}"]`).classList.add('hintflash');
    box.querySelectorAll('.bulb').forEach(b => b.addEventListener('click', () => press(+b.dataset.i)));
  }
  function press(i) {
    if (done) return;
    pressLights(S.lights, i); S.treeTaps++; save(); tone(400 + i * 40, 0.06, 'sine', 0.06); draw();
    if (S.treeTaps === TREE_HINT_AFTER) drawTools();
    if (S.lights.every(x => x)) {
      done = true; S.flags.tree = true; save(); draw(); sfx.ok(); tools.innerHTML = '';
      setTimeout(() => {
        give('k_svicka');
        msg.innerHTML = '';
        msg.append(p('<b class="success">Hvězda se rozzářila!</b> Z větví pod ní vypadla <b>kartička se svíčkou</b>.'));
      }, 700);
    }
  }
  function drawTools() {
    tools.innerHTML = '';
    if (done) return;
    tools.append(btn('↺ Začít znovu', 'btn small', () => { S.lights = null; initPuzzles(); draw(); }));
    if (S.treeTaps >= TREE_HINT_AFTER) {
      tools.append(btn('💡 Napověz žárovku', 'btn small', () => {
        const sol = solveLights(S.lights);
        if (!sol) return;
        for (let i = 0; i < BULBS.length; i++) if (sol.m >> i & 1) { draw(i); return; }
      }));
    }
  }
  drawTools();
  draw();
  modal('Vánoční stromeček', w);
}

// ---- 6) Obraz ----
function openPainting() {
  if (S.flags.painting) return openSafe();
  const w = el('div');
  w.append(p('Obraz nad krbem je složený z šestnácti čtverců a některé jsou pootočené. Klepnutím dílek otočíš o čtvrt otáčky.'));
  const grid = el('div', 'paint');
  grid.style.gridTemplateColumns = `repeat(${PN}, 1fr)`;
  const msg = el('div');
  w.append(grid, msg);
  let done = false;
  const tiles = S.rot.map((_, i) => {
    const c = i % PN, r = Math.floor(i / PN), aw = 300 / PN;
    const d = el('div', 'ptile', `<svg viewBox="${c * aw} ${r * aw} ${aw} ${aw}"><use href="#paintArt" width="300" height="300"/></svg>`);
    d.style.transform = `rotate(${S.rot[i] * 90}deg)`;
    d.addEventListener('click', () => {
      if (done) return;
      S.rot[i]++; d.style.transform = `rotate(${S.rot[i] * 90}deg)`; tone(700, 0.04, 'triangle', 0.04); save();
      if (S.rot.every(x => x % 4 === 0)) {
        done = true; grid.classList.add('done'); sfx.ok();
        setTimeout(() => {
          S.flags.painting = true; save();
          msg.innerHTML = '';
          msg.append(p('<b class="success">Obraz cvakl a odklopil se na pantech!</b> Za ním je ve zdi zabudovaný <b>trezor</b>.'));
          msg.append(btn('Prohlédnout trezor', 'btn primary', openSafe));
        }, 800);
      }
    });
    grid.append(d);
    return d;
  });
  modal('Obraz nad krbem', w);
}

// ---- 7) Trezor ----
function openSafe() {
  if (S.flags.safe) return modal('Trezor', '<p>Trezor je otevřený a prázdný. Kryptex už máš v inventáři.</p>');
  const w = el('div');
  w.append(p(`Ocelová dvířka trezoru. Nahoře jsou vyryté symboly, pod nimi číselná kolečka.`));
  const safe = el('div', 'safe');
  const syms = el('div', 'syms', SAFE_SYMS.map(x => `<div>${x}</div>`).join(''));
  const wheels = el('div', 'wheels');
  syms.style.gridTemplateColumns = wheels.style.gridTemplateColumns = `repeat(${SAFE_CODE.length}, 1fr)`;
  safe.append(syms);
  const digits = [];
  for (let k = 0; k < SAFE_CODE.length; k++) {
    const wh = el('div', 'wheel');
    const d = el('div', 'd', S.safe[k]);
    const up = btn('▲', '', () => { S.safe[k] = (S.safe[k] + 1) % 10; d.textContent = S.safe[k]; tone(1000, 0.02, 'square', 0.03); save(); });
    const dn = btn('▼', '', () => { S.safe[k] = (S.safe[k] + 9) % 10; d.textContent = S.safe[k]; tone(1000, 0.02, 'square', 0.03); save(); });
    wh.append(up, d, dn); wheels.append(wh); digits.push(d);
  }
  safe.append(wheels);
  const msg = el('div');
  const open = btn('Otočit klikou', 'btn primary', () => {
    if (SAFE_CODE.every((c, k) => S.safe[k] === c)) {
      sfx.ok(); S.flags.safe = true; save(); give('kryptex');
      w.innerHTML = '';
      w.append(p('<b class="success">Klika povolila a dvířka se otevřela!</b> Uvnitř leží <b>kryptex</b>, mosazný váleček se šesti písmenkovými kroužky. Je k němu přivázaný lísteček:'));
      w.append(el('div', 'paper', `<p>„Heslo zná ten, kdo umí číst knihy:“</p><p style="font-style:normal;font-weight:bold;text-align:center">${CIPHER}</p>`));
      w.append(btn('📜 Prohlédnout kryptex', 'btn primary', openCryptex));
    } else {
      sfx.bad(); safe.classList.remove('shake'); void safe.offsetWidth; safe.classList.add('shake');
      msg.innerHTML = '<p>Klika se ani nehne. Kód nesedí.</p>';
    }
  });
  w.append(safe, el('div', 'center'), msg);
  w.children[2].append(open);
  modal('Trezor', w);
}

// ---- 8) Kryptex ----
function openCryptex() {
  if (S.flags.kryptex) return modal('Kryptex', '<p>Kryptex je otevřený a prázdný.</p>');
  const w = el('div');
  w.append(p('Mosazný váleček se šesti otočnými kroužky s písmeny. Otevře se, až kroužky vytvoří správné slovo.'));
  w.append(el('div', 'paper', `<p>„Heslo zná ten, kdo umí číst knihy:“</p><p style="font-style:normal;font-weight:bold;text-align:center">${CIPHER}</p>`));
  const cr = el('div', 'crypt');
  const msg = el('div');
  let done = false;
  for (let k = 0; k < 6; k++) {
    const wh = el('div', 'wheel');
    const lt = el('div', 'lt');
    const show = () => {
      const v = S.crypt[k];
      lt.innerHTML = `<small>${ABC[(v + 25) % 26]}</small>${ABC[v]}<small>${ABC[(v + 1) % 26]}</small>`;
    };
    const turn = d => {
      if (done) return;
      S.crypt[k] = (S.crypt[k] + d + 26) % 26; show(); save(); tone(1200, 0.02, 'square', 0.02);
      check();
    };
    wh.append(btn('▲', '', () => turn(-1)), lt, btn('▼', '', () => turn(1)));
    show(); cr.append(wh);
  }
  function check() {
    if (S.crypt.map(v => ABC[v]).join('') !== CRYPT_WORD) return;
    done = true; sfx.ok();
    setTimeout(() => {
      S.flags.kryptex = true; save(); take('kryptex'); give('klic');
      msg.innerHTML = '';
      msg.append(p('<b class="success">SVĚTLO!</b> Kroužky zapadly na místo a kryptex se rozevřel. Uvnitř je schovaný <b>velký železný klíč</b>!'));
    }, 700);
  }
  w.append(cr, msg);
  modal('Kryptex', w);
}

// ---- 9) Dveře ----
function openDoor() {
  if (S.flags.door) return showEnding();
  if (!has('klic')) { sfx.bad(); return say('Dveře jsou zamčené na starý zámek s velkou klíčovou dírkou. Kliku ani nepohneš.'); }
  take('klic'); S.flags.door = true; S.finished = true; save();
  renderRoom(); sfx.win();
  say('Klíč zaskřípal… a zámek povolil!', 2000);
  setTimeout(showEnding, 1600);
}


// ---- 10) Rodinné album ----
function openAlbum() {
  const A = S.album;
  const w = el('div');
  const done = () => ALBUM.every((_, i) => A.ok[i]);
  function page() {
    w.innerHTML = '';
    const i = Math.min(A.page || 0, ALBUM.length - 1), a = ALBUM[i];
    if (i === 0 && !done()) w.append(p('Tlusté album v kožených deskách. Na první stránce je ozdobným písmem napsáno: <i>„Kdo zná naši rodinu, najde poklad.“</i>'));
    const card = el('div', 'polaroid');
    card.innerHTML = `<img src="${esc(a.fotka)}" alt=""><div class="cap">${esc(a.popisek || '')}</div>`;
    w.append(card);
    w.append(el('div', 'center album-n', `Stránka ${i + 1} / ${ALBUM.length} · vyřešeno ${A.ok.filter(Boolean).length} / ${ALBUM.length}`));
    w.append(p('<b>' + esc(a.otazka) + '</b>'));
    const msg = el('div');
    if (A.ok[i]) {
      w.append(el('p', 'success', '✓ ' + esc(a.odpovedi[0])));
    } else {
      const form = el('form', 'answer');
      const inp = el('input'); inp.type = 'text'; inp.placeholder = 'Tvoje odpověď…'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off');
      form.append(inp, btn('Zkontrolovat', 'btn primary', () => {}));
      form.querySelector('button').type = 'submit';
      form.addEventListener('submit', e => {
        e.preventDefault();
        const v = norm(inp.value);
        if (!v) return;
        if (a.odpovedi.some(o => norm(o) === v)) {
          A.ok[i] = true; save(); sfx.ok();
          if (done()) return finish();
          for (let k = 1; k <= ALBUM.length; k++) { const j = (i + k) % ALBUM.length; if (!A.ok[j]) { A.page = j; break; } }
          save(); page();
          say('✓ Správně! Album jsem otočil na další fotku.', 2500);
        } else {
          A.tries[i] = (A.tries[i] || 0) + 1; save(); sfx.bad();
          page();
          const f2 = w.querySelector('.answer'); if (f2) f2.classList.add('shake');
          const m = w.querySelector('.album-msg');
          if (m) m.innerHTML = '<p>Hmm, to asi nebude ono. Zkus to znovu.</p>';
        }
      });
      w.append(form, msg);
      msg.className = 'album-msg';
      const tools = el('div', 'row');
      if (a.napoveda && !A.hint[i]) tools.append(btn('💡 Nápověda', 'btn small', () => { A.hint[i] = true; save(); page(); }));
      if ((A.tries[i] || 0) >= ALBUM_REVEAL_AFTER && (A.hint[i] || !a.napoveda))
        tools.append(btn('🙈 Prozradit odpověď', 'btn small', () => {
          inp.value = a.odpovedi[0]; inp.focus();
        }));
      if (A.hint[i]) w.append(el('div', 'paper', `<p>${esc(a.napoveda)}</p>`));
      w.append(tools);
    }
    const nav = el('div', 'row');
    const prevB = btn('◀ Předchozí', 'btn small', () => { A.page = i - 1; save(); page(); });
    const nextB = btn('Další ▶', 'btn small', () => { A.page = i + 1; save(); page(); });
    prevB.disabled = i === 0; nextB.disabled = i === ALBUM.length - 1;
    nav.append(prevB, nextB);
    w.append(nav);
  }
  function finish() {
    S.flags.album = true; save(); give('k_darek');
    w.innerHTML = '';
    w.append(p('<b class="success">Všechny odpovědi sedí!</b> Když jsi otočil poslední stránku, z desek alba vyklouzla <b>kartička s dárkem</b>.'));
    w.append(btn('Prohlížet album dál', 'btn', () => { A.page = 0; page(); }));
  }
  page();
  modal('Rodinné album', w);
}

// ---------------------------------------------------------------------
//  Nápověda
// ---------------------------------------------------------------------
function nextHint() {
  const F = S.flags;
  if (!F.box) return ['Na psacím stole stojí dřevěná krabička. Prohlédni si ji zblízka.',
    'Zapni „Zobrazit čísla dílků“. Postup pro patnáctku: nejdřív slož celý horní řádek (1–4), pak druhý (5–8). Zbylé dva řádky skládej po sloupcích zleva: nejdřív 9 a 13 nad sebou, pak 10 a 14, nakonec dotoč 11, 12, 15. Poslední dílek řádku se vkládá „oklikou“: odsuň ho o řádek níž a vrať ho tam i s předposledním.'];
  if (!F.drawer) return ['Malý klíček z krabičky někam pasuje. Kde v místnosti je malý zámek?',
    'Klepni na zásuvku psacího stolu. Klíček do ní pasuje.'];
  if (!F.clock) return ['V dědečkově zápisníku (je dole v inventáři) je poznámka o hodinách. Rozhlédni se po místnosti a počítej.',
    'Nad krbem hoří 2 svíčky a visí pod nimi 2 punčochy → malá ručička na 2 × 2 = 4. Pod stromkem jsou 3 dárky → velká ručička na 3. Hodiny nastav na 4:15.'];
  if (!F.books) return ['Zápisník radí, jak mají být seřazené knihy v knihovně. Letopočty jsou římské číslice: M = 1000, CM = 900, D = 500, C = 100, L = 50, X = 10, V = 5, I = 1.',
    'Pořadí zleva: Kronika zimních nocí (1823), O hvězdách a pastýřích (1847), Lesy pod sněhem (1869), Elegie o svíčce (1888), Dějiny vánočního kapra (1902), Almanach hlavolamů (1925).'];
  if (!F.tree) return ['Stromeček by si zasloužil rozsvítit. Každá žárovka přepíná i své sousedy. Zkus si všimnout, že na pořadí klepnutí nezáleží a dvě klepnutí na stejnou žárovku se navzájem zruší.',
    `Každou žárovku v řešení stačí zmáčknout nejvýš jednou, takže si zapisuj, na které už jsi klepnul. Rohové a krajní žárovky mají méně sousedů a je dobré začít jimi. Po ${TREE_HINT_AFTER} klepnutích se v hlavolamu objeví tlačítko „💡 Napověz žárovku“.`];
  if (ALBUM_ON && !F.album) return ['V křesle u dveří leží rodinné album. Na každé stránce je fotka a otázka o vaší rodině.',
    'Když si nevzpomeneš, podívej se na fotku pozorně a zkus „Nápovědu“ přímo v albu. Po několika pokusech ti album odpověď prozradí.'];
  if (!F.painting) return ['Obraz nad krbem vypadá nějak rozházeně…',
    CFG.fotkaObraz ? 'Klepnutím na dílek obrazu ho otočíš o čtvrt otáčky. Natoč dílky tak, aby fotka dávala smysl: nebe nahoře, lidé hlavou vzhůru.' : 'Klepnutím na dílek obrazu ho otočíš o čtvrt otáčky. Řiď se horizontem, měsícem vpravo nahoře a chaloupkou dole.'];
  if (!F.safe) {
    const missing = CARD_IDS.filter(k => !has(k)).length;
    if (missing) return [`Na trezor potřebuješ všechny kartičky (${CARD_IDS.length}). Ještě ti ${missing === 1 ? 'chybí jedna' : `jich chybí ${missing}`}.`,
      `Kartičky jsou v krabičce, v hodinách, ve stromečku, v knihovně${ALBUM_ON ? ' a v rodinném albu v křesle' : ''}.`];
    return ['Na dvířkách trezoru jsou stejné symboly jako na tvých kartičkách. Číslice na kartičkách jsou ale zašifrované – jsou to malé početní příklady.',
      '√9 = 3, 2³ = 8, 3! = 3·2·1 = 6, I = 1 (římsky), |||| = 4 (čárky). Podle pořadí symbolů na trezoru: ' +
      SAFE_SYMS.map((x, k) => `${x} ${SAFE_CODE[k]}`).join(', ') + `. Kód je ${SAFE_CODE.join('')}.`];
  }
  if (!F.kryptex) return ['Kryptex otevřeš klepnutím na něj v inventáři. Trojice na lístečku jsou knižní šifra: KNIHA – SLOVO – PÍSMENO. Knihy jsou číslované podle pořadí v seřazené knihovně (I = nejstarší).',
    'Např. III-3-1: třetí kniha (Lesy pod sněhem), třetí slovo (sněhem), první písmeno → S. Celé heslo je SVETLO.'];
  if (!F.door) return ['Máš velký železný klíč. Kam asi patří?', 'Klepni na dveře vpravo a odemkni je!'];
  return ['Už jsi venku! 🎄', 'Veselé Vánoce!'];
}
$('#btnHint').addEventListener('click', () => {
  sfx.tap();
  const [a, b] = nextHint();
  const w = el('div');
  w.append(p('💡 ' + a));
  const more = el('div');
  w.append(more);
  more.append(btn('Pořád nevím, napověz víc', 'btn small', () => { more.innerHTML = ''; more.append(el('div', 'paper', `<p>${b}</p>`)); }));
  modal('Nápověda', w);
});

// ---------------------------------------------------------------------
//  Menu
// ---------------------------------------------------------------------
$('#btnMenu').addEventListener('click', () => {
  sfx.tap();
  const w = el('div', 'menu-list');
  const snd = btn(S.sound ? '🔊 Zvuk: zapnutý' : '🔇 Zvuk: vypnutý', 'btn', () => {
    S.sound = !S.sound; save(); snd.textContent = S.sound ? '🔊 Zvuk: zapnutý' : '🔇 Zvuk: vypnutý';
  });
  w.append(snd);
  w.append(btn('📖 Znovu přečíst příběh', 'btn', () => { closeModal(); setTimeout(showIntro, 50); }));
  if (installEvt) w.append(btn('📲 Nainstalovat na plochu', 'btn', doInstall));
  w.append(btn('🗑️ Začít úplně od začátku', 'btn', () => {
    if (confirm('Opravdu smazat celý postup a začít znovu?')) {
      const snd2 = S.sound; S = fresh(); S.sound = snd2; initPuzzles(); save();
      closeModal(); setTimeout(() => { renderRoom(); renderInv(); showIntro(); }, 50);
    }
  }));
  w.append(p(`<small style="color:var(--muted)">Čas v chatě: ${fmtTime(S.playMs)}. Postup se ukládá automaticky.</small>`));
  modal('Menu', w);
});

// ---------------------------------------------------------------------
//  Úvod a konec
// ---------------------------------------------------------------------
function snowHTML(n = 40) {
  let s = '<div class="snow">';
  for (let i = 0; i < n; i++) {
    const sz = 3 + Math.random() * 5;
    s += `<i style="left:${Math.random() * 100}%;width:${sz}px;height:${sz}px;animation-duration:${6 + Math.random() * 8}s;animation-delay:-${Math.random() * 14}s;opacity:${0.4 + Math.random() * 0.5}"></i>`;
  }
  return s + '</div>';
}
function showIntro() {
  const scr = $('#intro');
  scr.innerHTML = snowHTML() + `<div class="inner">
    <div class="big">🏔️</div>
    <h1>Zimní chata</h1>
    <p class="sub">Vánoční únikovka pro ${CFG.proKoho}</p>
    <div class="story">
      <p>Je Štědrý den. Přijel jsi do staré dědečkovy chaty v horách pro poslední zapomenutý dárek…
      a dveře se za tebou zabouchly. Zámek cvakl.</p>
      <p>Dědeček byl velký milovník hlavolamů a klíč od dveří schoval tak, aby ho našel jen ten, kdo si s nimi poradí.</p>
      <p>Najdi cestu ven, než ti vystydne štědrovečerní večeře!</p>
    </div>
    <div class="row" id="introBtns"></div>
  </div>`;
  const row = scr.querySelector('#introBtns');
  row.append(btn(S.started ? 'Pokračovat ▶' : 'Vstoupit do chaty ▶', 'btn primary', startGame));
  if (installEvt) row.append(btn('📲 Nainstalovat', 'btn', doInstall));
  scr.classList.remove('hidden');
}
function startGame() {
  $('#intro').classList.add('hidden');
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) { /* nic */ }
  if (!S.started) { S.started = true; save(); }
  if (!S.seenIntroTip) {
    S.seenIntroTip = true; save();
    setTimeout(() => say('👉 Posouvej místnost prstem do stran a klepej na věci. Když si nebudeš vědět rady, pomůže 💡 nahoře.', 6500), 400);
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* nic */ }
}
function fmtTime(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
function showEnding() {
  const scr = $('#ending');
  scr.innerHTML = snowHTML(60) + `<div class="inner">
    <div class="big">🎄</div>
    <h1>Jsi venku!</h1>
    <p class="sub">Dveře se otevřely a ty vycházíš do zasněženého večera. Dědeček by na tebe byl pyšný.</p>
    ${CFG.fotkaKonec ? `<img class="endphoto" src="${esc(CFG.fotkaKonec)}" alt="">` : ''}
    <div class="letter"><p>${CFG.osloveni}</p>${CFG.zprava}<p class="sign">${CFG.podpis}</p></div>
    <p class="time">Čas v chatě: ${fmtTime(S.playMs)}</p>
    <div class="row" id="endBtns"></div>
  </div>`;
  scr.querySelector('#endBtns').append(btn('Zpět do chaty', 'btn', () => scr.classList.add('hidden')));
  scr.classList.remove('hidden');
}

// ---------------------------------------------------------------------
//  Instalace (PWA) a offline režim
// ---------------------------------------------------------------------
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); installEvt = e;
  if (!$('#intro').classList.contains('hidden')) showIntro();
});
async function doInstall() {
  if (!installEvt) return;
  installEvt.prompt();
  try { await installEvt.userChoice; } catch (e) { /* nic */ }
  installEvt = null;
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// měření času hraní
setInterval(() => {
  if (S.started && !S.finished && document.visibilityState === 'visible' && $('#intro').classList.contains('hidden')) {
    S.playMs += 1000;
    if (S.playMs % 10000 === 0) save();
  }
}, 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

// ---------------------------------------------------------------------
//  Start
// ---------------------------------------------------------------------
function usePhoto(symId, src) {
  if (!src) return;
  const sym = document.getElementById(symId);
  if (sym) sym.innerHTML = `<image href="${esc(src)}" width="300" height="300" preserveAspectRatio="xMidYMid slice"/>`;
}
usePhoto('boxArt', CFG.fotkaKrabicka);
usePhoto('paintArt', CFG.fotkaObraz);

initPuzzles();
renderRoom();
renderInv();
showIntro();
})();
