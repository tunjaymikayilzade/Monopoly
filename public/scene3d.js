import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { BOARD, GROUP_COLORS, TOKENS } from './board.js';
import { buildToken, buildHouse, buildCity, buildGround, buildSurroundings, cityLayout, CITY } from './models3d.js';

// ---------- Geometry ----------
const L = 12.3, H = L / 2, C = 1.65;
const SIDE_ROT = { bottom: 0, left: Math.PI / 2, top: Math.PI, right: -Math.PI / 2 };
const INWARD = { bottom: [0, -1], left: [1, 0], top: [0, 1], right: [-1, 0] };

export function tileInfo(i) {
  let x, z, side, w = 1;
  if (i % 10 === 0) {
    const k = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i / 10];
    x = k[0] * (H - C / 2); z = k[1] * (H - C / 2); side = ['bottom', 'left', 'top', 'right'][i / 10]; w = C;
  } else if (i < 10) { x = H - C - (i - 1) - 0.5; z = H - C / 2; side = 'bottom'; }
  else if (i < 20) { x = -(H - C / 2); z = H - C - (i - 11) - 0.5; side = 'left'; }
  else if (i < 30) { x = -H + C + (i - 21) + 0.5; z = -(H - C / 2); side = 'top'; }
  else { x = H - C / 2; z = -H + C + (i - 31) + 0.5; side = 'right'; }
  return { x, z, side, w, d: C, corner: i % 10 === 0, n: INWARD[side] };
}
function tileAt(x, z) {
  for (let i = 0; i < 40; i++) {
    const t = tileInfo(i);
    const horiz = t.side === 'bottom' || t.side === 'top';
    const hw = (horiz ? t.w : t.d) / 2, hd = (horiz ? t.d : t.w) / 2;
    if (Math.abs(x - t.x) <= hw && Math.abs(z - t.z) <= hd) return i;
  }
  return -1;
}

// ---------- Helpers ----------
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o });
function mesh(geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}
const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat(c), x, y, z);
const cyl = (rt, rb, h, c, x, y, z, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c), x, y, z);
const sph = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 20, 14), mat(c), x, y, z); m.scale.set(sx, sy, sz); return m; };
const cone = (r, h, c, x, y, z, seg = 16) => mesh(new THREE.ConeGeometry(r, h, seg), mat(c), x, y, z);

// ---------- Board texture ----------
function wrapLines(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur);
  return lines;
}
function fitText(ctx, text, maxW, maxLines, startPx, weight = '800') {
  for (let px = startPx; px >= 10; px -= 1) {
    ctx.font = `${weight} ${px}px "Trebuchet MS", "Segoe UI", sans-serif`;
    const lines = wrapLines(ctx, text, maxW);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, px };
  }
  ctx.font = '800 10px sans-serif';
  return { lines: wrapLines(ctx, text, maxW), px: 10 };
}

// ---- Drawn tile icons (no emoji) ----
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function drawIcon(g, type, s, opt = {}) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  switch (type) {
    case 'chance': {
      g.font = `900 ${s * 1.35}px "Trebuchet MS", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = s * 0.08; g.strokeStyle = shadeHex(opt.color, -0.35); g.strokeText('?', 0, 0);
      g.fillStyle = opt.color; g.fillText('?', 0, 0);
      break;
    }
    case 'chest': {
      const w = s * 1.1, h = s * 0.62;
      g.fillStyle = '#2e7fd1'; g.strokeStyle = '#123e70'; g.lineWidth = s * 0.05;
      rr(g, -w / 2, -h * 0.1, w, h, s * 0.06); g.fill(); g.stroke();
      g.fillStyle = '#5aa0e8'; g.beginPath(); g.moveTo(-w / 2, -h * 0.1); g.quadraticCurveTo(0, -h * 0.95, w / 2, -h * 0.1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffffff'; for (const x of [-w * 0.3, w * 0.3]) g.fillRect(x - s * 0.04, -h * 0.55, s * 0.08, h * 1.05);
      g.fillStyle = '#ffd84a'; rr(g, -s * 0.09, -h * 0.05, s * 0.18, s * 0.2, s * 0.03); g.fill(); g.stroke();
      break;
    }
    case 'rail': {
      g.fillStyle = '#1b1b1f';
      g.fillRect(-s * 0.55, -s * 0.15, s * 0.75, s * 0.32);          // qazan
      g.fillRect(s * 0.12, -s * 0.48, s * 0.42, s * 0.65);            // kabin
      g.fillRect(s * 0.08, -s * 0.55, s * 0.5, s * 0.1);              // dam
      g.beginPath(); g.moveTo(-s * 0.48, -s * 0.15); g.lineTo(-s * 0.52, -s * 0.48); g.lineTo(-s * 0.3, -s * 0.48); g.lineTo(-s * 0.34, -s * 0.15); g.fill(); // baca
      g.beginPath(); g.moveTo(-s * 0.55, s * 0.17); g.lineTo(-s * 0.75, s * 0.4); g.lineTo(-s * 0.55, s * 0.4); g.fill();
      for (const x of [-s * 0.35, -s * 0.05, s * 0.32]) { g.beginPath(); g.arc(x, s * 0.3, s * 0.15, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#cfd5db'; g.fillRect(s * 0.2, -s * 0.38, s * 0.24, s * 0.18);
      break;
    }
    case 'bulb': {
      const gr = g.createRadialGradient(0, -s * 0.15, s * 0.05, 0, -s * 0.15, s * 0.45); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(1, '#ffd84a');
      g.fillStyle = gr; g.strokeStyle = '#8a6a10'; g.lineWidth = s * 0.04;
      g.beginPath(); g.arc(0, -s * 0.15, s * 0.36, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(s * 0.15, s * 0.22); g.lineTo(-s * 0.15, s * 0.22); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#c28a10'; g.beginPath(); g.moveTo(-s * 0.08, s * 0.15); g.lineTo(-s * 0.05, -s * 0.12); g.lineTo(s * 0.05, -s * 0.12); g.lineTo(s * 0.08, s * 0.15); g.stroke();
      g.fillStyle = '#8f9aa5'; for (let i = 0; i < 3; i++) rr(g, -s * 0.17, s * 0.24 + i * s * 0.09, s * 0.34, s * 0.07, s * 0.02), g.fill();
      break;
    }
    case 'tap': {
      g.fillStyle = '#9aa5b1'; g.strokeStyle = '#4a545e'; g.lineWidth = s * 0.04;
      rr(g, -s * 0.55, -s * 0.3, s * 0.7, s * 0.22, s * 0.05); g.fill(); g.stroke();
      rr(g, s * 0.05, -s * 0.3, s * 0.22, s * 0.5, s * 0.05); g.fill(); g.stroke();
      rr(g, -s * 0.3, -s * 0.55, s * 0.08, s * 0.25, s * 0.02); g.fill(); g.stroke();
      rr(g, -s * 0.45, -s * 0.6, s * 0.38, s * 0.08, s * 0.03); g.fill(); g.stroke();
      g.fillStyle = '#2e8fe0'; g.beginPath(); g.moveTo(s * 0.16, s * 0.28); g.quadraticCurveTo(s * 0.32, s * 0.5, s * 0.16, s * 0.55); g.quadraticCurveTo(0, s * 0.5, s * 0.16, s * 0.28); g.fill();
      break;
    }
    case 'diamond': {
      g.fillStyle = '#5ab0f0'; g.strokeStyle = '#1f5f9a'; g.lineWidth = s * 0.04;
      g.beginPath(); g.moveTo(-s * 0.45, -s * 0.12); g.lineTo(-s * 0.25, -s * 0.38); g.lineTo(s * 0.25, -s * 0.38); g.lineTo(s * 0.45, -s * 0.12); g.lineTo(0, s * 0.42); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-s * 0.45, -s * 0.12); g.lineTo(s * 0.45, -s * 0.12); g.moveTo(-s * 0.12, -s * 0.38); g.lineTo(-s * 0.2, -s * 0.12); g.lineTo(0, s * 0.42); g.lineTo(s * 0.2, -s * 0.12); g.lineTo(s * 0.12, -s * 0.38); g.stroke();
      break;
    }
    case 'ring': {
      g.strokeStyle = '#e0b020'; g.lineWidth = s * 0.13; g.beginPath(); g.ellipse(0, s * 0.12, s * 0.34, s * 0.3, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#a87a10'; g.lineWidth = s * 0.03; g.beginPath(); g.ellipse(0, s * 0.12, s * 0.4, s * 0.36, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#bfe8ff'; g.strokeStyle = '#4a8ab0'; g.lineWidth = s * 0.03;
      g.beginPath(); g.moveTo(-s * 0.16, -s * 0.2); g.lineTo(0, -s * 0.42); g.lineTo(s * 0.16, -s * 0.2); g.lineTo(0, -s * 0.12); g.closePath(); g.fill(); g.stroke();
      break;
    }
    case 'car': {
      g.fillStyle = '#d8281f'; g.strokeStyle = '#7a120c'; g.lineWidth = s * 0.04;
      rr(g, -s * 0.6, -s * 0.05, s * 1.2, s * 0.3, s * 0.12); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-s * 0.32, -s * 0.05); g.lineTo(-s * 0.18, -s * 0.32); g.lineTo(s * 0.22, -s * 0.32); g.lineTo(s * 0.38, -s * 0.05); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#cfefff'; g.beginPath(); g.moveTo(-s * 0.24, -s * 0.07); g.lineTo(-s * 0.14, -s * 0.26); g.lineTo(s * 0.18, -s * 0.26); g.lineTo(s * 0.29, -s * 0.07); g.closePath(); g.fill();
      g.fillStyle = '#1b1b1f'; for (const x of [-s * 0.32, s * 0.32]) { g.beginPath(); g.arc(x, s * 0.26, s * 0.14, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#d9dde2'; for (const x of [-s * 0.32, s * 0.32]) { g.beginPath(); g.arc(x, s * 0.26, s * 0.06, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'police': {
      g.fillStyle = '#f2c9a0'; g.strokeStyle = '#6b4a30'; g.lineWidth = s * 0.035;
      g.beginPath(); g.arc(0, s * 0.08, s * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#1f3f8a'; g.beginPath(); g.moveTo(-s * 0.4, -s * 0.12); g.lineTo(s * 0.4, -s * 0.12); g.lineTo(s * 0.3, -s * 0.42); g.lineTo(-s * 0.3, -s * 0.42); g.closePath(); g.fill(); g.stroke();
      g.fillRect(-s * 0.45, -s * 0.16, s * 0.9, s * 0.08);
      g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(0, -s * 0.28, s * 0.07, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1b1b1f'; for (const x of [-s * 0.1, s * 0.1]) { g.beginPath(); g.arc(x, s * 0.05, s * 0.035, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#6b4a30'; g.beginPath(); g.arc(0, s * 0.16, s * 0.1, 0.2, Math.PI - 0.2); g.stroke();
      g.fillStyle = '#1b1b1f'; g.fillRect(s * 0.18, s * 0.2, s * 0.28, s * 0.05);
      break;
    }
  }
  g.restore();
}
function shadeHex(hex, k) { const c = new THREE.Color(hex).lerp(new THREE.Color(k < 0 ? 0x000000 : 0xffffff), Math.abs(k)); return '#' + c.getHexString(); }

const TILE_BG = '#d5ecda', TILE_LINE = '#2f4a3a', INK = '#1b2b21';
const CHANCE_COLORS = { 7: '#d8287f', 22: '#2e7fd1', 36: '#f28c1e' };

function makeBoardTexture() {
  const S = 2560, k = S / L, P = (v) => (v + H) * k;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = TILE_BG; g.fillRect(0, 0, S, S);

  // ---- City ground ----
  const E = CITY.inner;
  g.fillStyle = '#79c068'; g.fillRect(P(-E), P(-E), 2 * E * k, 2 * E * k);
  // district and park cells
  for (const c of cityLayout()) {
    const half = CITY.cell / 2;
    if (c.kind === 'plaza') continue;
    if (c.kind === 'park' || (c.kind === 'monument' && c.theme === 'fountain')) {
      g.fillStyle = '#62b057'; rr(g, P(c.x - half), P(c.z - half), CITY.cell * k, CITY.cell * k, 0.08 * k); g.fill();
      g.strokeStyle = '#e6dcc4'; g.lineWidth = 0.06 * k;
      g.beginPath(); g.moveTo(P(c.x - half), P(c.z)); g.lineTo(P(c.x + half), P(c.z)); g.moveTo(P(c.x), P(c.z - half)); g.lineTo(P(c.x), P(c.z + half)); g.stroke();
      g.beginPath(); g.arc(P(c.x), P(c.z), 0.16 * k, 0, Math.PI * 2); g.stroke();
    } else {
      g.fillStyle = '#cfcabd'; rr(g, P(c.x - half), P(c.z - half), CITY.cell * k, CITY.cell * k, 0.06 * k); g.fill();
      g.strokeStyle = '#b3ada0'; g.lineWidth = 0.02 * k; g.stroke();
    }
  }
  // avenues
  const roadCol = '#5b646d';
  g.fillStyle = roadCol;
  g.fillRect(P(-CITY.aveW / 2), P(-CITY.ring), CITY.aveW * k, 2 * CITY.ring * k);
  g.fillRect(P(-CITY.ring), P(-CITY.aveW / 2), 2 * CITY.ring * k, CITY.aveW * k);
  // ring road
  g.strokeStyle = roadCol; g.lineWidth = CITY.ringW * k;
  rr(g, P(-CITY.ring), P(-CITY.ring), 2 * CITY.ring * k, 2 * CITY.ring * k, 0.7 * k); g.stroke();
  // road markings
  g.strokeStyle = '#f4f1e6'; g.lineWidth = 0.035 * k; g.setLineDash([0.18 * k, 0.16 * k]);
  rr(g, P(-CITY.ring), P(-CITY.ring), 2 * CITY.ring * k, 2 * CITY.ring * k, 0.7 * k); g.stroke();
  g.beginPath(); g.moveTo(P(0), P(-CITY.ring)); g.lineTo(P(0), P(CITY.ring)); g.moveTo(P(-CITY.ring), P(0)); g.lineTo(P(CITY.ring), P(0)); g.stroke();
  g.setLineDash([]);
  // inner railway (between the tiles and the city)
  const rw = (E - CITY.rail);
  g.strokeStyle = '#7a6248'; g.lineWidth = rw * k; rr(g, P(-E + rw / 2), P(-E + rw / 2), (2 * E - rw) * k, (2 * E - rw) * k, 0.2 * k); g.stroke();
  g.strokeStyle = '#4a3a2a'; g.lineWidth = rw * 0.8 * k; g.setLineDash([0.05 * k, 0.07 * k]); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#c9ced3'; g.lineWidth = 0.025 * k;
  for (const o of [-0.06, 0.06]) { rr(g, P(-E + rw / 2 + o), P(-E + rw / 2 + o), (2 * E - rw - 2 * o) * k, (2 * E - rw - 2 * o) * k, 0.2 * k); g.stroke(); }
  // central plaza (the dice land here)
  const c0 = P(0);
  g.beginPath(); g.arc(c0, c0, CITY.plaza * k, 0, Math.PI * 2); g.fillStyle = '#e3dccb'; g.fill();
  g.strokeStyle = 'rgba(160,140,110,.35)'; g.lineWidth = 0.02 * k;
  for (let rr2 = 0.3; rr2 < CITY.plaza; rr2 += 0.25) { g.beginPath(); g.arc(c0, c0, rr2 * k, 0, Math.PI * 2); g.stroke(); }
  for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2; g.beginPath(); g.moveTo(c0 + Math.cos(t) * 0.3 * k, c0 + Math.sin(t) * 0.3 * k); g.lineTo(c0 + Math.cos(t) * CITY.plaza * k, c0 + Math.sin(t) * CITY.plaza * k); g.stroke(); }
  g.beginPath(); g.arc(c0, c0, CITY.plaza * k, 0, Math.PI * 2); g.lineWidth = 0.06 * k; g.strokeStyle = '#b8402f'; g.stroke();
  g.fillStyle = '#b8402f'; g.font = `900 ${0.3 * k}px "Trebuchet MS", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MONOPOLY', c0, c0 - 1.07 * k);

  // ---- Tiles ----
  for (let i = 0; i < 40; i++) {
    const t = tileInfo(i), b = BOARD[i];
    g.save(); g.translate(P(t.x), P(t.z)); g.rotate(SIDE_ROT[t.side]);
    const w = t.w * k, d = t.d * k;
    g.fillStyle = TILE_BG; g.fillRect(-w / 2, -d / 2, w, d);
    g.lineWidth = 5; g.strokeStyle = TILE_LINE; g.strokeRect(-w / 2, -d / 2, w, d);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
    const name = b.name.toUpperCase();
    const font = (px, wt = 800) => `${wt} ${px}px "Trebuchet MS", "Segoe UI", sans-serif`;
    if (t.corner) {
      // the inner corner is top-left in local coordinates; text is written diagonally
      if (b.type === 'jail') {
        g.fillStyle = '#f28c1e'; g.fillRect(-w / 2, -d / 2, w * 0.66, d * 0.66);
        g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(-w / 2, -d / 2, w * 0.66, d * 0.66);
        g.save(); g.translate(-w * 0.17, -d * 0.17); g.rotate(-Math.PI / 4);
        drawIcon(g, 'police', w * 0.26); g.restore();
        g.fillStyle = INK; for (let q = 0; q < 5; q++) g.fillRect(-w * 0.46 + q * w * 0.13, -d * 0.48, 5, d * 0.62);
        g.save(); g.translate(-w * 0.17, -d * 0.17); g.rotate(-Math.PI / 4); g.font = font(w * 0.1, 900); g.fillStyle = INK; g.fillText('IN JAIL', 0, w * 0.24); g.restore();
        g.font = font(w * 0.11, 900); g.fillStyle = INK; g.fillText('VISITING', -w * 0.05, d * 0.41);
        g.save(); g.translate(w * 0.4, -d * 0.05); g.rotate(Math.PI / 2); g.fillText('JUST', 0, 0); g.restore();
      } else {
        g.save(); g.rotate(-Math.PI / 4);
        if (b.type === 'go') {
          g.font = font(w * 0.085, 800); g.fillText('COLLECT ₥200 SALARY', 0, -w * 0.32); g.fillText('AS YOU PASS', 0, -w * 0.22);
          g.font = font(w * 0.36, 900); g.lineWidth = w * 0.02; g.strokeStyle = '#7a120c'; g.strokeText('GO', 0, w * 0.04); g.fillStyle = '#d8281f'; g.fillText('GO', 0, w * 0.04);
          g.restore();
          g.fillStyle = '#d8281f'; g.beginPath();
          g.moveTo(-w * 0.42, d * 0.38); g.lineTo(-w * 0.2, d * 0.28); g.lineTo(-w * 0.2, d * 0.34); g.lineTo(w * 0.36, d * 0.34); g.lineTo(w * 0.36, d * 0.42); g.lineTo(-w * 0.2, d * 0.42); g.lineTo(-w * 0.2, d * 0.48); g.closePath(); g.fill();
        } else if (b.type === 'park') {
          g.font = font(w * 0.13, 900); g.fillText('FREE', 0, -w * 0.3); drawIcon(g, 'car', w * 0.42); g.fillStyle = INK; g.font = font(w * 0.13, 900); g.fillText('PARKING', 0, w * 0.32);
          g.restore();
        } else {
          g.font = font(w * 0.13, 900); g.fillStyle = '#d8281f'; g.fillText('GO TO', 0, -w * 0.33);
          g.save(); g.translate(0, w * 0.02); drawIcon(g, 'police', w * 0.4); g.restore();
          g.fillStyle = '#d8281f'; g.font = font(w * 0.13, 900); g.fillText('JAIL', 0, w * 0.34);
          g.restore();
        }
      }
    } else {
      const pad = w * 0.07;
      if (b.type === 'street') {
        g.fillStyle = GROUP_COLORS[b.g]; g.fillRect(-w / 2, -d / 2, w, d * 0.22);
        g.strokeRect(-w / 2, -d / 2, w, d * 0.22);
        g.fillStyle = INK;
        const f = fitText(g, name.replace('AVENUE', 'AVE.'), w - pad * 2, 3, 24);
        const y0 = -d * 0.22 + d * 0.06;
        f.lines.forEach((l, q) => g.fillText(l, 0, y0 + q * f.px * 1.1 + f.px * 0.7));
        g.font = font(w * 0.15, 900); g.fillText('₥' + b.price, 0, d * 0.4);
      } else {
        const f = fitText(g, name, w - pad * 2, 3, 22);
        f.lines.forEach((l, q) => g.fillText(l, 0, -d * 0.4 + q * f.px * 1.1 + f.px * 0.5));
        g.save(); g.translate(0, d * 0.08);
        if (b.type === 'chance') drawIcon(g, 'chance', w * 0.55, { color: CHANCE_COLORS[i] || '#f28c1e' });
        else if (b.type === 'chest') drawIcon(g, 'chest', w * 0.62);
        else if (b.type === 'rail') drawIcon(g, 'rail', w * 0.58);
        else if (b.type === 'util') drawIcon(g, i === 12 ? 'bulb' : 'tap', w * 0.6);
        else if (b.type === 'tax') drawIcon(g, i === 38 ? 'ring' : 'diamond', w * 0.55);
        g.restore();
        g.fillStyle = INK;
        if (b.price) { g.font = font(w * 0.15, 900); g.fillText('₥' + b.price, 0, d * 0.42); }
        else if (b.amount) { g.font = font(w * 0.13, 900); g.fillText('PAY ₥' + b.amount, 0, d * 0.42); }
      }
    }
    g.restore();
  }
  // outer edge of the board
  g.lineWidth = 10; g.strokeStyle = TILE_LINE; g.strokeRect(5, 5, S - 10, S - 10);
  g.strokeRect(P(-E), P(-E), 2 * E * k, 2 * E * k);
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pipTexture(v) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#dcdcd6'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
  const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v];
  g.fillStyle = v === 1 ? '#d8281f' : '#1c1c1c';
  for (const p of P) { g.beginPath(); g.arc(30 + (p % 3) * 34, 30 + Math.floor(p / 3) * 34, v === 1 ? 14 : 10, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- Main scene ----------
export function createScene(container, { onTile, sfx }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.prepend(renderer.domElement);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe6ff);
  scene.fog = new THREE.Fog(0xbfe6ff, 38, 85);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const DEF_POS = new THREE.Vector3(0, 15, 13.8);
  camera.position.copy(DEF_POS);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 7, maxDistance: 45, maxPolarAngle: 1.38, target: new THREE.Vector3(0, 0, 0.8) });

  scene.add(new THREE.HemisphereLight(0xffffff, 0x7fae6e, 0.85));
  const sun = new THREE.DirectionalLight(0xfff1d2, 1.35);
  sun.position.set(-7, 15, 9); sun.castShadow = true;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches; // lighter shadows on phones
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  // Ground and surroundings
  const ground = new THREE.Mesh(new THREE.CircleGeometry(140, 48), mat('#6fb55e', { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.37; scene.add(ground);
  const r0 = rng(11);
  scene.add(buildGround()); scene.add(buildSurroundings());
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group(); const r = r0;
    for (let q = 0; q < 5; q++) { const s = sph(1.2 + r() * 1.2, '#ffffff', q * 1.5 - 3, r() * 0.5, r() * 1.2, 1, 0.6, 1); s.material.transparent = true; s.material.opacity = 0.9; s.castShadow = false; c.add(s); }
    c.position.set((r() - 0.5) * 70, 11 + r() * 5, -20 - r() * 25); scene.add(c); clouds.push(c);
  }

  // Board
  const baseMat = mat('#4a3b2a', { roughness: 0.7 });
  const base = mesh(new THREE.BoxGeometry(L + 0.4, 0.34, L + 0.4), baseMat, 0, -0.17, 0); scene.add(base);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(L, L), new THREE.MeshStandardMaterial({ map: makeBoardTexture(), roughness: 0.8 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.002; top.receiveShadow = true; scene.add(top);

  // City
  scene.add(buildCity());

  // Dynamic group: ownership, houses, mortgages
  const dyn = { owner: [], houses: [], mort: [] };
  const dynGroup = new THREE.Group(); scene.add(dynGroup);
  const sig = new Array(40).fill('');

  // Dice
  const dieGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
  const faceVals = [3, 4, 1, 6, 2, 5];
  const dieMats = faceVals.map((v) => new THREE.MeshStandardMaterial({ map: pipTexture(v), roughness: 0.35 }));
  const dice = [0, 1].map(() => { const m = new THREE.Mesh(dieGeo, dieMats); m.castShadow = true; scene.add(m); return m; });
  const REST = [new THREE.Vector3(-0.55, 0.31, 0.15), new THREE.Vector3(0.55, 0.31, -0.2)];
  const faceUp = (v) => {
    const q = new THREE.Quaternion();
    const e = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0] }[v] || [0, 0, 0];
    return q.setFromEuler(new THREE.Euler(...e));
  };
  let diceAnim = null;
  function placeDice(vals) {
    dice.forEach((d, i) => {
      d.position.copy(REST[i]);
      d.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.7 + 0.4).multiply(faceUp(vals[i] || 1)));
    });
  }
  placeDice([1, 1]);

  // Fiqurlar
  const tokens = []; // { group, ring, cur, tgt, anim, off }
  let blockUntil = 0;
  const walkSpeed = 150;
  const tilePos = (i) => { const t = tileInfo(i); return new THREE.Vector3(t.x, 0, t.z); };
  const ringGeo = new THREE.TorusGeometry(0.5, 0.045, 8, 40);

  function ensureTokens(S) {
    while (tokens.length < S.players.length) {
      const pi = tokens.length, p = S.players[pi];
      const def = TOKENS.find((t) => t.id === p.token) || TOKENS[0];
      const group = buildToken(def.id, def.color);
      const rg = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffe14d })); rg.rotation.x = Math.PI / 2; rg.position.y = 0.05; group.add(rg);
      scene.add(group);
      const pos = tilePos(p.pos); group.position.copy(pos);
      tokens.push({ group, ring: rg, cur: p.pos, tgt: p.pos, anim: null, off: new THREE.Vector3(), tokenId: def.id, steps: 0 });
    }
    S.players.forEach((p, i) => {
      const tk = tokens[i];
      if (tk.tokenId !== p.token) { // token changed (in the lobby)
        scene.remove(tk.group);
        const def = TOKENS.find((t) => t.id === p.token) || TOKENS[0];
        tk.group = buildToken(def.id, def.color); tk.group.add(tk.ring); scene.add(tk.group); tk.tokenId = def.id;
        tk.group.position.copy(tilePos(tk.cur));
      }
    });
  }

  function syncTiles(S) {
    for (let i = 0; i < 40; i++) {
      const pr = S.props[i];
      const key = pr ? `${pr.o}|${pr.h}|${pr.m}|${S.players[pr.o]?.token}` : '';
      if (sig[i] === key) continue;
      sig[i] = key;
      for (const arr of [dyn.owner, dyn.houses, dyn.mort]) { if (arr[i]) { dynGroup.remove(arr[i]); arr[i] = null; } }
      if (!pr) continue;
      const t = tileInfo(i), b = BOARD[i];
      const [nx, nz] = t.n; const tx = -nz, tz = nx;
      const horiz = t.side === 'bottom' || t.side === 'top';
      const colorHex = (TOKENS.find((k) => k.id === S.players[pr.o].token) || TOKENS[0]).color;
      // owner strip (on the outer edge of the tile)
      const bar = box(horiz ? t.w - 0.08 : 0.24, 0.06, horiz ? 0.24 : t.w - 0.08, colorHex, t.x - nx * (t.d / 2 - 0.13), 0.035, t.z - nz * (t.d / 2 - 0.13));
      bar.material.emissive = new THREE.Color(colorHex).multiplyScalar(0.35); // keep it bright in shadow
      bar.castShadow = false; dynGroup.add(bar); dyn.owner[i] = bar;
      if (pr.h > 0) {
        const g = new THREE.Group();
        const bandC = t.d / 2 - 0.18;
        if (pr.h === 5) { const h = buildHouse(true); h.position.set(t.x + nx * bandC, 0, t.z + nz * bandC); if (!horiz) h.rotation.y = Math.PI / 2; g.add(h); }
        else for (let q = 0; q < pr.h; q++) {
          const off = (q - (pr.h - 1) / 2) * 0.21;
          const h = buildHouse(false); h.position.set(t.x + nx * bandC + tx * off, 0, t.z + nz * bandC + tz * off); g.add(h);
        }
        dynGroup.add(g); dyn.houses[i] = g;
      }
      if (pr.m) {
        const ov = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? t.w : t.d, horiz ? t.d : t.w), new THREE.MeshBasicMaterial({ color: 0x20262b, transparent: true, opacity: 0.62 }));
        ov.rotation.x = -Math.PI / 2; ov.position.set(t.x, 0.02, t.z); dynGroup.add(ov); dyn.mort[i] = ov;
      }
    }
  }

  let lastS = null;
  function sync(S) {
    lastS = S;
    ensureTokens(S); syncTiles(S);
    S.players.forEach((p, i) => { tokens[i].tgt = p.pos; tokens[i].group.visible = !p.out; });
  }

  function rollDice(vals) {
    const now = performance.now();
    diceAnim = {
      t0: now, dur: 1000, vals,
      start: dice.map((_, i) => new THREE.Vector3(i ? 4.2 : -4.2, 3.2, 5.5 + i)),
      axis: dice.map(() => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()),
      spin: dice.map(() => 10 + Math.random() * 6),
      fin: dice.map((_, i) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28).multiply(faceUp(vals[i]))),
      landed: false,
    };
    blockUntil = now + 1050;
  }

  // Tell clicks apart from drags
  let down = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; }
    down = null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, p)) { const i = tileAt(p.x, p.z); if (i >= 0) onTile(i); }
  });

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.zoom = 1; camera.updateProjectionMatrix();
    if (!userMoved) fitCamera();
  }
  // Fit the board to both width and height (portrait and landscape)
  function fitCamera() {
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect;
    const dist = Math.max(6.4 / tv, 7.0 / th);
    controls.target.set(0, 0, 0.8);
    camera.position.copy(controls.target).addScaledVector(DEF_POS.clone().normalize(), dist);
    controls.update();
  }
  let userMoved = false;
  controls.addEventListener('start', () => { userMoved = true; });
  new ResizeObserver(resize).observe(container); resize();

  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const tmpQ = new THREE.Quaternion();
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    controls.update();
    clouds.forEach((c, i) => { c.position.x += dt * (0.25 + i * 0.03); if (c.position.x > 45) c.position.x = -45; });

    // Dice animation
    if (diceAnim) {
      const t = Math.min(1, (now - diceAnim.t0) / diceAnim.dur);
      dice.forEach((d, i) => {
        const u = ease(Math.min(1, t * 1.05));
        d.position.lerpVectors(diceAnim.start[i], REST[i], u);
        d.position.y = REST[i].y + Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 2.2;
        const ang = diceAnim.spin[i] * (1 - t) * (1 - t);
        d.quaternion.copy(diceAnim.fin[i]).premultiply(tmpQ.setFromAxisAngle(diceAnim.axis[i], ang));
      });
      if (t >= 1) { dice.forEach((d, i) => { d.position.copy(REST[i]); d.quaternion.copy(diceAnim.fin[i]); }); diceAnim = null; }
    }

    // Fiqurlar
    const slots = {};
    tokens.forEach((tk, i) => {
      if (!tk.group.visible) return;
      if (!tk.anim && tk.cur !== tk.tgt && now >= blockUntil) {
        const fwd = (tk.tgt - tk.cur + 40) % 40;
        const next = fwd <= 12 ? (tk.cur + 1) % 40 : tk.tgt;
        tk.anim = { from: tilePos(tk.cur), to: tilePos(next), t0: now, dur: fwd <= 12 ? walkSpeed : 420, hop: fwd <= 12 ? 0.45 : 1.6, next };
      }
      if (tk.anim) {
        const a = tk.anim, t = Math.min(1, (now - a.t0) / a.dur);
        tk.group.position.lerpVectors(a.from, a.to, t);
        tk.group.position.x += tk.off.x; tk.group.position.z += tk.off.z;
        tk.group.position.y = Math.sin(t * Math.PI) * a.hop;
        if (t >= 1) {
          tk.cur = a.next; tk.anim = null; tk.group.position.y = 0;
          if (tk.cur === tk.tgt) sfx.place(); else sfx.step(tk.steps++);
        }
      }
      const at = tk.anim ? tk.anim.next : tk.cur;
      (slots[at] = slots[at] || []).push(i);
    });
    for (const [tile, list] of Object.entries(slots)) {
      list.forEach((pi, k) => {
        const tk = tokens[pi];
        const n = list.length, ang = (k / n) * Math.PI * 2 + 0.6, rad = n === 1 ? 0 : 0.34;
        let ox = Math.cos(ang) * rad, oz = Math.sin(ang) * rad;
        if (+tile === 10 && lastS?.players[pi]?.jail) { ox = -0.35 + k * 0.1; oz = -0.35 + k * 0.1; }
        tk.off.x += (ox - tk.off.x) * 0.15; tk.off.z += (oz - tk.off.z) * 0.15;
      });
    }
    tokens.forEach((tk, i) => {
      if (!tk.group.visible) return;
      if (!tk.anim) { const base = tilePos(tk.cur); tk.group.position.set(base.x + tk.off.x, 0, base.z + tk.off.z); }
      const isTurn = lastS && lastS.phase === 'play' && lastS.turn === i;
      tk.ring.visible = !!isTurn;
      if (isTurn) { tk.ring.scale.setScalar(1 + Math.sin(now / 250) * 0.08); tk.group.rotation.y += dt * 0.8; }
      else tk.group.rotation.y *= 0.9;
    });
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    sync, rollDice, setDice: placeDice,
    resetView() { userMoved = false; fitCamera(); },
    topView() { userMoved = true; const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect; const d = Math.max(6.6 / tv, 6.6 / th); controls.target.set(0, 0, 0); camera.position.set(0, d, 0.01); controls.update(); },
    get busy() { return !!diceAnim || tokens.some((t) => t.anim || t.cur !== t.tgt); },
  };
}
