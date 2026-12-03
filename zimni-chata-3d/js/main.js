// Zimní chata 3D – prototyp enginu (pohled po stěnách, přiblížení, inventář, prohlížení předmětů).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld, ROOMS, makeVase, makeUVLamp, makeLupa, makePuzzleBox, makeNote, makeKey } from './build.js';

const $ = s => document.querySelector(s);
const SAVE = 'zimni-chata-3d-v1';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ stav
function fresh() { return { room: 'obyvak', yaw: 0, pitch: -0.08, view: 'center', inv: [], flags: {}, pbox: 0, lock: [0, 0, 0, 0], uvOn: false, tut: 0 }; }
// Automatické ukládání: po každé akci se stav zapíše do telefonu (hlavní + záložní kopie).
function loadSave() {
  for (const key of [SAVE, SAVE + '.bak']) {
    try { const o = JSON.parse(localStorage.getItem(key)); if (o && typeof o === 'object') return Object.assign(fresh(), o); } catch (e) { /* zkus zálohu */ }
  }
  return fresh();
}
let S = loadSave();
const hadSave = !!localStorage.getItem(SAVE);
function save() {
  try { const j = JSON.stringify(S); localStorage.setItem(SAVE, j); localStorage.setItem(SAVE + '.bak', j); } catch (e) { /* nic */ }
}
// uložit i při zavření / přepnutí aplikace
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

// ------------------------------------------------------------------ render
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
// měkké stíny – přepočítají se jen když se něco pohne (šetří baterii)
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
// odrazy okolí na lesklých površích (kov, lak, sklo)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.background = new THREE.Color('#0b0604');
const hemi = new THREE.HemisphereLight('#ffe2b8', '#3a2010', 0.35); scene.add(hemi);
const camera = new THREE.PerspectiveCamera(55, 1, 0.03, 40);
const W = buildWorld(scene);
const baseInt = W.lights.map(l => l.intensity);
function shadowize(root) {
  root.traverse(o => {
    if (!o.isMesh) return; const m = o.material;
    if (m && m.isMeshStandardMaterial) { o.castShadow = o.receiveShadow = true; if (m.envMapIntensity === 1) m.envMapIntensity = m.metalness > 0.3 ? 0.9 : 0.25; }
  });
  renderer.shadowMap.needsUpdate = true;
}
shadowize(scene);
W.shadowLights.forEach(l => { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.004; l.shadow.normalBias = 0.02; l.shadow.radius = 4; l.shadow.camera.near = 0.1; });
scene.children.forEach(g => { g.userData.onModel = () => { renderer.shadowMap.needsUpdate = true; }; });
const uvSpot = new THREE.SpotLight('#8a4dff', 0, 7, 0.45, 0.6, 1.2);
camera.add(uvSpot); camera.add(uvSpot.target); uvSpot.target.position.set(0, 0, -1); scene.add(camera);

function resize() {
  const w = window.innerWidth, h = window.innerHeight, a = w / h;
  renderer.setSize(w, h, false);
  camera.aspect = a;
  // aby byla vidět celá stěna: vodorovně aspoň ~68°
  const minV = 52, needV = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(34)) / a) * 180 / Math.PI;
  camera.fov = Math.min(100, Math.max(minV, needV));
  camera.updateProjectionMatrix();
  inspector.resize();
}

// ------------------------------------------------------------------ pohledy
// Hráč stojí uprostřed místnosti a jen se rozhlíží (přejetím prstu). Klepnutím na věc se k ní přiblíží.
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
const EYE = 1.5, PITCH_MIN = -0.55, PITCH_MAX = 0.35;
function centerCam(room, yaw, pitch) {
  const pos = ROOMS[room].center.clone().setY(EYE), cp = Math.cos(pitch);
  return { pos, look: pos.clone().add(V3(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp)) };
}
const CLOSE = {
  rimsa:      { wall: 'N', pos: [0.25, 1.5, -1.0], look: [0.25, 1.28, -2.1] },
  krb:        { wall: 'N', pos: [-0.3, 1.12, -0.6], look: [-0.3, 0.84, -2.1] },
  stul:       { wall: 'E', pos: [1.0, 1.25, 0], look: [2.2, 0.66, 0] },
  zasuvka:    { wall: 'E', parent: 'stul', pos: [1.12, 1.22, 0], look: [1.68, 0.58, 0] },
  okno:       { wall: 'E', pos: [1.0, 1.55, 0], look: [2.5, 1.5, 0] },
  stromek:    { wall: 'N', pos: [0.6, 1.4, -0.7], look: [1.85, 1.1, -1.85] },
  dvere:      { wall: 'S', pos: [0, 1.45, 0.9], look: [0, 1.35, 2.5] },
  fotka:      { wall: 'S', pos: [1.38, 1.02, 1.6], look: [1.5, 0.8, 2.15] },
  police:     { wall: 'W', pos: [-1.35, 1.25, -1.25], look: [-2.35, 1.0, -1.25] },
  hodiny:     { wall: 'W', pos: [-1.3, 1.55, 0.25], look: [-2.3, 1.45, 0.25] },
  dvereDilna: { wall: 'W', pos: [-1.1, 1.35, 1.35], look: [-2.5, 1.1, 1.3] },
  zamek:      { wall: 'W', parent: 'dvereDilna', pos: [-2.05, 1.07, 0.98], look: [-2.42, 1.02, 0.98] },
};
const isCenter = () => S.view === 'center';

// ------------------------------------------------------------------ animace
const tweens = [];
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function tween(dur, fn, done) { tweens.push({ t: 0, dur, fn, done }); }
let busy = false;
function moveCam(pos, look, dur = 0.7, done) {
  const p0 = camPos.clone(), l0 = camLook.clone();
  busy = true;
  tween(dur, e => { camPos.lerpVectors(p0, pos, e); camLook.lerpVectors(l0, look, e); }, () => { busy = false; done && done(); });
}
function goCenter(dur = 0.7) {
  S.view = 'center'; save(); hud();
  const c = centerCam(S.room, S.yaw, S.pitch); moveCam(c.pos, c.look, dur, () => tut('center'));
}
function lookAt(yaw, pitch = S.pitch) {            // okamžité natočení (rozhlížení)
  S.yaw = yaw; S.pitch = THREE.MathUtils.clamp(pitch, PITCH_MIN, PITCH_MAX);
  const c = centerCam(S.room, S.yaw, S.pitch); camPos.copy(c.pos); camLook.copy(c.look);
}
function goClose(id) {
  // aby se po návratu koukal stejným směrem jako na detail
  const c = CLOSE[id], d = V3(...c.look).sub(ROOMS[S.room].center.clone().setY(EYE));
  S.yaw = Math.atan2(d.x, -d.z); S.pitch = THREE.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), PITCH_MIN, PITCH_MAX);
  S.view = id; save(); hud();
  moveCam(V3(...c.pos), V3(...c.look), 0.7, () => tut('close:' + id));
}
function back() {
  if (busy || isCenter()) return;
  const c = CLOSE[S.view];
  if (c && c.parent) return goClose(c.parent);
  goCenter();
}
function goRoom(room) {
  const door = V3(-2.55, 1.45, 1.4);
  const toDilna = room === 'dilna';
  busy = true;
  moveCam(door.clone().setX(toDilna ? -2.2 : -2.9), V3(toDilna ? -6 : 1, 1.4, 1.4), 0.6, () => {
    S.room = room; S.yaw = toDilna ? Math.PI * 1.5 : Math.PI * 0.5; S.pitch = -0.08; S.view = 'center'; save();
    const c = centerCam(room, S.yaw, S.pitch); moveCam(c.pos, c.look, 0.9, () => { hud(); say(toDilna ? 'Dílna. Voní to tu pilinami a strojovým olejem.' : 'Zpátky v obýváku.'); });
  });
  hud();
}

// ------------------------------------------------------------------ HUD
let toastT;
function say(html, ms = 3800) { const t = $('#toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function hud() {
  $('#back').classList.toggle('hidden', isCenter());
  $('#roomName').textContent = ROOMS[S.room].name;
  renderInv();
  $('#mode').classList.toggle('hidden', !S.uvOn && mode !== 'lupa');
  $('#mode').classList.toggle('hidden', !S.uvOn && !mode);
  $('#mode').innerHTML = mode === 'lupa' ? '🔍 Lupa: klepni na místo, které chceš prozkoumat'
    : mode === 'klic' ? '🗝️ Klíček v ruce: klepni, kde ho chceš použít <small>(sem = schovat)</small>'
    : '🟣 UV světlo svítí – klepni sem pro vypnutí';
  document.body.classList.toggle('uv', !!S.uvOn);
}
// klávesnice (pro zkoušení na počítači)
addEventListener('keydown', e => {
  if (!isCenter() || busy) return;
  if (e.key === 'ArrowLeft') lookAt(S.yaw - 0.25); if (e.key === 'ArrowRight') lookAt(S.yaw + 0.25);
  if (e.key === 'ArrowUp') lookAt(S.yaw, S.pitch + 0.1); if (e.key === 'ArrowDown') lookAt(S.yaw, S.pitch - 0.1);
  if (e.key === 'Escape') back();
});
$('#back').onclick = back;
$('#mode').onclick = () => { if (S.uvOn) setUV(false); mode = null; hud(); };

// ------------------------------------------------------------------ inventář
const ITEMS = {
  vaza: { name: 'Modrá váza', icon: '🏺', desc: 'Těžká keramická váza s větvičkou. Něco v ní lehce chrastí… nebo ne?', make: makeVase },
  uv: { name: 'UV baterka', icon: '🔦', desc: 'Baterka s fialovým sklíčkem. V jejím světle svítí neviditelný inkoust.', make: makeUVLamp, use: () => setUV(!S.uvOn) },
  lupa: { name: 'Lupa', icon: '🔍', desc: 'Mosazná lupa. Přečteš s ní i ten nejdrobnější text.', make: makeLupa, use: () => { mode = 'lupa'; closePop(); hud(); } },
  hlavolam: { name: 'Vykládaná krabička', icon: '📦', desc: 'Krabička z intarzovaného dřeva bez zámku a bez víka na první pohled. Musí se nějak otevírat…', make: () => buildPuzzleInspect() },
  klicek: { name: 'Malý klíček', icon: '🗝️', desc: 'Mosazný klíček s dřevěnou visačkou. Otoč ho – na druhé straně visačky je něco vyryto.', make: makeKey, use: () => { mode = 'klic'; closePop(); hud(); tut('use:klicek'); } },
  listek: { name: 'Lísteček', icon: '📝', desc: 'Lísteček z tajné krabičky.', make: makeNote },
};
let selected = null, mode = null;
function renderInv() {
  const inv = $('#inv'); inv.innerHTML = '';
  S.inv.forEach(id => {
    const b = document.createElement('button'); b.className = 'slot' + (selected === id ? ' sel' : '') + ((id === 'uv' && S.uvOn) ? ' on' : '');
    b.textContent = ITEMS[id].icon; b.title = ITEMS[id].name;
    b.onclick = () => { selected = selected === id ? null : id; renderInv(); selected ? openPop(id) : closePop(); };
    inv.append(b);
  });
}
function openPop(id) {
  const it = ITEMS[id], pop = $('#pop');
  pop.innerHTML = `<b>${it.name}</b><div class="row"></div>`;
  const row = pop.querySelector('.row');
  const b1 = document.createElement('button'); b1.className = 'btn'; b1.textContent = '🔎 Prohlédnout'; b1.onclick = () => { closePop(); inspector.open(id); };
  row.append(b1);
  if (it.use) { const b2 = document.createElement('button'); b2.className = 'btn primary'; b2.textContent = id === 'uv' ? (S.uvOn ? 'Zhasnout' : 'Rozsvítit') : 'Použít'; b2.onclick = () => { it.use(); closePop(); }; row.append(b2); }
  pop.classList.remove('hidden');
}
function closePop() { selected = null; $('#pop').classList.add('hidden'); renderInv(); }
function give(id) { if (!S.inv.includes(id)) S.inv.push(id); save(); renderInv(); const last = $('#inv').lastChild; if (last) last.classList.add('new'); tut('pickup:' + id); }
function take(id) { S.inv = S.inv.filter(x => x !== id); if (selected === id) selected = null; save(); renderInv(); }

function pickup(obj, id, msg) {
  const wp = new THREE.Vector3(); obj.getWorldPosition(wp);
  scene.attach(obj);
  const target = camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.3)).add(V3(0, -0.15, 0));
  const s0 = obj.scale.clone();
  S.flags['took_' + id] = true; save();
  tween(0.45, e => { obj.position.lerpVectors(wp, target, e); obj.scale.copy(s0).multiplyScalar(1 - e * 0.7); }, () => { obj.visible = false; give(id); say(msg); });
}

function setUV(on) {
  S.uvOn = on; W.uvOn = on; save();
  W.lights.forEach((l, i) => { l.intensity = baseInt[i] * (on ? 0.12 : 1); });
  hemi.intensity = on ? 0.08 : 0.55;
  uvSpot.intensity = on ? 30 : 0;
  W.uv.forEach(m => { m.visible = on; });
  if (on) say('Pokoj potemněl a UV baterka vrhá fialové světlo. Rozhlédni se po stěnách…');
  hud();
}

// ------------------------------------------------------------------ objekty v místnosti
const HOT = {
  vaza: { wall: 'N', zoom: 'rimsa', act: () => pickup(W.parts.vaseRoom, 'vaza', 'Bereš <b>modrou vázu</b>. Prohlédni si ji v inventáři.') },
  krb: { wall: 'N', zoom: 'krb', act: () => say('V krbu praská oheň. Nad ním visí dvě vánoční punčochy.') },
  puncocha: { wall: 'N', zoom: 'krb', act: () => {
    if (!S.flags.took_klicek) return pickup(W.parts.keyRoom, 'klicek', 'V punčoše je schovaný <b>malý klíček</b>!');
    say('Červená punčocha je teď prázdná.');
  } },
  puncocha2: { wall: 'N', zoom: 'krb', act: () => say('Zelená punčocha je prázdná. Jen pár jehliček.') },
  stromek: { wall: ['N', 'E'], zoom: 'stromek', act: () => say('Stromeček voní jehličím. V plné hře tu bude hlavolam se světýlky.') },
  zasuvka: { wall: 'E', zoom: 'stul', act: () => {
    if (!S.flags.drawer && !S.flags.drawerUnlocked) {
      return say(S.inv.includes('klicek') ? 'Zásuvka je zamčená. Použij na ni <b>klíček</b>: klepni na něj v inventáři, zvol <b>Použít</b> a pak klepni na zásuvku.' : 'Zásuvka je zamčená. Má malou klíčovou dírku… klíček bude někde schovaný.');
    }
    if (!S.flags.drawer) {
      S.flags.drawer = true; save();
      const d = W.parts.drawer; tween(0.5, e => { d.position.x = -0.46 * e; });
      say('Zásuvka se zaskřípáním vyjela.');
    }
    goClose('zasuvka');
  } },
  uv: { wall: 'E', zoom: 'zasuvka', act: () => pickup(W.parts.uvRoom, 'uv', 'Bereš <b>UV baterku</b>. Rozsvítíš ji v inventáři.') },
  lupa: { wall: 'E', zoom: 'zasuvka', act: () => pickup(W.parts.lupaRoom, 'lupa', 'Bereš <b>lupu</b>.') },
  dvere: { wall: 'S', zoom: 'dvere', act: () => say('Hlavní dveře jsou zamčené. Ven se dostaneš až na konci hry.') },
  fotka: { wall: 'S', zoom: 'fotka', act: () => {
    if (mode === 'lupa') { mode = null; hud(); return magnify(); }
    say('Rodinná fotka v mosazném rámečku. V pravém dolním rohu je něco drobně napsáno, ale pouhým okem to nepřečteš.');
  } },
  hlavolam: { wall: 'W', zoom: 'police', act: () => pickup(W.parts.pboxRoom, 'hlavolam', 'Bereš <b>vykládanou krabičku</b>. Zkus ji v inventáři prohlédnout a otáčet s ní.') },
  hodiny: { wall: 'W', zoom: 'hodiny', act: () => say('Kyvadlové hodiny s římskými číslicemi. Tikají.') },
  dvereDilna: { wall: 'W', zoom: 'dvereDilna', act: () => {
    if (S.room === 'dilna') return goRoom('obyvak');
    if (S.flags.lockOpen) return goRoom('dilna');
    say('Dveře do dílny drží závora s <b>visacím zámkem</b> na čtyři číslice.');
  } },
  zamek: { wall: 'W', zoom: 'zamek', act: () => { if (!S.flags.lockOpen) openLock(); } },
};
function onTap(x, y) {
  if (busy) return;
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const hits = ray.intersectObjects(scene.children, true);
  for (const h of hits) {
    if (!h.object.visible) continue;
    const id = h.object.userData.hot;
    if (mode === 'klic') {                      // použití klíčku
      mode = null; hud();
      if (id === 'zasuvka') return unlockDrawer();
      return say('Tady klíček nepasuje.');
    }
    if (!id) return mode === 'lupa' ? (mode = null, hud(), say('Pod lupou tu nic zvláštního není.')) : null;
    const hs = HOT[id]; if (!hs) return;
    // z dílny jdou otevřené dveře zpět
    if (S.room === 'dilna') return id === 'dvereDilna' ? hs.act() : null;
    // nejdřív přiblížit, teprve pak jednat (z podřízeného detailu se jedná rovnou)
    const inside = S.view === hs.zoom || (CLOSE[S.view] && CLOSE[S.view].parent === hs.zoom);
    if (hs.zoom && !inside) return goClose(hs.zoom);
    return hs.act();
  }
}
function unlockDrawer() {
  S.flags.drawerUnlocked = true; take('klicek'); clack(true);
  say('<b>Cvak!</b> Klíček pasuje a zásuvka je odemčená.');
  tut('unlock');
  HOT.zasuvka.act();
}
// Rozhlížení: táhni prstem (s doběhem), klepnutí = prozkoumat.
let down = null, lastP = null, vel = 0, dragged = 0, lookSum = 0;
const radPerPx = () => 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect) / innerWidth;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); down = [e.clientX, e.clientY]; lastP = [e.clientX, e.clientY]; vel = 0; dragged = 0; });
canvas.addEventListener('pointermove', e => {
  if (!down) return;
  const dx = e.clientX - lastP[0], dy = e.clientY - lastP[1]; lastP = [e.clientX, e.clientY];
  dragged += Math.abs(dx) + Math.abs(dy);
  if (!isCenter() || busy || dragged < 6) return;
  const k = radPerPx();
  lookAt(S.yaw - dx * k, S.pitch + dy * k);
  vel = -dx * k; lookSum += Math.abs(dx * k); if (lookSum > 0.35) tut('look');
});
canvas.addEventListener('pointerup', e => {
  if (down && dragged < 10) onTap(e.clientX, e.clientY);
  down = null; save();
});

// ------------------------------------------------------------------ lupa
function magnify() {
  panel('Pod lupou', `<div class="mag"><div class="magtext">_ 1 _ _</div><div class="magcap">drobné písmo v rohu fotky</div></div>`);
}

// ------------------------------------------------------------------ zámek
function openLock() {
  const w = document.createElement('div');
  w.innerHTML = '<p>Mosazný visací zámek se čtyřmi číselnými kolečky.</p>';
  const lock = document.createElement('div'); lock.className = 'padlock';
  const wheels = document.createElement('div'); wheels.className = 'wheels';
  for (let k = 0; k < 4; k++) {
    const wh = document.createElement('div'); wh.className = 'wheel';
    const up = document.createElement('button'), dn = document.createElement('button'), d = document.createElement('div');
    up.textContent = '▲'; dn.textContent = '▼'; d.className = 'd'; d.textContent = S.lock[k];
    up.onclick = () => { S.lock[k] = (S.lock[k] + 1) % 10; d.textContent = S.lock[k]; save(); };
    dn.onclick = () => { S.lock[k] = (S.lock[k] + 9) % 10; d.textContent = S.lock[k]; save(); };
    wh.append(up, d, dn); wheels.append(wh);
  }
  lock.append(wheels);
  const pull = document.createElement('button'); pull.className = 'btn primary'; pull.textContent = 'Zatáhnout za zámek';
  pull.onclick = () => {
    if (S.lock.join('') === '7149') {
      S.flags.lockOpen = true; save(); closePanel(); openDoorAnim(true);
      say('<b>Cvak!</b> Zámek povolil a dveře do dílny se pootevřely.');
    } else { lock.classList.remove('shake'); void lock.offsetWidth; lock.classList.add('shake'); }
  };
  w.append(lock, pull);
  panel('Visací zámek', w);
}
function openDoorAnim(animate) {
  const d = W.parts.dilnaDoor, l = W.parts.lock;
  if (!animate) { d.rotation.y = 1.35; l.visible = false; return; }
  const y0 = l.position.y;
  tween(0.5, e => { l.position.y = y0 - e * 0.95; l.rotation.z = e * 2; }, () => { l.visible = false; });
  tween(1.2, e => { d.rotation.y = 1.35 * e; });
}

// ------------------------------------------------------------------ panel (2D okno)
function panel(title, body) {
  $('#pTitle').textContent = title;
  const b = $('#pBody'); b.innerHTML = ''; typeof body === 'string' ? (b.innerHTML = body) : b.append(body);
  $('#panel').classList.remove('hidden');
}
function closePanel() { $('#panel').classList.add('hidden'); }
$('#pClose').onclick = closePanel;

// ------------------------------------------------------------------ prohlížení předmětů ve 3D
function buildPuzzleInspect() {
  const pb = makePuzzleBox();
  const st = S.pbox;
  if (st >= 1) pb.p1.position.x += 0.06;
  if (st >= 2) pb.p2.position.x += 0.12;
  if (st >= 3) { pb.lid.position.x += 0.2; pb.lid.position.y += 0.03; pb.lid.rotation.z = -0.2; }
  if (S.flags.took_listek) pb.note.visible = false;
  pb.group.userData.pb = pb;
  return pb.group;
}
const inspector = (() => {
  const cv = $('#icv');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene();
  sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  sc.add(new THREE.HemisphereLight('#fff4e0', '#302018', 0.8));
  const key = new THREE.DirectionalLight('#fff', 2.2); key.position.set(2, 3, 4); sc.add(key);
  const rim = new THREE.DirectionalLight('#9bb6ff', 1.0); rim.position.set(-3, -1, -2); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 50); cam.position.set(0, 0, 3.4);
  let obj = null, id = null, ptrs = new Map(), last = null, pinch0 = 0, moved = 0, open = false;
  function resize() { const w = innerWidth, h = innerHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function show(itemId) {
    id = itemId; if (obj) sc.remove(obj);
    obj = ITEMS[id].make();
    const pivot = new THREE.Group(); pivot.add(obj);
    const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3()), rad = bb.getSize(new THREE.Vector3()).length() / 2;
    obj.position.sub(c); pivot.scale.setScalar(0.95 / rad);
    pivot.rotation.set(0.35, -0.5, 0);
    obj = pivot; sc.add(obj);
    cam.position.set(0, 0, 3.4);
    $('#iTitle').textContent = ITEMS[id].name; $('#iDesc').textContent = ITEMS[id].desc;
    $('#inspect').classList.remove('hidden'); open = true; tut('inspect:' + id);
  }
  function close() { $('#inspect').classList.add('hidden'); open = false; tut('inspectClose'); }
  $('#iClose').onclick = close;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      cam.position.z = THREE.MathUtils.clamp(cam.position.z * pinch0 / d, 1.5, 6); pinch0 = d; moved += 20; return;
    }
    const dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
    obj.rotateOnWorldAxis(V3(0, 1, 0), dx * 0.01); obj.rotateOnWorldAxis(V3(1, 0, 0), dy * 0.01);
  });
  cv.addEventListener('pointerup', e => {
    ptrs.delete(e.pointerId);
    if (moved < 8 && ptrs.size === 0) tapPart(e.clientX, e.clientY);
  });
  cv.addEventListener('wheel', e => { cam.position.z = THREE.MathUtils.clamp(cam.position.z * (1 + e.deltaY * 0.001), 1.5, 6); }, { passive: true });
  function tapPart(x, y) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), cam);
    const hit = ray.intersectObject(obj, true)[0]; if (!hit) return;
    const part = hit.object.userData.part;
    if (id === 'hlavolam' && part) puzzleTap(part, hit.object);
  }
  function jiggle(m) { const p0 = m.position.clone(); tween(0.3, e => { m.position.x = p0.x + Math.sin(e * 30) * 0.003 * (1 - e); }, () => m.position.copy(p0)); clack(); }
  function puzzleTap(part, mesh) {
    const pb = obj.children[0].userData.pb;
    const slide = (m, dx, dy = 0, rz = 0) => { const x0 = m.position.x, y0 = m.position.y; tween(0.5, e => { m.position.x = x0 + dx * e; m.position.y = y0 + dy * e; m.rotation.z = rz * e; }); clack(true); };
    if (part === 'p1') { if (S.pbox === 0) { S.pbox = 1; save(); slide(pb.p1, 0.06); say('Horní lišta na přední straně cvakla a posunula se do strany!'); } else jiggle(pb.p1); return; }
    if (part === 'p2') { if (S.pbox === 1) { S.pbox = 2; save(); slide(pb.p2, 0.12); say('Spodní deska se uvolnila a vyjela!'); } else jiggle(pb.p2); return; }
    if (part === 'p3') { if (S.pbox === 2) { S.pbox = 3; save(); slide(pb.lid, 0.2, 0.03, -0.2); say('Víko povolilo! Uvnitř leží složený lísteček.'); } else jiggle(pb.lid); return; }
    if (part === 'note' && S.pbox >= 3 && !S.flags.took_listek) { S.flags.took_listek = true; save(); pb.note.visible = false; give('listek'); say('Bereš <b>lísteček</b>.'); }
  }
  function render() { if (open) r.render(sc, cam); }
  // pro testy: kde na obrazovce je daná část předmětu
  function screenOfPart(part) {
    let m = null; obj.traverse(o => { if (!m && o.userData.part === part && o.isMesh) m = o; });
    if (!m) return null; const v = new THREE.Vector3(); m.getWorldPosition(v); v.project(cam);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }
  function rotate(x, y) { obj.rotation.set(x, y, 0); }
  return { show, open: show, close, render, resize, screenOfPart, rotate, get isOpen() { return open; } };
})();

// jednoduchý zvuk cvaknutí
let actx;
function clack(ok) {
  try {
    actx = actx || new AudioContext();
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(ok ? 900 : 220, t); o.frequency.exponentialRampToValueAtTime(ok ? 400 : 120, t + 0.08);
    g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.12);
    if (navigator.vibrate) navigator.vibrate(ok ? 20 : 50);
  } catch (e) { /* nic */ }
}

// ------------------------------------------------------------------ obnovení stavu
function restore() {
  if (S.flags.took_vaza) W.parts.vaseRoom.visible = false;
  if (S.flags.took_uv) W.parts.uvRoom.visible = false;
  if (S.flags.took_lupa) W.parts.lupaRoom.visible = false;
  if (S.flags.took_hlavolam) W.parts.pboxRoom.visible = false;
  if (S.flags.drawer) W.parts.drawer.position.x = -0.46;
  if (S.flags.lockOpen) openDoorAnim(false);
  S.view = 'center'; if (typeof S.pitch !== 'number') S.pitch = -0.08;
  const c = centerCam(S.room, S.yaw, S.pitch); camPos.copy(c.pos); camLook.copy(c.look);
  if (S.uvOn) setUV(true);
}

// ------------------------------------------------------------------ návod (tutoriál)
// Krok za krokem naučí ovládání. Úvodní hádanka: klíček od zásuvky je schovaný v punčoše.
const TUT = [
  { t: '👆 <b>Rozhlížení</b><br>Přejeď prstem po obrazovce doleva nebo doprava a rozhlédni se po pokoji.', done: e => e === 'look' },
  { t: '🔍 <b>Přiblížení</b><br>Na co klepneš, k tomu se přiblížíš. Klepni na <b>krb</b>.', target: 'krb', done: e => e === 'close:krb' },
  { t: '🧦 <b>Hledání</b><br>V jedné z punčoch něco je. Klepni na <b>červenou punčochu</b>.', target: 'puncocha', done: e => e === 'pickup:klicek' },
  { t: '🎒 <b>Inventář</b><br>Nalezené věci se objeví dole. Klepni na <b>klíček</b> a zvol <b>🔎 Prohlédnout</b>.', el: '#inv', done: e => e === 'inspect:klicek' },
  { t: '🔄 <b>Prohlížení</b><br>Táhni prstem a klíčkem <b>otáčej</b>, dvěma prsty ho přiblížíš. Co je vyryto na zadní straně visačky? Pak zavři <b>✕</b>.', el: '#iClose', done: e => e === 'inspectClose' },
  { t: '↩️ <b>Zpět</b><br>Tlačítkem <b>▾ Zpět</b> nahoře se vždy vrátíš doprostřed pokoje.', el: '#back', done: e => e === 'center', skip: () => isCenter() },
  { t: '🗝️ <b>Použití věci</b><br>Klíček patří ke <b>stolu</b> u okna. Klepni na klíček v inventáři, zvol <b>Použít</b> a pak klepni na <b>zásuvku</b>.', target: 'zasuvka', el: '#inv', done: e => e === 'unlock' },
];
if (S.tut !== 'done' && (S.flags.drawer || S.flags.drawerUnlocked)) S.tut = 'done';
let tutOn = false;
function tutShow() {
  const st = TUT[S.tut]; const c = $('#coach');
  document.querySelectorAll('.pulse').forEach(e => e.classList.remove('pulse'));
  if (!tutOn || S.tut === 'done' || !st) { c.classList.add('hidden'); document.body.classList.remove('coaching'); return; }
  if (st.skip && st.skip()) return tut('*skip');
  c.querySelector('.cstep').textContent = `Návod ${S.tut + 1} / ${TUT.length}`;
  c.querySelector('.ctext').innerHTML = st.t;
  c.classList.remove('hidden'); document.body.classList.add('coaching');
  c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
  if (st.el) document.querySelector(st.el).classList.add('pulse');
}
function tut(e) {
  if (S.tut === 'done') return;
  const st = TUT[S.tut]; if (!st) return;
  if (e !== '*skip' && !st.done(e)) return;
  S.tut++; save();
  if (S.tut >= TUT.length) {
    S.tut = 'done'; save(); tutShow();
    setTimeout(() => panel('Návod hotový 🎉', `<p>Výborně! Teď už umíš všechno, co budeš potřebovat:</p>
      <ul class="help"><li>👆 přejetím prstu se <b>rozhlížíš</b></li><li>🔍 klepnutím věci <b>přiblížíš</b> a <b>sebereš</b></li>
      <li>🔄 v inventáři si věc <b>prohlédneš</b> ze všech stran</li><li>🗝️ nebo ji <b>použiješ</b> na něco v pokoji</li><li>↩️ <b>Zpět</b> tě vrátí doprostřed</li></ul>
      <p>V zásuvce něco leží. A dveře do dílny drží <b>zámek na čtyři číslice</b>. Číslice jsou schované po celém pokoji – hledej pečlivě, otáčej věcmi a dívej se i tam, kam se normálně nedíváš.</p>
      <p class="muted">Ovládání si kdykoli připomeneš tlačítkem <b>?</b> vpravo nahoře. Hra se ukládá sama.</p>`), 900);
    return;
  }
  tutShow();
}
$('#cskip').onclick = () => { if (confirm('Přeskočit návod?')) { S.tut = 'done'; save(); tutShow(); } };
$('#help').onclick = () => panel('Ovládání', `<ul class="help">
  <li>👆 <b>Rozhlížení:</b> přejeď prstem doleva / doprava (i nahoru a dolů).</li>
  <li>🔍 <b>Přiblížení:</b> klepni na nábytek nebo věc. Druhým klepnutím s ní něco uděláš (sebereš, otevřeš…).</li>
  <li>↩️ <b>Zpět:</b> tlačítko nahoře uprostřed tě vrátí doprostřed pokoje.</li>
  <li>🎒 <b>Inventář:</b> dole, klepni na věc → <b>Prohlédnout</b> (otáčej prstem, přibliž dvěma prsty, klepni na části) nebo <b>Použít</b> (pak klepni, kde ji chceš použít).</li>
  <li>💾 Hra se <b>ukládá sama</b> po každém kroku.</li></ul>`);
// kroužek nad místem, kam se má klepnout
const ring = $('#ring'), tmpBox = new THREE.Box3(), tmpV = new THREE.Vector3();
function hotCenter(id) {
  tmpBox.makeEmpty(); let any = false;
  scene.traverse(o => { if (o.isMesh && o.visible && o.userData.hot === id && !o.isInstancedMesh) { tmpBox.expandByObject(o); any = true; } });
  return any ? tmpBox.getCenter(tmpV) : null;
}
function updRing() {
  const st = tutOn && S.tut !== 'done' && TUT[S.tut];
  const id = st && st.target && !(st.target === 'zasuvka' && mode !== 'klic' && isCenter()) ? st.target : null;
  let show = false;
  if (id && !busy && !inspector.isOpen && $('#panel').classList.contains('hidden')) {
    const c = hotCenter(id);
    if (c) { c.project(camera); if (c.z < 1 && Math.abs(c.x) < 0.95 && Math.abs(c.y) < 0.95) { show = true; ring.style.left = (c.x + 1) / 2 * innerWidth + 'px'; ring.style.top = (1 - c.y) / 2 * innerHeight + 'px'; } }
  }
  ring.classList.toggle('hidden', !show);
}

// ------------------------------------------------------------------ smyčka
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; const e = ease(Math.min(1, tw.t / tw.dur)); tw.fn(e);
    if (tw.t >= tw.dur) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
  if (tweens.length) renderer.shadowMap.needsUpdate = true;
  W.anim.forEach(f => f(t, dt));
  if (!down && Math.abs(vel) > 0.0004 && isCenter() && !busy) { lookAt(S.yaw + vel); vel *= 0.9; }
  camera.position.copy(camPos); camera.lookAt(camLook);
  updRing();
  renderer.render(scene, camera);
  inspector.render();
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ start
window.addEventListener('resize', resize);
resize(); restore(); hud();
if (hadSave) $('#start').textContent = 'Pokračovat ▶';
$('#start').onclick = async () => {
  $('#intro').classList.add('hidden');
  try { actx = actx || new AudioContext(); actx.resume(); } catch (e) { /* nic */ }
  // v prohlížeči (před instalací) zkusit celou obrazovku na šířku
  if (!matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) {
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch (e) { /* nevadí */ }
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* nic */ }
  tutOn = true; tutShow();
};
// instalace jako aplikace (Android / Chrome)
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install').classList.remove('hidden'); });
$('#install').onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { /* nic */ } installEvt = null; $('#install').classList.add('hidden'); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
$('#reset').onclick = () => { if (confirm('Začít prototyp znovu?')) { localStorage.removeItem(SAVE); location.reload(); } };
function screenOfHot(id) {
  let m = null; scene.traverse(o => { if (!m && o.isMesh && o.visible && o.userData.hot === id) m = o; });
  if (!m) return null; const v = new THREE.Vector3(); m.getWorldPosition(v); v.project(camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
}
window.__game = { THREE, scene, S, tut, TUT, unlockDrawer, goClose, goCenter, lookAt, onTap, inspector, HOT, camera, W, screenOfHot, get busy() { return busy; } };
loop();
