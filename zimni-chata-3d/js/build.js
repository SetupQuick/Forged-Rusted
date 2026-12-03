// Stavba 3D světa: obývák (místnost 1) a dílna (místnost 2).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from './tex.js';

export const H = 2.7;                     // výška stropu
export const ROOMS = {
  obyvak: { center: new THREE.Vector3(0, 0, 0), name: 'Obývák' },
  dilna: { center: new THREE.Vector3(-5.1, 0, 0), name: 'Dílna' },
};

// Materiály: k procedurální textuře se automaticky přidá i reliéf (bump), ať povrch není plochý.
const mat = (o) => {
  const { bump = 0, ...rest } = o;
  const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0 }, rest));
  if (m.map && bump && !m.bumpMap) { m.bumpMap = m.map; m.bumpScale = bump; }
  return m;
};
// Fotorealistické (PBR) textury ze složky assets/tex
const TL = new THREE.TextureLoader();
function img(name, rep = [1, 1], srgb = false) {
  const t = TL.load('assets/tex/' + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function pbr(name, rep, o = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ map: img(name + '.jpg', rep, true), bumpMap: img(name + '_bump.jpg', rep), bumpScale: 1.2, roughnessMap: img(name + '_roughness.jpg', rep), roughness: 1, metalness: 0 }, o));
}
// Hotové 3D modely (glTF)
const GL = new GLTFLoader();
function model(parent, url, place) {
  GL.load('assets/models/' + url, g => {
    const root = g.scene;
    root.traverse(o => { if (o.isLight) o.visible = false; if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.5; } });
    place(root); parent.add(root);
    if (parent.userData.onModel) parent.userData.onModel(root);
  });
}
const MAT = {};
function initMats() {
  MAT.wood = mat({ map: T.wood('#7a4b2b'), bump: 1.2, roughness: 0.6 });
  MAT.woodDark = mat({ map: T.wood('#4f2e19'), bump: 1.2, roughness: 0.6 });
  MAT.woodLight = mat({ map: T.wood('#9a6a3e'), bump: 1.2, roughness: 0.6 });
  MAT.brass = mat({ color: '#c9a14a', metalness: 0.85, roughness: 0.3 });
  MAT.iron = mat({ color: '#3a3d42', metalness: 0.7, roughness: 0.45 });
  MAT.black = mat({ color: '#0b0604', roughness: 1 });
  MAT.cream = mat({ color: '#f3e6c4', roughness: 0.6 });
  MAT.red = mat({ color: '#9e1f27', roughness: 0.7 });
  MAT.green = mat({ color: '#1f5a3a', roughness: 0.8 });
  MAT.white = mat({ color: '#f4f0e8', roughness: 0.9 });
}

// Pomocníci ----------------------------------------------------------
export function box(parent, w, h, d, m, x, y, z, r = 0) {
  const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
}
function cyl(parent, rt, rb, h, m, x, y, z, seg = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
}
function plane(parent, w, h, m, x, y, z, ry = 0, rx = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, 0); parent.add(mesh); return mesh;
}
function texFit(tex, w, h, unitW, unitH) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / unitW, h / unitH); return t; }
function hot(obj, id) { obj.traverse(o => { o.userData.hot = id; }); return obj; }

// Stěna z obdélníků s otvory: segments = [[z0,z1,y0,y1],...] v lokálních souřadnicích stěny (u = vodorovně)
function wallPanels(parent, rects, texBase, unitW, unitH, place) {
  rects.forEach(([u0, u1, v0, v1]) => {
    const w = u1 - u0, h = v1 - v0;
    const m = mat({ map: texFit(texBase, w, h, unitW, unitH), bump: 1.5, roughness: 0.85 });
    m.map.offset.set(u0 / unitW, v0 / unitH);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    place(p, (u0 + u1) / 2, (v0 + v1) / 2);
    parent.add(p);
  });
}

// Ztmavení u podlahy a stropu podél stěn (místo drahého ambient occlusion)
function addAO(parent, cx, cz, sx, sz) {
  const t = T.aoTex();
  const walls = [[cx, cz - sz / 2 + 0.006, 0, sx], [cx, cz + sz / 2 - 0.006, Math.PI, sx], [cx - sx / 2 + 0.006, cz, Math.PI / 2, sz], [cx + sx / 2 - 0.006, cz, -Math.PI / 2, sz]];
  walls.forEach(([x, z, ry, len]) => {
    const up = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9, color: '#000' }));
    up.position.set(x, 0.25, z); up.rotation.y = ry; parent.add(up);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.7, color: '#000' }));
    top.position.set(x, H - 0.2, z); top.rotation.set(Math.PI, ry, 0); parent.add(top);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.45), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.8, color: '#000' }));
    fl.rotation.set(-Math.PI / 2, 0, 0); const o = new THREE.Object3D(); o.position.set(x, 0.004, z); o.rotation.y = ry; o.add(fl); fl.position.set(0, 0, 0.225); fl.rotation.set(-Math.PI / 2, 0, Math.PI); parent.add(o);
    [up, top, fl].forEach(mm => { mm.raycast = () => {}; mm.renderOrder = 1; });
  });
}

// =====================================================================
export function buildWorld(scene) {
  initMats();
  const W = { anim: [], uv: [], hot: {}, lights: [], parts: {} };

  // ---------------------------------------------------------------- OBÝVÁK
  const R1 = new THREE.Group(); scene.add(R1);
  const paper = T.wallpaper();
  const wains = T.wood('#4a2a17');

  // podlaha a strop
  plane(R1, 5, 5, pbr('floor', [2.5, 5], { color: '#c99b74' }), 0, 0, 0, 0, -Math.PI / 2);
  plane(R1, 5, 5, mat({ map: T.plaster('#cdbfa6', [3, 3]) }), 0, H, 0, 0, Math.PI / 2);
  for (const z of [-1.6, 0, 1.6]) box(R1, 5, 0.18, 0.2, MAT.woodDark, 0, H - 0.09, z);

  // stěny (u = vodorovná souřadnice podél stěny, v = výška)
  const wallSets = {
    N: { rects: [[-2.5, 2.5, 0, H]], place: (p, u, v) => { p.position.set(u, v, -2.5); } },
    S: { rects: [[-2.5, 2.5, 0, H]], place: (p, u, v) => { p.position.set(-u, v, 2.5); p.rotation.y = Math.PI; } },
    // východ: okno z -0.65..0.65, y 0.85..2.15
    E: { rects: [[-2.5, -0.65, 0, H], [0.65, 2.5, 0, H], [-0.65, 0.65, 0, 0.85], [-0.65, 0.65, 2.15, H]],
      place: (p, u, v) => { p.position.set(2.5, v, u); p.rotation.y = -Math.PI / 2; } },
    // západ: dveře do dílny z 0.95..1.85, y 0..2.1
    Wst: { rects: [[-2.5, 0.95, 0, H], [1.85, 2.5, 0, H], [0.95, 1.85, 2.1, H]],
      place: (p, u, v) => { p.position.set(-2.5, v, u); p.rotation.y = Math.PI / 2; } },
  };
  for (const k in wallSets) {
    const ws = wallSets[k];
    wallPanels(R1, ws.rects.map(([a, b, c, d]) => [a, b, Math.max(c, 0.95), d]).filter(r => r[3] > r[2]), paper, 0.85, 0.9, ws.place);
    wallPanels(R1, ws.rects.filter(r => r[2] < 0.95).map(([a, b, c, d]) => [a, b, c, Math.min(d, 0.95)]), wains, 0.6, 0.95, ws.place);
  }
  // lišty
  box(R1, 5, 0.06, 0.04, MAT.woodDark, 0, 0.96, -2.48); box(R1, 5, 0.06, 0.04, MAT.woodDark, 0, 0.96, 2.48);
  box(R1, 0.04, 0.06, 1.85, MAT.woodDark, 2.48, 0.96, -1.575); box(R1, 0.04, 0.06, 1.85, MAT.woodDark, 2.48, 0.96, 1.575);
  box(R1, 0.04, 0.06, 3.45, MAT.woodDark, -2.48, 0.96, -0.775); box(R1, 0.04, 0.06, 0.65, MAT.woodDark, -2.48, 0.96, 2.175);

  addAO(R1, 0, 0, 5, 5);
  // koberec
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), mat({ roughness: 1, bump: 2, map: T.canvasTex(1024, 683, (g, w, h) => {
    g.fillStyle = '#5e1518'; g.fillRect(0, 0, w, h);
    const band = (m, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(m, m, w - 2 * m, h - 2 * m); };
    band(18, '#2a1a3a', 30); band(52, '#c79a4a', 6); band(78, '#1f3550', 22); band(100, '#c79a4a', 4);
    for (let x = 40; x < w; x += 34) { g.fillStyle = '#c79a4a'; g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 8, 78); g.lineTo(x, 86); g.lineTo(x - 8, 78); g.fill(); g.beginPath(); g.moveTo(x, h - 70); g.lineTo(x + 8, h - 78); g.lineTo(x, h - 86); g.lineTo(x - 8, h - 78); g.fill(); }
    g.save(); g.translate(w / 2, h / 2);
    for (let r = 4; r > 0; r--) { g.fillStyle = ['#5e1518', '#1f3550', '#c79a4a', '#7a2a24', '#e0d2b0'][r]; g.beginPath(); g.moveTo(0, -r * 52); g.lineTo(r * 78, 0); g.lineTo(0, r * 52); g.lineTo(-r * 78, 0); g.fill(); }
    g.restore();
    for (let i = 0; i < 40000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,230,200'},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2); }
  }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, -0.4); R1.add(rug);

  // --- SEVER: krb, římsa, obraz, váza --------------------------------
  const stoneM = pbr('brick', [1.6, 1.1], { color: '#d8c8bc' });
  const brick = (w, h, d, x, y, z, m = stoneM) => {               // cihly ve stejném měřítku na každém kusu
    const mm = m.clone(); ['map', 'bumpMap', 'roughnessMap'].forEach(k => { mm[k] = m[k].clone(); mm[k].repeat.set(w / 1.05, h / 1.05); mm[k].needsUpdate = true; });
    return box(R1, w, h, d, mm, x, y, z);
  };
  [brick(0.4, 1.15, 0.55, -0.65, 0.575, -2.225), brick(0.4, 1.15, 0.55, 0.65, 0.575, -2.225), brick(0.9, 0.29, 0.55, 0, 1.005, -2.225)].forEach(m => hot(m, 'krb'));
  box(R1, 2.0, 0.06, 0.6, mat({ map: T.plaster('#57514b', [2, 1]), bump: 2, roughness: 0.55 }), 0, 0.03, -1.7, 0.01);
  const soot = pbr('brick', [1, 1], { color: '#3a2a24' });
  brick(0.9, 0.86, 0.04, 0, 0.43, -2.48, soot); brick(0.04, 0.86, 0.5, -0.43, 0.43, -2.2, soot); brick(0.04, 0.86, 0.5, 0.43, 0.43, -2.2, soot);
  box(R1, 0.9, 0.02, 0.5, mat({ color: '#1a1210', roughness: 1 }), 0, 0.065, -2.2);
  cyl(R1, 0.05, 0.05, 0.6, MAT.woodDark, 0, 0.13, -2.2).rotation.z = Math.PI / 2;
  cyl(R1, 0.045, 0.045, 0.5, mat({ color: '#5a3320' }), 0.05, 0.2, -2.25).rotation.set(0, 0.4, Math.PI / 2);
  const flames = new THREE.Group(); flames.position.set(0, 0.16, -2.2); R1.add(flames);
  const flameTex = T.canvasTex(128, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.78, 2, w / 2, h * 0.7, h * 0.6);
    gr.addColorStop(0, 'rgba(255,245,200,1)'); gr.addColorStop(0.2, 'rgba(255,190,80,.95)'); gr.addColorStop(0.5, 'rgba(255,100,20,.55)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(w / 2, 0); g.bezierCurveTo(w * 0.95, h * 0.45, w, h * 0.9, w / 2, h); g.bezierCurveTo(0, h * 0.9, w * 0.05, h * 0.45, w / 2, 0); g.fill();
  });
  const flameM = new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const fl = [];
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Sprite(flameM); const x = (i - 4) * 0.055 + (T.rnd() - 0.5) * 0.03, hh = 0.22 + T.rnd() * 0.18 - Math.abs(x) * 0.5;
    sp.position.set(x, hh / 2, (T.rnd() - 0.5) * 0.06); sp.scale.set(0.13, hh, 1); sp.userData.h = hh; sp.raycast = () => {}; flames.add(sp); fl.push(sp);
  }
  // žhavé uhlíky
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1a0c06', emissive: '#ff4a10', emissiveIntensity: 0.6, roughness: 1 }));
  ember.scale.set(1.6, 0.25, 0.6); ember.position.set(0, 0.07, -2.22); R1.add(ember);
  W.anim.push(t => fl.forEach((f, i) => { const k = 0.8 + 0.3 * Math.sin(t * (6 + i * 0.7) + i * 2) * Math.sin(t * 3.1 + i); f.scale.y = f.userData.h * k; f.position.y = f.userData.h * k / 2; f.material.rotation = Math.sin(t * 4 + i) * 0.05; }));
  const fireL = new THREE.PointLight('#ff8a3a', 4, 6, 1.4); fireL.position.set(0, 0.55, -1.75); R1.add(fireL); W.lights.push(fireL);
  W.anim.push(t => { fireL.intensity = (W.uvOn ? 0.6 : 4) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3)); });

  box(R1, 2.0, 0.08, 0.36, MAT.woodDark, 0, 1.19, -2.0, 0.01);
  // punčochy
  [[-0.45, mat({ map: T.fabric('#8e1a22'), bump: 3, roughness: 1 })], [0.4, mat({ map: T.fabric('#1f5233'), bump: 3, roughness: 1 })]].forEach(([x, m]) => {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.1, 0); s.lineTo(0.1, -0.2); s.quadraticCurveTo(0.12, -0.27, 0.2, -0.27); s.quadraticCurveTo(0.24, -0.33, 0.16, -0.34); s.lineTo(0.03, -0.33); s.quadraticCurveTo(-0.01, -0.3, 0, -0.22); s.lineTo(0, 0);
    const st = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), m); st.position.set(x - 0.05, 1.12, -1.84); R1.add(st);
    const cuff = box(R1, 0.12, 0.05, 0.05, mat({ map: T.fabric('#eee8dc'), bump: 3, roughness: 1 }), x, 1.12, -1.82);
    hot(st, x < 0 ? 'puncocha' : 'puncocha2'); hot(cuff, x < 0 ? 'puncocha' : 'puncocha2');
  });
  // klíček schovaný v červené punčoše (vykukuje jen očko)
  const keyRoom = makeKey(); keyRoom.scale.setScalar(0.7); keyRoom.position.set(-0.45, 1.16, -1.83); keyRoom.rotation.set(0, 0, Math.PI / 2 + 0.2); R1.add(keyRoom);
  hot(keyRoom, 'puncocha'); W.parts.keyRoom = keyRoom;
  // svíčky
  [-0.8, -0.65].forEach((x, i) => {
    cyl(R1, 0.025, 0.025, 0.16 - i * 0.04, MAT.cream, x, 1.23 + (0.16 - i * 0.04) / 2, -2.05);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffcf5a' }));
    fl.scale.y = 1.8; fl.position.set(x, 1.23 + 0.16 - i * 0.04 + 0.02, -2.05); R1.add(fl);
  });
  // obraz
  box(R1, 1.12, 0.82, 0.05, MAT.brass, 0, 1.88, -2.47, 0.01);
  plane(R1, 1.0, 0.72, mat({ map: T.svgTex(T.PAINTING_SVG, 600, 440), roughness: 0.9 }), 0, 1.88, -2.443);
  // váza (předmět)
  const vase = makeVase(); vase.position.set(0.62, 1.23, -2.0); R1.add(vase); hot(vase, 'vaza'); W.parts.vaseRoom = vase;

  // --- SEVEROVÝCHOD: stromeček ---------------------------------------
  const tree = new THREE.Group(); tree.position.set(1.85, 0, -1.85); R1.add(tree);
  // květináč a kmen
  cyl(tree, 0.2, 0.15, 0.3, mat({ color: '#7a2f22', roughness: 0.6, bump: 0 }), 0, 0.15, 0, 28);
  cyl(tree, 0.04, 0.07, 2.0, mat({ map: T.wood('#4a2e1c'), roughness: 1 }), 0, 1.15, 0);
  // Jedle: přesleny větví, každá větev = tenká větvička + desítky drobných jehličnatých výhonků (InstancedMesh).
  const frondTex = T.canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cy = h / 2;
    g.strokeStyle = '#4a3420'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, cy); g.lineTo(w * 0.95, cy); g.stroke();
    for (let i = 0; i < 900; i++) {
      const x = 4 + T.rnd() * w * 0.9, side = T.rnd() < 0.5 ? -1 : 1, taper = 1 - x / w * 0.55;
      const len = (26 + T.rnd() * 40) * taper, ang = (0.55 + T.rnd() * 0.5);
      const x2 = x + Math.cos(ang) * len * 0.55, y2 = cy + side * Math.sin(ang) * len;
      const gr = g.createLinearGradient(x, cy, x2, y2);
      const hue = 128 + T.rnd() * 22, sat = 30 + T.rnd() * 25, l = 12 + T.rnd() * 14;
      gr.addColorStop(0, `hsl(${hue},${sat}%,${l}%)`); gr.addColorStop(1, `hsl(${hue + 6},${sat + 10}%,${l + 16 + T.rnd() * 14}%)`);
      g.strokeStyle = gr; g.lineWidth = 2.2 + T.rnd() * 1.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, cy + side * 2); g.lineTo(x2, y2); g.stroke();
    }
  });
  frondTex.wrapS = frondTex.wrapT = THREE.ClampToEdgeWrapping;
  const frondM = new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  const frondG = new THREE.PlaneGeometry(1, 1); frondG.translate(0.5, 0, 0);
  const twigM = mat({ color: '#3e2a1a', roughness: 1 });
  const fr = [], twigs = [], tips = [];
  const top = 2.15, base = 0.42;
  const R = y => 0.82 * Math.pow((top - y) / (top - base), 1.05) + 0.06;
  const X = V => V.clone().normalize();
  for (let y = base, wi = 0; y < top - 0.08; y += 0.105 - (y - base) * 0.02, wi++) {
    const nb = y > 1.85 ? 6 : y > 1.3 ? 9 : 12, L0 = R(y);
    for (let k = 0; k < nb; k++) {
      const a = (k + (wi % 2) * 0.5 + (T.rnd() - 0.5) * 0.3) / nb * Math.PI * 2, L = L0 * (0.85 + T.rnd() * 0.25);
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-dir.z, 0, dir.x);
      const droop = 0.18 + T.rnd() * 0.1;
      const P = t => new THREE.Vector3(dir.x * L * t, y - droop * L * t * t + 0.06 * L * t * t * t * 2, dir.z * L * t);
      twigs.push([P(0), P(1)]);
      const n = Math.max(6, Math.round(L / 0.03));
      for (let i = 1; i <= n; i++) {
        const t = 0.12 + 0.88 * i / n, p = P(t), tang = X(P(Math.min(1, t + 0.02)).sub(P(t - 0.02)));
        const sz = (0.09 + 0.14 * (1 - t * 0.6)) * (0.8 + T.rnd() * 0.4) * Math.min(1, L / 0.5 + 0.35);
        for (const sgn of [-1, 1]) {
          const fd = X(tang.clone().multiplyScalar(0.8).add(side.clone().multiplyScalar(sgn * (0.7 + T.rnd() * 0.3))).add(new THREE.Vector3(0, -0.12 - T.rnd() * 0.15, 0)));
          fr.push([p, fd, sz, T.rnd() * 1.2 - 0.6 + (sgn > 0 ? 0 : Math.PI), y]);
        }
        if (T.rnd() < 0.5) fr.push([p, X(tang.clone().add(new THREE.Vector3(0, 0.35, 0))), sz * 0.8, T.rnd() * 3, y]);   // výhonek nahoru
      }
      fr.push([P(1), tang0(P), 0.17 * Math.min(1, L / 0.4 + 0.4), T.rnd() * 3, y]);                                     // špička větve
      tips.push({ p: P(0.96).add(dir.clone().multiplyScalar(0.05)), y });
    }
    // výplň u kmene, aby nebylo vidět skrz
    for (let k = 0; k < 16; k++) { const a = T.rnd() * Math.PI * 2; fr.push([new THREE.Vector3(0, y + T.rnd() * 0.1, 0), new THREE.Vector3(Math.cos(a), -0.15, Math.sin(a)).normalize(), L0 * 0.75, T.rnd() * 3, y, 0.5]); }
  }
  function tang0(P) { return X(P(1).sub(P(0.95))); }
  // vršek
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; fr.push([new THREE.Vector3(0, top - 0.12, 0), new THREE.Vector3(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6).normalize(), 0.16, k, top]); }
  fr.push([new THREE.Vector3(0, top - 0.15, 0), new THREE.Vector3(0, 1, 0), 0.2, 0, top]);
  const fronds = new THREE.InstancedMesh(frondG, frondM, fr.length);
  const dm = new THREE.Object3D(), X0 = new THREE.Vector3(1, 0, 0), col = new THREE.Color();
  fr.forEach(([p, d, sz, roll, yy, dark], i) => {
    dm.position.copy(p); dm.quaternion.setFromUnitVectors(X0, d); dm.rotateX(roll); dm.scale.set(sz, sz * 0.62, 1); dm.updateMatrix();
    fronds.setMatrixAt(i, dm.matrix);
    col.setHSL(0.37 + (T.rnd() - 0.5) * 0.03, 0.3, (dark || 1) * (0.3 + T.rnd() * 0.22) * (0.9 + (yy - base) * 0.1)); fronds.setColorAt(i, col);
  });
  tree.add(fronds);
  const twigG = new THREE.CylinderGeometry(0.004, 0.012, 1, 5); twigG.translate(0, 0.5, 0); twigG.rotateZ(-Math.PI / 2);
  const tw = new THREE.InstancedMesh(twigG, twigM, twigs.length);
  twigs.forEach(([a0, a1], i) => { const d = a1.clone().sub(a0); dm.position.copy(a0); dm.quaternion.setFromUnitVectors(X0, d.clone().normalize()); dm.scale.set(d.length(), 1, 1); dm.updateMatrix(); tw.setMatrixAt(i, dm.matrix); });
  tree.add(tw);
  // ozdoby: lesklé koule visí z konců větví
  const balls = ['#a8141d', '#c9a14a', '#a8141d', '#e8e2d4', '#1d3f8a'];
  const shuffled = tips.slice().sort(() => T.rnd() - 0.5);
  shuffled.slice(0, 26).forEach((tp, i) => {
    const r = 0.028 + T.rnd() * 0.014 - (tp.y > 1.7 ? 0.008 : 0);
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ color: balls[i % 5], metalness: 0.85, roughness: 0.15 }));
    b.position.copy(tp.p).add(new THREE.Vector3(0, -0.05 - r, 0)); tree.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 0.4, 8), MAT.brass); cap.position.copy(b.position).add(new THREE.Vector3(0, r, 0)); tree.add(cap);
  });
  // světýlka s jemnou září, rozmístěná po větvích
  const glowTex = T.canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const bulbCols = ['#ffcf7a', '#ffd890', '#fff0c8'];
  shuffled.slice(26).concat(shuffled.slice(0, 20)).forEach((tp, i) => {
    const f = 0.8 + T.rnd() * 0.22, p = new THREE.Vector3(tp.p.x * f, tp.p.y + 0.03, tp.p.z * f); const c = bulbCols[i % 3];
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: c })); b.position.copy(p); tree.add(b);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    gl.scale.setScalar(0.09); gl.position.copy(p); gl.raycast = () => {}; tree.add(gl);
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: '#e8c25a', metalness: 0.9, roughness: 0.25, emissive: '#6a4a10' })); star.position.y = 2.24; tree.add(star);
  W.anim.push(t => { star.rotation.y = t * 0.6; });
  const treeL = new THREE.PointLight('#ffd27a', 1.2, 3, 1.5); treeL.position.set(0, 1.3, 0.3); tree.add(treeL); W.lights.push(treeL);
  [[-0.45, 0.1, 0.35, 0.22, '#b3202a'], [0.35, 0.09, 0.45, 0.18, '#2a5a9a'], [0.1, 0.07, 0.55, 0.14, '#2a7a44']].forEach(([x, y, z, s, c]) => {
    box(tree, s, s * 0.8, s, mat({ color: c }), x, s * 0.4, z);
    box(tree, s + 0.005, s * 0.8 + 0.005, 0.03, MAT.brass, x, s * 0.4, z);
  });
  hot(tree, 'stromek');

  // --- VÝCHOD: okno, psací stůl --------------------------------------
  const night = T.canvasTex(1024, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#04081a'); gr.addColorStop(0.55, '#16264a'); gr.addColorStop(0.72, '#3a4a70'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + T.rnd() * 0.7})`; const r = T.rnd() * 1.6; g.beginPath(); g.arc(T.rnd() * w, T.rnd() * h * 0.6, r, 0, 7); g.fill(); }
    const mg = g.createRadialGradient(760, 220, 30, 760, 220, 200); mg.addColorStop(0, 'rgba(220,230,255,.45)'); mg.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = mg; g.fillRect(500, 0, 524, 480);
    g.fillStyle = '#eef0e6'; g.beginPath(); g.arc(760, 220, 44, 0, 7); g.fill();
    g.fillStyle = 'rgba(180,185,170,.35)'; for (const [x, y, r] of [[748, 208, 10], [775, 232, 7], [758, 238, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    const hill = (y0, col, amp, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x * 0.004 + ph) * amp + Math.sin(x * 0.013 + ph) * amp * 0.3); g.lineTo(w, h); g.fill(); };
    hill(640, '#5d6a8a', 40, 1); 
    const fir = (x, y, s, col) => { g.fillStyle = col; for (let k = 0; k < 5; k++) { const yy = y - k * s * 0.35, ww = s * (0.55 - k * 0.09); g.beginPath(); g.moveTo(x, yy - s * 0.45); g.lineTo(x - ww, yy); g.lineTo(x + ww, yy); g.fill(); } };
    for (let i = 0; i < 40; i++) fir(T.rnd() * w, 650 + T.rnd() * 20, 40 + T.rnd() * 40, '#1c2a3e');
    hill(740, '#c9d3e6', 25, 3);
    for (let i = 0; i < 12; i++) fir(T.rnd() * w, 760 + T.rnd() * 40, 90 + T.rnd() * 80, '#0e1a22');
    hill(820, '#dfe6f2', 15, 5);
    const sh = g.createLinearGradient(0, 820, 0, h); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(120,140,180,.35)'); g.fillStyle = sh; g.fillRect(0, 820, w, h);
  });
  plane(R1, 3, 2.4, new THREE.MeshBasicMaterial({ map: night }), 3.4, 1.5, 0, -Math.PI / 2);
  const snowG = new THREE.BufferGeometry(); const sp = [];
  for (let i = 0; i < 160; i++) sp.push(2.6 + T.rnd() * 0.7, 0.8 + T.rnd() * 1.5, -0.7 + T.rnd() * 1.4);
  snowG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const snow = new THREE.Points(snowG, new THREE.PointsMaterial({ color: '#fff', size: 0.018 })); snow.raycast = () => {}; R1.add(snow);
  W.anim.push((t, dt) => { const a = snowG.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 0.25; if (y < 0.8) y = 2.3; a.setY(i, y); a.setZ(i, a.getZ(i) + Math.sin(t + i) * dt * 0.03); } a.needsUpdate = true; });
  // rám okna
  box(R1, 0.12, 0.07, 1.42, MAT.woodDark, 2.47, 0.83, 0); box(R1, 0.12, 0.07, 1.42, MAT.woodDark, 2.47, 2.17, 0);
  box(R1, 0.12, 1.4, 0.07, MAT.woodDark, 2.47, 1.5, -0.68); box(R1, 0.12, 1.4, 0.07, MAT.woodDark, 2.47, 1.5, 0.68);
  box(R1, 0.05, 1.3, 0.04, MAT.woodDark, 2.5, 1.5, 0); box(R1, 0.05, 0.04, 1.3, MAT.woodDark, 2.5, 1.5, 0);
  box(R1, 0.2, 0.04, 1.5, MAT.woodDark, 2.42, 0.8, 0);
  const glass = plane(R1, 1.3, 1.3, new THREE.MeshStandardMaterial({ color: '#9fc0ff', transparent: true, opacity: 0.12, roughness: 0.1 }), 2.5, 1.5, 0, -Math.PI / 2);
  glass.renderOrder = 2;
  const curtain = new THREE.MeshStandardMaterial({ map: T.fabric('#6e161c'), roughness: 0.95, side: THREE.DoubleSide });
  for (const z of [-0.98, 0.98]) {
    const g = new THREE.PlaneGeometry(0.5, 2.25, 48, 1), pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const u = pa.getX(i), v = pa.getY(i), t = (v + 1.125) / 2.25; pa.setZ(i, Math.sin(u * 48) * 0.035 * (0.6 + 0.4 * (1 - t))); pa.setX(i, u * (0.7 + 0.3 * t)); }
    g.computeVertexNormals();
    const c = new THREE.Mesh(g, curtain); c.position.set(2.4, 1.24, z); c.rotation.y = -Math.PI / 2; R1.add(c);
  }
  cyl(R1, 0.015, 0.015, 2.4, MAT.brass, 2.42, 2.38, 0).rotation.x = Math.PI / 2;
  const moonL = new THREE.PointLight('#9bb6ff', 1.2, 5, 1.5); moonL.position.set(2.2, 1.6, 0); R1.add(moonL); W.lights.push(moonL);

  // psací stůl
  const desk = new THREE.Group(); R1.add(desk);
  box(desk, 0.66, 0.05, 1.6, MAT.wood, 2.15, 0.78, 0, 0.01);
  for (const [x, z] of [[1.87, -0.75], [2.43, -0.75], [1.87, 0.75], [2.43, 0.75]]) box(desk, 0.05, 0.76, 0.05, MAT.woodDark, x, 0.38, z);
  box(desk, 0.58, 0.2, 0.06, MAT.wood, 2.15, 0.65, -0.72); box(desk, 0.58, 0.2, 0.06, MAT.wood, 2.15, 0.65, 0.72);
  box(desk, 0.04, 0.2, 1.5, MAT.wood, 2.44, 0.65, 0);
  // zásuvka (posune se k hráči po ose -x)
  const drawer = new THREE.Group(); drawer.position.set(0, 0, 0); desk.add(drawer);
  box(drawer, 0.03, 0.15, 0.7, MAT.woodLight, 1.87, 0.66, 0, 0.005);
  box(drawer, 0.5, 0.012, 0.66, MAT.woodDark, 2.12, 0.595, 0);
  box(drawer, 0.5, 0.12, 0.012, MAT.woodDark, 2.12, 0.65, -0.33); box(drawer, 0.5, 0.12, 0.012, MAT.woodDark, 2.12, 0.65, 0.33);
  box(drawer, 0.012, 0.12, 0.66, MAT.woodDark, 2.37, 0.65, 0);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), MAT.brass); knob.position.set(1.85, 0.66, 0); drawer.add(knob);
  hot(drawer, 'zasuvka'); W.parts.drawer = drawer;
  // UV baterka a lupa v zásuvce
  const uvItem = makeUVLamp(); uvItem.scale.setScalar(0.8); uvItem.position.set(2.1, 0.625, -0.12); uvItem.rotation.set(0, 0.3, Math.PI / 2); drawer.add(uvItem); hot(uvItem, 'uv'); W.parts.uvRoom = uvItem;
  const lupaItem = makeLupa(); lupaItem.scale.setScalar(0.8); lupaItem.position.set(2.12, 0.61, 0.16); lupaItem.rotation.set(-Math.PI / 2, 0, 0.6); drawer.add(lupaItem); hot(lupaItem, 'lupa'); W.parts.lupaRoom = lupaItem;
  // lampa
  const lamp = new THREE.Group(); lamp.position.set(2.25, 0.805, 0.55); desk.add(lamp);
  cyl(lamp, 0.07, 0.08, 0.025, MAT.iron, 0, 0.012, 0);
  cyl(lamp, 0.01, 0.01, 0.36, MAT.brass, 0, 0.19, 0);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.13, 20, 1, true), mat({ color: '#2f6a46', side: THREE.DoubleSide }));
  shade.position.y = 0.38; lamp.add(shade);
  const bulbM = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), new THREE.MeshBasicMaterial({ color: '#fff3c4' })); bulbM.position.y = 0.36; lamp.add(bulbM);
  const lampL = new THREE.PointLight('#ffd9a0', 2.2, 3.5, 1.4); lampL.position.set(0, 0.3, 0); lamp.add(lampL); W.lights.push(lampL);
  // papíry, kalamář
  plane(desk, 0.21, 0.29, mat({ map: T.textTex(['~~~~ ~~~ ~~', '~~ ~~~~~ ~', '~~~ ~~ ~~~~', '~~~~ ~~~'], { w: 256, h: 360, font: '28px Georgia', color: '#6a5a4a' }) }), 2.1, 0.807, -0.35, 0.3, -Math.PI / 2);
  cyl(desk, 0.03, 0.035, 0.06, mat({ color: '#1a2440', metalness: 0.3, roughness: 0.2 }), 2.3, 0.835, -0.6);

  // --- JIH: hlavní dveře, stolek s fotkou, UV nápis -------------------
  const fdoor = new THREE.Group(); R1.add(fdoor);
  box(fdoor, 1.0, 2.1, 0.07, MAT.woodDark, 0, 1.05, 2.46, 0.01);
  for (const [y, h] of [[1.55, 0.7], [0.55, 0.8]]) { box(fdoor, 0.36, h, 0.02, MAT.wood, -0.21, y, 2.42); box(fdoor, 0.36, h, 0.02, MAT.wood, 0.21, y, 2.42); }
  box(fdoor, 1.14, 0.08, 0.1, MAT.woodDark, 0, 2.14, 2.47); box(fdoor, 0.07, 2.14, 0.1, MAT.woodDark, -0.535, 1.07, 2.47); box(fdoor, 0.07, 2.14, 0.1, MAT.woodDark, 0.535, 1.07, 2.47);
  box(fdoor, 0.06, 0.2, 0.02, MAT.brass, 0.38, 1.0, 2.415);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), MAT.brass); handle.position.set(0.38, 1.04, 2.39); fdoor.add(handle);
  box(fdoor, 0.012, 0.03, 0.005, MAT.black, 0.38, 0.95, 2.403);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 28), mat({ color: '#1b5a34', roughness: 1 })); wreath.position.set(0, 1.62, 2.4); fdoor.add(wreath);
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), MAT.red); const a = i / 8 * Math.PI * 2; b.position.set(Math.cos(a) * 0.2, 1.62 + Math.sin(a) * 0.2, 2.35); fdoor.add(b); }
  hot(fdoor, 'dvere');
  // UV nápis nad dveřmi (vidět jen pod UV světlem)
  const uvText = plane(R1, 1.3, 0.32, new THREE.MeshBasicMaterial({ map: T.textTex(['_  _  4  _'], { w: 1024, h: 256, transparent: true, color: '#b8fff2', font: 'bold 150px "Courier New", monospace', glow: '#5effe0' }), transparent: true, depthWrite: false }), 0, 2.28, 2.485, Math.PI);
  uvText.visible = false; W.uv.push(uvText);
  const uvArrow = plane(R1, 0.5, 0.5, new THREE.MeshBasicMaterial({ map: T.textTex(['☞'], { w: 256, h: 256, transparent: true, color: '#b8fff2', font: '180px serif', glow: '#5effe0' }), transparent: true, depthWrite: false }), 2.0, 1.4, 2.485, Math.PI);
  uvArrow.visible = false; W.uv.push(uvArrow);
  // stolek s fotkou
  cyl(R1, 0.3, 0.3, 0.035, MAT.wood, 1.5, 0.66, 2.1, 28);
  cyl(R1, 0.03, 0.05, 0.64, MAT.woodDark, 1.5, 0.32, 2.1); cyl(R1, 0.18, 0.2, 0.03, MAT.woodDark, 1.5, 0.015, 2.1);
  const frame = new THREE.Group(); frame.position.set(1.5, 0.82, 2.12); frame.rotation.set(-0.15, Math.PI + 0.35, 0); R1.add(frame);
  box(frame, 0.24, 0.3, 0.02, MAT.brass, 0, 0, 0, 0.005);
  const photoTex = T.canvasTex(480, 600, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9ab7d8'); gr.addColorStop(1, '#f2f4f8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8eef8'; g.fillRect(0, h * 0.65, w, h);
    const ppl = [[150, '#7a2e2e'], [240, '#2e4a7a'], [330, '#3a5a2a']];
    ppl.forEach(([x, c], i) => { const s = i === 1 ? 1.15 : 1; g.fillStyle = c; g.beginPath(); g.roundRect(x - 40 * s, 300 - 20 * s, 80 * s, 170 * s, 30); g.fill(); g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(x, 250 - 20 * s, 34 * s, 0, 7); g.fill(); });
    g.fillStyle = '#1f4d3a'; g.beginPath(); g.moveTo(60, 120); g.lineTo(20, 400); g.lineTo(100, 400); g.fill();
    g.fillStyle = '#333'; g.font = '11px Georgia'; g.fillText('Sem přijde vaše fotka', 160, 560);
    g.fillStyle = '#3a2a1c'; g.font = 'italic 9px Georgia'; g.fillText('_ 1 _ _', 420, 585);
  });
  plane(frame, 0.2, 0.26, mat({ map: photoTex, roughness: 0.4 }), 0, 0, 0.0115);
  box(frame, 0.02, 0.28, 0.12, MAT.brass, 0, -0.02, -0.06).rotation.x = 0.5;
  hot(frame, 'fotka'); W.parts.photoTex = photoTex;
  // věšák
  const rack = new THREE.Group(); rack.position.set(-1.6, 0, 2.2); R1.add(rack);
  cyl(rack, 0.025, 0.025, 1.8, MAT.woodDark, 0, 0.9, 0); cyl(rack, 0.2, 0.22, 0.04, MAT.woodDark, 0, 0.02, 0);
  for (let i = 0; i < 4; i++) { const hk = cyl(rack, 0.01, 0.01, 0.16, MAT.brass, Math.cos(i * 1.57) * 0.06, 1.72, Math.sin(i * 1.57) * 0.06); hk.rotation.set(Math.sin(i * 1.57) * 0.9, 0, -Math.cos(i * 1.57) * 0.9); }
  const sg = new THREE.PlaneGeometry(0.16, 0.75, 8, 24), spa = sg.attributes.position;
  for (let i = 0; i < spa.count; i++) { const u = spa.getX(i), v = spa.getY(i); spa.setZ(i, Math.sin(u * 30) * 0.012 + (v > 0.3 ? -(v - 0.3) * 0.3 : 0)); }
  sg.computeVertexNormals();
  const scarf = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: T.fabric('#8a2228'), roughness: 1, side: THREE.DoubleSide })); scarf.position.set(0.07, 1.36, 0.02); scarf.rotation.y = 0.4; rack.add(scarf);
  const hat = new THREE.Group(); hat.position.set(-0.05, 1.86, 0); rack.add(hat);
  cyl(hat, 0.13, 0.13, 0.015, mat({ color: '#2a2a2a' }), 0, 0, 0); cyl(hat, 0.08, 0.09, 0.12, mat({ color: '#2a2a2a' }), 0, 0.06, 0);

  // --- ZÁPAD: knihovna, hodiny, dveře do dílny ------------------------
  const shelf = new THREE.Group(); R1.add(shelf);
  const sx = -2.31;
  box(shelf, 0.38, 2.0, 0.04, MAT.woodDark, sx, 1.0, -2.0); box(shelf, 0.38, 2.0, 0.04, MAT.woodDark, sx, 1.0, -0.8);
  box(shelf, 0.02, 2.0, 1.2, MAT.woodDark, -2.49, 1.0, -1.4);
  const shelfYs = [0.05, 0.5, 0.95, 1.4, 1.98];
  shelfYs.forEach(y => box(shelf, 0.38, 0.035, 1.2, MAT.woodDark, sx, y, -1.4));
  const bookCols = ['#6b2a2a', '#2a4a6b', '#3a5a2a', '#6b5a2a', '#4a2a5a', '#5a3a1a', '#2a5a5a', '#7a6a4a'];
  shelfYs.slice(0, 4).forEach((y, si) => {
    let z = -1.96;
    while (z < -0.84) {
      const w = 0.03 + T.rnd() * 0.035, h = 0.26 + T.rnd() * 0.13;
      if (si === 2 && z > -1.45 && z < -1.05) { z += 0.05; continue; }      // místo pro krabičku
      if (T.rnd() < 0.08) { z += 0.06; continue; }
      const lean = (T.rnd() < 0.06) ? 0.25 : 0;
      const b = box(shelf, 0.22 + T.rnd() * 0.06, h, w, mat({ color: bookCols[Math.floor(T.rnd() * 8)], roughness: 0.9 }), sx + 0.02, y + 0.02 + h / 2, z + w / 2);
      b.rotation.x = lean; z += w + 0.003;
    }
  });
  const pbox = makePuzzleBox(); pbox.group.scale.setScalar(0.85); pbox.group.position.set(-2.28, 1.04, -1.25); pbox.group.rotation.y = Math.PI / 2; R1.add(pbox.group);
  hot(pbox.group, 'hlavolam'); W.parts.pboxRoom = pbox.group;
  // hodiny
  const clock = new THREE.Group(); clock.position.set(-2.3, 0, 0.25); R1.add(clock);
  box(clock, 0.3, 1.5, 0.46, MAT.wood, 0, 0.75, 0, 0.02);
  box(clock, 0.34, 0.5, 0.52, MAT.woodDark, 0, 1.75, 0, 0.03);
  box(clock, 0.36, 0.06, 0.56, MAT.woodDark, 0, 2.02, 0, 0.02);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.19, 40), mat({ map: T.canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#f3e6c4'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
    g.strokeStyle = '#c99a3a'; g.lineWidth = 10; g.stroke();
    g.fillStyle = '#3a2a1c'; g.font = 'bold 26px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i * Math.PI / 6; g.fillText(n, w / 2 + Math.sin(a) * 96, w / 2 - Math.cos(a) * 96); });
  }) }));
  face.position.set(0.172, 1.76, 0); face.rotation.y = Math.PI / 2; clock.add(face);
  const hHand = box(clock, 0.005, 0.1, 0.014, MAT.black, 0.178, 1.76 + 0.05, 0); const mHand = box(clock, 0.005, 0.15, 0.01, MAT.black, 0.18, 1.76 + 0.075, 0);
  hHand.geometry.translate(0, -0.05, 0); hHand.position.y = 1.76; hHand.rotation.x = -2.1;
  mHand.geometry.translate(0, -0.075, 0); mHand.position.y = 1.76; mHand.rotation.x = 1.0;
  plane(clock, 0.24, 0.9, mat({ color: '#120b07', roughness: 0.3, metalness: 0.2 }), 0.152, 0.85, 0, Math.PI / 2);
  const pend = new THREE.Group(); pend.position.set(0.14, 1.28, 0); clock.add(pend);
  box(pend, 0.005, 0.6, 0.012, MAT.brass, 0, -0.3, 0); const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 24), MAT.brass); bob.rotation.z = Math.PI / 2; bob.position.y = -0.62; pend.add(bob);
  W.anim.push(t => { pend.rotation.x = Math.sin(t * 2.2) * 0.12; });
  hot(clock, 'hodiny');
  // dveře do dílny se závěsem a zámkem
  const dd = new THREE.Group(); dd.position.set(-2.5, 0, 1.85); R1.add(dd);  // pant na z = 1.85
  box(dd, 0.06, 2.08, 0.88, MAT.woodLight, 0.0, 1.04, -0.45, 0.01);
  for (const y of [0.4, 1.05, 1.7]) box(dd, 0.07, 0.1, 0.84, MAT.wood, 0.005, y, -0.45);
  box(dd, 0.07, 1.4, 0.08, MAT.wood, 0.005, 1.05, -0.45).rotation.x = 0.55;
  box(R1, 0.1, 0.08, 1.04, MAT.woodDark, -2.47, 2.14, 1.4); box(R1, 0.1, 2.14, 0.07, MAT.woodDark, -2.47, 1.07, 0.915); box(R1, 0.1, 2.14, 0.07, MAT.woodDark, -2.47, 1.07, 1.885);
  // závora + visací zámek (na straně kliky, z ≈ 1.0)
  box(dd, 0.02, 0.05, 0.2, MAT.iron, 0.045, 1.1, -0.82);
  const lock = new THREE.Group(); lock.position.set(-2.40, 1.02, 0.98); R1.add(lock);
  box(lock, 0.05, 0.09, 0.08, MAT.brass, 0, 0, 0, 0.01);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 20, Math.PI), MAT.iron); shackle.position.set(0, 0.045, 0); shackle.rotation.y = Math.PI / 2; lock.add(shackle);
  for (let i = 0; i < 4; i++) box(lock, 0.006, 0.018, 0.014, MAT.cream, 0.026, -0.015, -0.027 + i * 0.018);
  hot(dd, 'dvereDilna'); hot(lock, 'zamek');
  W.parts.dilnaDoor = dd; W.parts.lock = lock;

  // nábytek z hotových modelů: pohovka čelem ke krbu, křeslo u knihovny
  model(R1, 'GlamVelvetSofa.glb', m => { m.position.set(0, 0, 1.2); m.rotation.y = Math.PI; m.scale.setScalar(0.92); });
  model(R1, 'ChairDamaskPurplegold.glb', m => { m.position.set(-1.35, 0, -1.15); m.rotation.y = 1.25; m.scale.setScalar(1.15); });

  // stropní lampa
  cyl(R1, 0.008, 0.008, 0.5, MAT.iron, 0, H - 0.25, 0);
  const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.25, 0.18, 24, 1, true), mat({ color: '#c9a14a', metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })); cl.position.set(0, H - 0.55, 0); R1.add(cl);
  const ceilL = new THREE.PointLight('#ffd9a8', 5, 9, 1.2); ceilL.position.set(0, H - 0.7, 0); R1.add(ceilL); W.lights.push(ceilL);

  // ---------------------------------------------------------------- DÍLNA
  const R2 = new THREE.Group(); scene.add(R2);
  const cx = -5.1, x0 = cx - 2.5, x1 = cx + 2.5;            // x: -7.6 .. -2.6
  const pw = T.planksWall();
  plane(R2, 5, 5, mat({ map: T.plaster('#5f5a52', [3, 3]), roughness: 1 }), cx, 0, 0, 0, -Math.PI / 2);
  plane(R2, 5, 5, mat({ map: T.planksWall(), roughness: 1 }), cx, H, 0, 0, Math.PI / 2);
  const ws2 = {
    N: { rects: [[x0, x1, 0, H]], place: (p, u, v) => p.position.set(u, v, -2.5) },
    S: { rects: [[x0, x1, 0, H]], place: (p, u, v) => { p.position.set(x0 + x1 - u, v, 2.5); p.rotation.y = Math.PI; } },
    W: { rects: [[-2.5, 2.5, 0, H]], place: (p, u, v) => { p.position.set(x0, v, -u); p.rotation.y = Math.PI / 2; } },
    E: { rects: [[-2.5, 0.95, 0, H], [1.85, 2.5, 0, H], [0.95, 1.85, 2.1, H]], place: (p, u, v) => { p.position.set(x1, v, u); p.rotation.y = -Math.PI / 2; } },
  };
  for (const k in ws2) wallPanels(R2, ws2[k].rects, pw, 1.2, H, ws2[k].place);
  addAO(R2, cx, 0, 5, 5);
  // ponk + svěrák + děrovaná deska
  box(R2, 0.8, 0.08, 2.4, MAT.woodLight, x0 + 0.45, 0.9, 0, 0.01);
  for (const z of [-1.1, 1.1]) { box(R2, 0.08, 0.86, 0.08, MAT.wood, x0 + 0.15, 0.43, z); box(R2, 0.08, 0.86, 0.08, MAT.wood, x0 + 0.75, 0.43, z); }
  box(R2, 0.7, 0.04, 2.2, MAT.wood, x0 + 0.45, 0.25, 0);
  const vise = new THREE.Group(); vise.position.set(x0 + 0.8, 0.94, 0.8); R2.add(vise);
  box(vise, 0.12, 0.1, 0.18, mat({ color: '#2d5a8a', metalness: 0.5, roughness: 0.5 }), 0, 0.05, 0);
  box(vise, 0.1, 0.06, 0.04, mat({ color: '#2d5a8a', metalness: 0.5, roughness: 0.5 }), 0, 0.13, -0.06);
  cyl(vise, 0.012, 0.012, 0.25, MAT.iron, 0.12, 0.08, 0).rotation.z = Math.PI / 2;
  const peg = T.canvasTex(512, 300, (g, w, h) => {
    g.fillStyle = '#a88a62'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a4530'; for (let x = 12; x < w; x += 24) for (let y = 12; y < h; y += 24) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    g.strokeStyle = '#2b2118'; g.lineWidth = 4; g.setLineDash([]);
    g.strokeRect(60, 60, 30, 150); g.strokeRect(40, 40, 70, 28);           // kladivo
    g.beginPath(); g.moveTo(170, 50); g.lineTo(250, 50); g.lineTo(250, 230); g.lineTo(170, 230); g.closePath(); g.stroke(); // pila
    g.beginPath(); g.arc(340, 120, 40, 0, 7); g.stroke();                      // klubko
    g.strokeRect(420, 50, 20, 180);                                             // šroubovák
  });
  plane(R2, 1.6, 0.94, mat({ map: peg }), x0 + 0.02, 1.6, 0, Math.PI / 2);
  // nástroje na desce
  const ham = new THREE.Group(); ham.position.set(x0 + 0.06, 1.6, 0.45); R2.add(ham);
  box(ham, 0.03, 0.28, 0.03, MAT.wood, 0, -0.04, 0); box(ham, 0.05, 0.05, 0.13, MAT.iron, 0, 0.11, 0);
  // police se sklenicemi
  for (const y of [1.2, 1.7]) box(R2, 1.6, 0.04, 0.3, MAT.wood, cx - 0.8, y, -2.33);
  for (let i = 0; i < 6; i++) {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 16), new THREE.MeshStandardMaterial({ color: ['#c99a3a', '#8aa86a', '#a86a3a'][i % 3], transparent: true, opacity: 0.7, roughness: 0.2 }));
    j.position.set(cx - 1.4 + (i % 3) * 0.55, (i < 3 ? 1.2 : 1.7) + 0.11, -2.33); R2.add(j);
    cyl(R2, 0.072, 0.072, 0.03, MAT.iron, j.position.x, j.position.y + 0.1, -2.33);
  }
  // pojistková skříň
  box(R2, 0.5, 0.6, 0.12, MAT.iron, cx + 1.2, 1.6, 2.43, 0.01);
  // cedulka
  const note = plane(R2, 0.5, 0.32, mat({ map: T.textTex(['Dílna', 'pokračování příště…'], { font: 'italic 54px Georgia', border: '#7a5a2a' }) }), x0 + 0.5, 0.945, -0.6, 0, -Math.PI / 2);
  note.rotation.z = 0.2;
  // žárovka
  cyl(R2, 0.006, 0.006, 0.6, MAT.black, cx, H - 0.3, 0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), new THREE.MeshBasicMaterial({ color: '#ffe9b0' })); bulb.position.set(cx, H - 0.62, 0); R2.add(bulb);
  const bl = new THREE.PointLight('#ffd08a', 4, 8, 1.3); bl.position.set(cx, H - 0.7, 0); R2.add(bl); W.lights.push(bl);
  // dveřní rám z druhé strany
  box(R2, 0.1, 0.08, 1.04, MAT.woodDark, -2.63, 2.14, 1.4);

  W.R1 = R1; W.R2 = R2;
  W.shadowLights = [fireL, ceilL, bl];
  return W;
}

// =====================================================================
//  Předměty (stejný model v místnosti i při prohlížení)
// =====================================================================
export function makeVase() {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.05, 0], [0.065, 0.03], [0.075, 0.09], [0.06, 0.16], [0.035, 0.2], [0.03, 0.24], [0.045, 0.27], [0.042, 0.275]].map(([x, y]) => new THREE.Vector2(x, y));
  const vt = T.canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#1e3f7a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f3e6c4'; c.lineWidth = 5;
    for (let x = 0; x < w; x += 64) { c.beginPath(); c.arc(x + 32, 120, 22, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x, 60); c.lineTo(x + 64, 60); c.stroke(); }
    c.fillStyle = '#f3e6c4'; for (let x = 0; x < w; x += 32) { c.beginPath(); c.arc(x + 16, 190, 5, 0, 7); c.fill(); }
  });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ map: vt, roughness: 0.25, metalness: 0.05, side: THREE.DoubleSide }));
  g.add(body);
  // dno s vyrytým číslem
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), new THREE.MeshStandardMaterial({ map: T.textTex(['7 _ _ _'], { w: 256, h: 256, bg: '#d8cdb8', color: '#4a3a2a', font: 'bold 92px Georgia' }), roughness: 0.9 }));
  bottom.rotation.x = Math.PI / 2; bottom.position.y = -0.001; g.add(bottom);
  // větvička
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#3a2a1c' })); tw.position.set(0.01, 0.36, 0); tw.rotation.z = 0.15; g.add(tw);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), new THREE.MeshStandardMaterial({ color: '#c8303a' })); b.position.set(-0.005 + i * 0.006, 0.3 + i * 0.04, (i % 2) * 0.01); g.add(b); }
  return g;
}

export function makeUVLamp() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 16), new THREE.MeshStandardMaterial({ color: '#2a2440', metalness: 0.4, roughness: 0.4 }));
  g.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.019, 0.04, 16), new THREE.MeshStandardMaterial({ color: '#3a3460', metalness: 0.5, roughness: 0.35 })); head.position.y = 0.09; g.add(head);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 20), new THREE.MeshBasicMaterial({ color: '#9b5cff' })); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.111; g.add(lens);
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.01), new THREE.MeshStandardMaterial({ color: '#9b5cff' })); btn.position.set(0.018, 0.02, 0); g.add(btn);
  return g;
}

export function makeLupa() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.005, 10, 32), new THREE.MeshStandardMaterial({ color: '#c9a14a', metalness: 0.85, roughness: 0.3 })); g.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.04, 32), new THREE.MeshStandardMaterial({ color: '#cfe3ff', transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide })); g.add(glass);
  const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.09, 12), new THREE.MeshStandardMaterial({ color: '#4a2a17', roughness: 0.6 })); hnd.position.y = -0.088; g.add(hnd);
  return g;
}

export function makeNote() {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.09), new THREE.MeshStandardMaterial({ map: T.textTex(['_ _ _ 9'], { w: 512, h: 320, font: 'bold 90px Georgia', border: '#b8a070' }), side: THREE.DoubleSide, roughness: 0.9 }));
  g.add(p); return g;
}

// Malý mosazný klíček s dřevěnou visačkou (na zadní straně vyryto, kam patří).
export function makeKey() {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a14a', metalness: 0.9, roughness: 0.3 });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 10, 28), brass); bow.position.x = -0.035; g.add(bow);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 10), brass); shaft.rotation.z = Math.PI / 2; shaft.position.x = 0.02; g.add(shaft);
  for (const [x, h] of [[0.045, 0.016], [0.035, 0.011], [0.05, 0.008]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.006, h, 0.003), brass); t.position.set(x, -h / 2, 0); g.add(t); }
  const string = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0012, 6, 20), new THREE.MeshStandardMaterial({ color: '#b8a888', roughness: 1 })); string.position.set(-0.06, -0.012, 0); g.add(string);
  const tagG = new THREE.Group(); tagG.position.set(-0.085, -0.045, 0); tagG.rotation.z = 0.35; g.add(tagG);
  const tagWood = new THREE.MeshStandardMaterial({ map: T.wood('#b88a56'), roughness: 0.8 });
  tagG.add(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.05, 0.003), tagWood));
  const face = (txt, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.048), new THREE.MeshStandardMaterial({ map: T.textTex(txt, { w: 256, h: 384, bg: '#c49564', color: '#3a200c', font: 'bold 70px Georgia' }), roughness: 0.8 })); m.position.z = z; m.rotation.y = ry; tagG.add(m); m.userData.part = 'tag'; };
  face(['✦'], 0.0016, 0); face(['STŮL', '↓'], -0.0016, Math.PI);
  return g;
}

// Tajná krabička: tři šoupátka, která jdou posunout jen ve správném pořadí.
export function makePuzzleBox() {
  const g = new THREE.Group();
  const W = 0.24, Hh = 0.13, D = 0.16;
  const inlay = T.canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#6b4024'; c.fillRect(0, 0, w, h);
    const cols = ['#d9b77a', '#3a2010', '#a8743e', '#f0d8a8'];
    for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) {
      c.fillStyle = cols[((x + y) / 16) % 4]; c.beginPath(); c.moveTo(x + 8, y); c.lineTo(x + 16, y + 8); c.lineTo(x + 8, y + 16); c.lineTo(x, y + 8); c.fill();
    }
    c.strokeStyle = '#2a1408'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  });
  const mIn = new THREE.MeshStandardMaterial({ map: inlay, roughness: 0.55 });
  const mWood = new THREE.MeshStandardMaterial({ map: T.wood('#6b4024'), roughness: 0.6 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1a0d06', roughness: 1 });
  // tělo (dutá krabice)
  const t = 0.012;
  const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  add(W, t, D, mWood, 0, -Hh / 2 + t / 2 + 0.012, 0);                 // vnitřní dno
  add(t, Hh, D, mWood, -W / 2 + t / 2, 0, 0); add(t, Hh, D, mWood, W / 2 - t / 2, 0, 0);
  add(W, Hh, t, mWood, 0, 0, -D / 2 + t / 2);
  add(W, Hh - 0.03, t, mWood, 0, -0.015, D / 2 - t / 2);               // přední stěna je nižší (pod šoupátkem)
  add(W - 2 * t, 0.002, D - 2 * t, mDark, 0, -Hh / 2 + 0.025, 0);
  // šoupátko 1: přední lišta
  const p1 = add(W + 0.004, 0.03, 0.012, mIn, 0, Hh / 2 - 0.015, D / 2 + 0.002); p1.userData.part = 'p1';
  // šoupátko 2: spodní deska
  const p2 = add(W - 0.01, 0.01, D - 0.01, mIn, 0, -Hh / 2 + 0.005, 0); p2.userData.part = 'p2';
  // šoupátko 3: víko
  const lid = add(W + 0.006, 0.016, D + 0.006, mIn, 0, Hh / 2 + 0.008, 0); lid.userData.part = 'p3';
  // vzkaz uvnitř
  const note = makeNote(); note.scale.setScalar(0.9); note.rotation.x = -Math.PI / 2; note.position.y = -Hh / 2 + 0.03; g.add(note);
  note.traverse(o => { o.userData.part = 'note'; });
  return { group: g, p1, p2, lid, note };
}
