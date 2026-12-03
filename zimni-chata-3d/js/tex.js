// Procedurálně kreslené textury (žádné externí obrázky).
import * as THREE from 'three';

let seed = 1;
export function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

export function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}

function speckle(g, w, h, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * alpha})` : `rgba(255,255,255,${rnd() * alpha * 0.6})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

export function wood(base = '#7a4b2b', repeat = [1, 1]) {
  // jemná, realistická kresba dřeva (bez kreslených suků)
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {                       // pásy letokruhů
      const v = Math.sin(y * 0.045 + Math.sin(y * 0.011) * 3) * 0.5 + 0.5;
      g.fillStyle = `rgba(${v < 0.5 ? '20,8,2' : '255,220,170'},${Math.abs(v - 0.5) * 0.16})`; g.fillRect(0, y, w, 2);
    }
    for (let i = 0; i < 260; i++) {                         // vlákna
      const y = rnd() * h; g.strokeStyle = `rgba(25,10,3,${0.03 + rnd() * 0.1})`; g.lineWidth = 0.5 + rnd();
      g.beginPath(); g.moveTo(0, y); const ph = rnd() * 6, amp = 0.5 + rnd() * 2;
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.012 + ph) * amp); g.stroke();
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(15,6,2,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 40, 1); }
    speckle(g, w, h, 1200, 0.06);
  }, repeat);
}

export function planks(repeat = [3, 3]) {
  return canvasTex(512, 512, (g, w, h) => {
    const rows = 6, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 200;
      while (x < w) {
        const len = 160 + rnd() * 200;
        const l = 26 + rnd() * 10;
        g.fillStyle = `hsl(25,45%,${l}%)`; g.fillRect(x, r * rh, len, rh);
        for (let y = r * rh + 3; y < (r + 1) * rh; y += 4) {
          g.strokeStyle = `rgba(20,10,3,${0.05 + rnd() * 0.1})`;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 3); g.stroke();
        }
        g.fillStyle = 'rgba(10,5,2,.7)'; g.fillRect(x, r * rh, 3, rh);
        x += len;
      }
      g.fillStyle = 'rgba(10,5,2,.8)'; g.fillRect(0, r * rh, w, 3);
    }
    speckle(g, w, h, 1500, 0.1);
  }, repeat);
}

export function wallpaper(c1 = '#5a2724', c2 = '#53231f', motif = 'rgba(214,168,96,.10)', repeat = [6, 3]) {
  // tapeta: jemné svislé pruhy a drobný damaškový vzor
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = c1; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { g.fillStyle = c2; g.fillRect(x + 22, 0, 20, h); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(x + 21, 0, 1, h); g.fillRect(x + 42, 0, 1, h); }
    g.fillStyle = motif; g.strokeStyle = motif; g.lineWidth = 2;
    for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 8; xx++) {
      const cx = xx * 64 + 32 + (yy % 2) * 0, cy = yy * 128 + 64 + (xx % 2) * 64;
      g.beginPath(); g.ellipse(cx, cy, 5, 14, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(cx, cy - 22); g.quadraticCurveTo(cx + 16, cy - 4, cx, cy + 22); g.quadraticCurveTo(cx - 16, cy - 4, cx, cy - 22); g.stroke();
      g.beginPath(); g.arc(cx, cy - 28, 2.5, 0, 7); g.fill();
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,240,220'},${rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * h, 1, 1 + rnd() * 3); }
  }, repeat);
}

// látka: jemná tkanina pro závěsy, šály
export function fabric(base = '#7e1a20') {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.04 + rnd() * 0.06})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.04})`; g.fillRect(x, 0, 1, h); }
    speckle(g, w, h, 2000, 0.08);
  }, [3, 3]);
}

// gradient pro falešné stínění v koutech (ambient occlusion)
export function aoTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.35, 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c);
}

export function planksWall(repeat = [1, 1]) {      // dílna: svislá prkna
  return canvasTex(512, 256, (g, w, h) => {
    let x = 0;
    while (x < w) {
      const pw = 40 + rnd() * 30;
      g.fillStyle = `hsl(28,${30 + rnd() * 10}%,${22 + rnd() * 8}%)`; g.fillRect(x, 0, pw, h);
      for (let k = 0; k < pw; k += 3) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.1})`; g.fillRect(x + k, 0, 1, h); }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, 0, 2, h);
      g.fillStyle = 'rgba(30,30,30,.8)'; g.beginPath(); g.arc(x + pw / 2, 20, 2.5, 0, 7); g.arc(x + pw / 2, h - 20, 2.5, 0, 7); g.fill();
      x += pw;
    }
    speckle(g, w, h, 900, 0.12);
  }, repeat);
}

export function stone(repeat = [2, 2]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a332e'; g.fillRect(0, 0, w, h);
    const rh = 32;
    for (let r = 0; r < h / rh; r++) {
      let x = (r % 2) * -30;
      while (x < w) {
        const sw = 50 + rnd() * 40, l = 38 + rnd() * 14;
        g.fillStyle = `hsl(${25 + rnd() * 15},${8 + rnd() * 8}%,${l}%)`;
        g.beginPath(); g.roundRect(x + 2, r * rh + 2, sw - 4, rh - 4, 6); g.fill();
        x += sw;
      }
    }
    speckle(g, w, h, 1500, 0.2);
  }, repeat);
}

export function plaster(color = '#d9cdb8', repeat = [2, 2]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, 0.07);
  }, repeat);
}

// Text / obrázek na kartičce, cedulce apod.
export function textTex(lines, o = {}) {
  const { w = 512, h = 256, bg = '#f3e7cc', color = '#3a2a1c', font = 'bold 64px Georgia', lineH = 1.25, border = null, transparent = false, glow = null } = o;
  return canvasTex(w, h, (g) => {
    if (!transparent) { g.fillStyle = bg; g.fillRect(0, 0, w, h); speckle(g, w, h, 600, 0.06); }
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16); }
    g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (glow) { g.shadowColor = glow; g.shadowBlur = 24; }
    const fs = parseInt(font.match(/(\d+)px/)[1], 10);
    const total = lines.length * fs * lineH;
    lines.forEach((ln, i) => g.fillText(ln, w / 2, h / 2 - total / 2 + fs * lineH * (i + 0.5)));
  });
}

// SVG řetězec → textura (načte se asynchronně)
export function svgTex(svg, w = 512, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, w, h); t.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return t;
}

export const PAINTING_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1b3e"/><stop offset=".5" stop-color="#3b3f78"/><stop offset=".8" stop-color="#f0a07a"/></linearGradient></defs>
<rect width="300" height="220" fill="url(#s)"/>
<g fill="#fff"><circle cx="40" cy="30" r="1.5"/><circle cx="120" cy="20" r="1.2"/><circle cx="170" cy="45" r="1.4"/><circle cx="90" cy="60" r="1"/></g>
<circle cx="240" cy="45" r="20" fill="#fdf3c4"/><circle cx="250" cy="38" r="18" fill="#16244c"/>
<polygon points="0,150 60,90 105,130 150,50 205,115 245,85 300,130 300,180 0,180" fill="#5d6b9a"/>
<polygon points="150,50 130,85 142,80 150,92 160,78 171,84" fill="#f4f7ff"/>
<path d="M0 170 Q70 150 150 172 T300 162 V220 H0Z" fill="#eef3fb"/>
<g fill="#1f4d3a"><polygon points="30,120 10,185 50,185"/><polygon points="70,140 52,190 88,190"/><polygon points="275,125 258,185 292,185"/></g>
<rect x="170" y="160" width="60" height="36" fill="#6b3e26"/><polygon points="163,162 200,134 237,162" fill="#f4f7ff"/>
<rect x="182" y="170" width="14" height="12" fill="#ffd36b"/></svg>`;
