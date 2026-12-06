// Detailed 3D models: tokens, houses/hotels and the city. Everything is built in code (no model or image files).
// To keep phones fast, parts that share a material are merged into a single mesh.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Materials (shared so that merging works) ----------
const matCache = new Map();
export function M(color, o = {}) {
  const { map, ...rest } = o;
  const key = color + (map ? map.uuid : '') + JSON.stringify(rest);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o }));
  return matCache.get(key);
}
export const shade = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k < 0 ? 0x000000 : 0xffffff), Math.abs(k)).getHexString();

function add(g, geo, material, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
  g.add(m); return m;
}

// Merges every mesh in a group by material
export function mergeGroup(group, { cast = true, receive = true } = {}) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const buckets = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.clearGroups();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const k = o.material.uuid;
    if (!buckets.has(k)) buckets.set(k, { mat: o.material, geos: [] });
    buckets.get(k).geos.push(g);
  });
  const out = new THREE.Group();
  for (const { mat, geos } of buckets.values()) {
    const m = new THREE.Mesh(mergeGeometries(geos, false), mat);
    m.castShadow = cast; m.receiveShadow = receive; out.add(m);
  }
  return out;
}

// ---------- Tokens (in the player color) ----------
function tokenParts(id, color) {
  const g = new THREE.Group();
  const main = M(color, { roughness: 0.32, metalness: 0.12 });
  const dark = M(shade(color, -0.45), { roughness: 0.4, metalness: 0.1 });
  const light = M(shade(color, 0.55), { roughness: 0.4 });
  const white = M('#f6f6f2', { roughness: 0.35 });
  const black = M('#16161c', { roughness: 0.25 });
  const glass = M('#cfefff', { roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.7 });
  const silver = M('#d9dde2', { roughness: 0.25, metalness: 0.6 });

  switch (id) {
    case 'hat': {
      const brim = [V2(0, 0), V2(0.33, 0), V2(0.37, 0.025), V2(0.38, 0.055), V2(0.35, 0.05), V2(0.3, 0.035), V2(0, 0.035)];
      add(g, new THREE.LatheGeometry(brim, 40), main, [0, 0, 0], [0, 0, 0], [1, 1, 0.86]);
      const crown = [V2(0, 0.03), V2(0.2, 0.03), V2(0.188, 0.2), V2(0.19, 0.4), V2(0.208, 0.52), V2(0.2, 0.545), V2(0, 0.545)];
      add(g, new THREE.LatheGeometry(crown, 36), main, [0, 0, 0], [0, 0, 0], [1, 1, 0.9]);
      add(g, new THREE.CylinderGeometry(0.193, 0.2, 0.085, 36, 1, true), light, [0, 0.085, 0], [0, 0, 0], [1.02, 1, 0.92]);
      add(g, new THREE.BoxGeometry(0.07, 0.06, 0.03), light, [0.12, 0.085, 0.16], [0, 0.6, 0]);
      break;
    }
    case 'car': {
      const s = new THREE.Shape();
      s.moveTo(-0.38, 0.09); s.lineTo(0.3, 0.09); s.quadraticCurveTo(0.44, 0.1, 0.43, 0.15); s.quadraticCurveTo(0.4, 0.19, 0.3, 0.19);
      s.lineTo(0.06, 0.2); s.lineTo(-0.02, 0.27); s.quadraticCurveTo(-0.12, 0.3, -0.2, 0.27); s.lineTo(-0.34, 0.22); s.quadraticCurveTo(-0.41, 0.17, -0.38, 0.09);
      const body = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 });
      body.translate(0, 0, -0.1);
      add(g, body, main);
      add(g, new THREE.BoxGeometry(0.16, 0.04, 0.16), black, [-0.07, 0.24, 0]);           // oturacaq
      add(g, new THREE.TorusGeometry(0.045, 0.01, 6, 16), black, [0.03, 0.27, 0], [0, Math.PI / 2, 0.5]); // steering wheel
      add(g, new THREE.BoxGeometry(0.01, 0.07, 0.17), glass, [0.08, 0.255, 0], [0, 0, -0.5]); // windshield
      add(g, new THREE.BoxGeometry(0.03, 0.06, 0.18), dark, [0.44, 0.14, 0]);              // radiator
      for (const z of [0.142, -0.142]) add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.01, 20), white, [-0.12, 0.17, z], [Math.PI / 2, 0, 0]); // number roundel
      add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.3, 8), silver, [-0.05, 0.1, 0.15], [0, 0, Math.PI / 2]); // egzoz
      for (const [x, z] of [[0.26, 0.17], [0.26, -0.17], [-0.25, 0.17], [-0.25, -0.17]]) {
        add(g, new THREE.TorusGeometry(0.075, 0.035, 10, 20), black, [x, 0.11, z]);
        add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), silver, [x, 0.11, z], [Math.PI / 2, 0, 0]);
      }
      break;
    }
    case 'cat': {
      for (const x of [-0.1, 0.1]) add(g, new THREE.SphereGeometry(0.13, 18, 12), main, [x, 0.12, -0.05], [0, 0, 0], [1, 0.9, 1.15]);
      add(g, new THREE.SphereGeometry(0.17, 20, 14), main, [0, 0.25, 0], [0, 0, 0], [1, 1.3, 0.95]);
      add(g, new THREE.SphereGeometry(0.11, 16, 12), light, [0, 0.28, 0.1], [0, 0, 0], [1, 1.3, 0.7]);
      for (const x of [-0.06, 0.06]) {
        add(g, new THREE.CapsuleGeometry(0.04, 0.16, 4, 10), main, [x, 0.11, 0.12]);
        add(g, new THREE.SphereGeometry(0.05, 12, 8), light, [x, 0.03, 0.15], [0, 0, 0], [1, 0.6, 1.2]);
      }
      add(g, new THREE.SphereGeometry(0.14, 22, 16), main, [0, 0.52, 0.05], [0, 0, 0], [1.05, 0.95, 0.95]);
      for (const x of [-0.035, 0.035]) add(g, new THREE.SphereGeometry(0.055, 12, 10), light, [x, 0.485, 0.165]);
      add(g, new THREE.SphereGeometry(0.02, 10, 8), M('#f07a9a'), [0, 0.515, 0.215]);
      for (const x of [-0.055, 0.055]) add(g, new THREE.SphereGeometry(0.026, 10, 8), black, [x, 0.555, 0.168]);
      for (const sx of [-1, 1]) {
        add(g, new THREE.ConeGeometry(0.06, 0.12, 6), main, [sx * 0.08, 0.65, 0.03], [0, 0, -sx * 0.25]);
        add(g, new THREE.ConeGeometry(0.032, 0.075, 6), light, [sx * 0.078, 0.64, 0.055], [0, 0, -sx * 0.25]);
        for (const dy of [0, 0.02]) add(g, new THREE.CylinderGeometry(0.0045, 0.0045, 0.15, 4), white, [sx * 0.1, 0.48 + dy, 0.19], [0, 0, Math.PI / 2 + sx * (0.08 - dy * 6)]);
      }
      const tail = new THREE.CatmullRomCurve3([V3(0, 0.08, -0.17), V3(0.15, 0.05, -0.18), V3(0.23, 0.04, -0.02), V3(0.18, 0.04, 0.13)]);
      add(g, new THREE.TubeGeometry(tail, 24, 0.032, 8, false), main);
      add(g, new THREE.SphereGeometry(0.032, 8, 6), main, [0.18, 0.04, 0.13]);
      break;
    }
    case 'dog': {
      add(g, new THREE.CapsuleGeometry(0.12, 0.26, 6, 14), main, [0, 0.25, 0], [Math.PI / 2, 0, 0]);
      for (const x of [-0.075, 0.075]) for (const z of [-0.13, 0.13]) add(g, new THREE.CapsuleGeometry(0.045, 0.08, 4, 8), main, [x, 0.09, z]);
      add(g, new THREE.SphereGeometry(0.1, 16, 12), main, [0, 0.27, 0.16]);
      add(g, new THREE.SphereGeometry(0.1, 18, 14), main, [0, 0.43, 0.21], [0, 0, 0], [1, 1.05, 1.25]);
      add(g, new THREE.BoxGeometry(0.11, 0.085, 0.13), main, [0, 0.4, 0.33]);
      add(g, new THREE.ConeGeometry(0.05, 0.1, 8), light, [0, 0.33, 0.34], [Math.PI, 0, 0]);
      add(g, new THREE.SphereGeometry(0.026, 10, 8), black, [0, 0.42, 0.4]);
      for (const x of [-0.045, 0.045]) add(g, new THREE.SphereGeometry(0.019, 8, 6), black, [x, 0.465, 0.3]);
      for (const x of [-0.055, 0.055]) add(g, new THREE.ConeGeometry(0.04, 0.12, 8), main, [x, 0.55, 0.18], [0, 0, -x * 3]);
      add(g, new THREE.ConeGeometry(0.035, 0.15, 8), main, [0, 0.41, -0.23], [-0.5, 0, 0]);
      add(g, new THREE.TorusGeometry(0.085, 0.018, 8, 22), white, [0, 0.35, 0.2], [Math.PI / 2 - 0.4, 0, 0]);
      break;
    }
    case 'boot': {
      const s = new THREE.Shape();
      s.moveTo(-0.21, 0.04); s.lineTo(0.27, 0.04); s.quadraticCurveTo(0.36, 0.05, 0.34, 0.11); s.quadraticCurveTo(0.3, 0.16, 0.13, 0.17);
      s.lineTo(0.04, 0.21); s.lineTo(0.02, 0.52); s.lineTo(-0.2, 0.53); s.quadraticCurveTo(-0.23, 0.3, -0.21, 0.04);
      const boot = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3, curveSegments: 10 });
      boot.translate(0, 0, -0.08);
      add(g, boot, main);
      add(g, new THREE.BoxGeometry(0.6, 0.04, 0.24), black, [0.05, 0.02, 0]);
      add(g, new THREE.BoxGeometry(0.15, 0.06, 0.22), black, [-0.13, 0.05, 0]);
      add(g, new THREE.BoxGeometry(0.26, 0.04, 0.23), light, [-0.09, 0.545, 0]);
      for (let i = 0; i < 5; i++) add(g, new THREE.BoxGeometry(0.02, 0.014, 0.17), white, [0.04 + i * 0.004, 0.25 + i * 0.06, 0], [0, 0, (i % 2 ? 0.25 : -0.25)]);
      break;
    }
    case 'ship': {
      const s = new THREE.Shape();
      s.moveTo(-0.4, -0.12); s.lineTo(0.22, -0.12); s.quadraticCurveTo(0.4, -0.08, 0.46, 0); s.quadraticCurveTo(0.4, 0.08, 0.22, 0.12); s.lineTo(-0.4, 0.12); s.quadraticCurveTo(-0.45, 0, -0.4, -0.12);
      const hull = new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 10 });
      hull.rotateX(-Math.PI / 2);
      add(g, hull, main, [0, 0.015, 0]);
      const deck = new THREE.ShapeGeometry(s, 10); deck.rotateX(-Math.PI / 2);
      add(g, deck, light, [0, 0.142, 0], [0, 0, 0], [0.95, 1, 0.9]);
      add(g, new THREE.BoxGeometry(0.24, 0.1, 0.15), main, [-0.02, 0.19, 0]);
      add(g, new THREE.BoxGeometry(0.12, 0.08, 0.12), light, [0.03, 0.28, 0]);
      for (const x of [0.02, 0.05, 0.08]) add(g, new THREE.BoxGeometry(0.015, 0.015, 0.121), black, [x - 0.02, 0.3, 0]);
      for (const [x, h] of [[-0.1, 0.16], [-0.17, 0.14]]) add(g, new THREE.CylinderGeometry(0.035, 0.04, h, 12), dark, [x, 0.24 + h / 2 - 0.05, 0], [0, 0, 0.2]);
      add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), black, [0.06, 0.43, 0]);
      add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), black, [0.06, 0.5, 0], [Math.PI / 2, 0, 0]);
      for (const [x, dir] of [[0.24, 1], [-0.28, -1]]) {
        add(g, new THREE.CylinderGeometry(0.055, 0.06, 0.045, 14), dark, [x, 0.165, 0]);
        for (const z of [-0.016, 0.016]) add(g, new THREE.CylinderGeometry(0.009, 0.009, 0.15, 6), black, [x + dir * 0.08, 0.17, z], [0, 0, Math.PI / 2]);
      }
      break;
    }
    case 'thimble': {
      const prof = [V2(0.255, 0), V2(0.262, 0.03), V2(0.24, 0.065), V2(0.225, 0.1), V2(0.214, 0.42), V2(0.2, 0.48), V2(0.16, 0.52), V2(0.08, 0.545), V2(0, 0.552)];
      add(g, new THREE.LatheGeometry(prof, 40), main);
      add(g, new THREE.TorusGeometry(0.245, 0.02, 8, 40), light, [0, 0.06, 0], [Math.PI / 2, 0, 0]);
      const dot = new THREE.SphereGeometry(0.014, 6, 4);
      for (let row = 0; row < 6; row++) {
        const y = 0.14 + row * 0.055, r = 0.224 - row * 0.002;
        for (let a = 0; a < 18; a++) { const t = (a + (row % 2) * 0.5) / 18 * Math.PI * 2; add(g, dot, dark, [Math.cos(t) * r, y, Math.sin(t) * r]); }
      }
      for (let a = 0; a < 10; a++) { const t = a / 10 * Math.PI * 2; add(g, dot, dark, [Math.cos(t) * 0.12, 0.522, Math.sin(t) * 0.12]); }
      break;
    }
    case 'wheelbarrow': {
      const wall = (w, h, p, r) => add(g, new THREE.BoxGeometry(w, h, 0.02), main, p, r);
      add(g, new THREE.BoxGeometry(0.38, 0.025, 0.26), main, [0, 0.27, 0]);
      wall(0.46, 0.15, [0, 0.34, 0.14], [0.25, 0, 0]); wall(0.46, 0.15, [0, 0.34, -0.14], [-0.25, 0, 0]);
      add(g, new THREE.BoxGeometry(0.02, 0.15, 0.32), main, [0.22, 0.34, 0], [0, 0, -0.35]);
      add(g, new THREE.BoxGeometry(0.02, 0.15, 0.32), main, [-0.2, 0.34, 0], [0, 0, 0.2]);
      add(g, new THREE.TorusGeometry(0.095, 0.035, 10, 22), black, [0.32, 0.13, 0]);
      add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), silver, [0.32, 0.13, 0], [Math.PI / 2, 0, 0]);
      for (const z of [-0.1, 0.1]) {
        add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8), dark, [-0.02, 0.26, z], [0, 0, Math.PI / 2 + 0.28]);
        add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.2, 8), dark, [-0.12, 0.13, z], [0, 0, 0.15]);
        add(g, new THREE.CylinderGeometry(0.024, 0.024, 0.09, 8), black, [-0.42, 0.38, z], [0, 0, Math.PI / 2 + 0.28]);
      }
      break;
    }
    default: add(g, new THREE.SphereGeometry(0.25, 20, 14), main, [0, 0.3, 0]);
  }
  return g;
}

const TOKEN_SCALE = { hat: 1.05, car: 1.0, cat: 1.08, dog: 1.08, boot: 1.05, ship: 0.95, thimble: 1.0, wheelbarrow: 1.0 };

export function buildToken(id, color) {
  const root = new THREE.Group();
  const baseProf = [V2(0, 0), V2(0.35, 0), V2(0.375, 0.015), V2(0.38, 0.045), V2(0.36, 0.065), V2(0, 0.065)];
  add(root, new THREE.LatheGeometry(baseProf, 40), M(shade(color, -0.25), { roughness: 0.3, metalness: 0.15 }));
  add(root, new THREE.TorusGeometry(0.33, 0.012, 6, 40), M(shade(color, 0.6)), [0, 0.066, 0], [Math.PI / 2, 0, 0]);
  const body = tokenParts(id, color);
  body.position.y = 0.065;
  body.scale.setScalar(TOKEN_SCALE[id] || 1);
  if (['car', 'boot', 'ship', 'wheelbarrow'].includes(id)) body.rotation.y = 0.35; // side view
  else body.rotation.y = -0.25;                                                     // face the camera
  root.add(body);
  const merged = mergeGroup(root);
  merged.scale.setScalar(0.95);
  return merged;
}

// ---------- Houses and hotels ----------
function prism(w, h, len) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g;
}
export function buildHouse(hotel) {
  const g = new THREE.Group();
  const win = M('#fff3b0', { roughness: 0.3, emissive: '#5a4a10' });
  const doorM = M('#5a3a1e');
  if (hotel) {
    const wall = M('#d8281f'), roof = M('#8f1710');
    add(g, new THREE.BoxGeometry(0.44, 0.2, 0.17), wall, [0, 0.1, 0]);
    add(g, prism(0.2, 0.08, 0.46), roof, [0, 0.2, 0], [0, Math.PI / 2, 0]);
    add(g, new THREE.BoxGeometry(0.05, 0.08, 0.01), doorM, [0, 0.04, 0.086]);
    for (const y of [0.07, 0.145]) for (const x of [-0.16, -0.08, 0.08, 0.16]) add(g, new THREE.BoxGeometry(0.04, 0.035, 0.01), win, [x, y, 0.086]);
    for (const x of [-0.16, -0.08, 0, 0.08, 0.16]) add(g, new THREE.BoxGeometry(0.04, 0.035, 0.01), win, [x, 0.145, -0.086]);
    add(g, new THREE.BoxGeometry(0.12, 0.02, 0.012), M('#ffffff'), [0, 0.105, 0.087]);
  } else {
    const wall = M('#2fa14a'), roof = M('#1b6b31');
    add(g, new THREE.BoxGeometry(0.16, 0.11, 0.16), wall, [0, 0.055, 0]);
    add(g, prism(0.19, 0.085, 0.18), roof, [0, 0.11, 0]);
    add(g, new THREE.BoxGeometry(0.03, 0.06, 0.008), doorM, [0.03, 0.03, 0.081]);
    add(g, new THREE.BoxGeometry(0.035, 0.03, 0.008), win, [-0.035, 0.065, 0.081]);
    for (const x of [-0.081, 0.081]) add(g, new THREE.BoxGeometry(0.008, 0.03, 0.035), win, [x, 0.065, 0]);
    add(g, new THREE.BoxGeometry(0.03, 0.07, 0.03), M('#8a3a26'), [0.045, 0.16, -0.04]);
  }
  return mergeGroup(g);
}

// ---------- City ----------
// Each color group gets a district in its color, landmarks sit in the corners, and the park and dice plaza are in the middle.
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const CITY = { ring: 3.95, ringW: 0.5, aveW: 0.5, plaza: 1.35, rail: 4.22, inner: 4.5, cell: 0.78 };
const SLOTS = [0.68, 1.5, 2.32, 3.14];
const LANDMARK = { '1,1': 'stadium', '-1,1': 'ferris', '-1,-1': 'helitower', '1,-1': 'poolhotel' };
const MONUMENT = { '1,1': 'whitecyl', '-1,1': 'fountain', '-1,-1': 'gov', '1,-1': 'helipad' };

// Cell layout (used by both the 3D city and the board texture)
export function cityLayout() {
  const cells = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const a of SLOTS) for (const b of SLOTS) {
    const x = sx * a, z = sz * b, q = `${sx},${sz}`;
    let kind, theme = null;
    if (a <= 1.5 && b <= 1.5) {
      if (a === 0.68 && b === 0.68) kind = 'plaza';
      else if (a === 1.5 && b === 1.5) { kind = 'monument'; theme = MONUMENT[q]; }
      else kind = 'park';
    } else if (a === 3.14 && b === 3.14) { kind = 'landmark'; theme = LANDMARK[q]; }
    else {
      kind = 'district';
      const zSide = b >= a;
      if (zSide) theme = sz > 0 ? (sx > 0 ? 'brown' : 'lblue') : (sx < 0 ? 'red' : 'yellow');
      else theme = sx < 0 ? (sz > 0 ? 'pink' : 'orange') : (sz < 0 ? 'green' : 'dblue');
    }
    cells.push({ x, z, kind, theme });
  }
  return cells;
}

// Height cap: buildings on the far side stay low so they do not hide the tiles
const capAt = (x, z) => (0.7 + 0.9 * Math.min(1, Math.max(0, (z + 3.2) / 6.4))) * (Math.abs(x) > 2.8 ? 0.85 : 1);

const texCache = new Map();
function facadeTexture(kind, tint) {
  const key = kind + tint;
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = tint; g.fillRect(0, 0, 64, 64);
  if (kind === 'glass') {
    const gr = g.createLinearGradient(0, 0, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(0,30,60,.25)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(15,35,60,.5)'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64); for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 3);
  } else {
    g.fillStyle = 'rgba(30,55,85,.82)';
    for (let y = 8; y < 64; y += 32) for (let x = 8; x < 64; x += 32) g.fillRect(x, y, 16, 18);
    g.fillStyle = 'rgba(255,255,255,.4)';
    for (let y = 8; y < 64; y += 32) for (let x = 8; x < 64; x += 32) g.fillRect(x, y, 16, 4);
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t); return t;
}
const facadeMat = (color, kind = 'win') => M('#ffffff', { map: facadeTexture(kind, color), roughness: kind === 'glass' ? 0.15 : 0.6, metalness: kind === 'glass' ? 0.25 : 0.05 });

function facadeBox(w, h, d, per = 3) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = sizes[f];
    const nu = Math.max(1, Math.round(su * per)), nv = Math.max(1, Math.round(sv * per));
    for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * nu, uv.getY(i) * nv); }
  }
  return geo;
}
function facadeCyl(r, h, per = 3, seg = 20) {
  const geo = new THREE.CylinderGeometry(r, r, h, seg, 1, false);
  const uv = geo.attributes.uv, side = (seg + 1) * 2;
  const nu = Math.max(2, Math.round(Math.PI * 2 * r * per)), nv = Math.max(1, Math.round(h * per));
  for (let i = 0; i < side; i++) uv.setXY(i, uv.getX(i) * nu, uv.getY(i) * nv);
  return geo;
}
function prismGeo(w, h, len) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g;
}

// ---- Building blocks ----
function block(g, x, z, w, d, h, color, { kind = 'win', roof = '#7d858c', y = 0, r = null } = {}) {
  add(g, facadeBox(w, h, d, kind === 'glass' ? 4 : 3), facadeMat(color, kind), [x, y + h / 2, z]);
  add(g, new THREE.BoxGeometry(w + 0.04, 0.035, d + 0.04), M(roof), [x, y + h + 0.017, z]);
  if (r) {
    if (r() > 0.45) add(g, new THREE.BoxGeometry(w * 0.32, 0.07, d * 0.26), M('#9aa1a8'), [x - w * 0.16, y + h + 0.07, z + d * 0.16]);
    if (r() > 0.65) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5), M('#9aa3ab', { metalness: 0.5 }), [x + w * 0.25, y + h + 0.13, z]);
  }
  return y + h + 0.035;
}
function cylTower(g, x, z, rad, h, color, { kind = 'glass', disc = null, dome = null } = {}) {
  add(g, facadeCyl(rad, h, kind === 'glass' ? 4 : 3), facadeMat(color, kind), [x, h / 2, z]);
  add(g, new THREE.CylinderGeometry(rad + 0.015, rad + 0.015, 0.03, 20), M('#e8edf2'), [x, h + 0.015, z]);
  if (disc) {
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), M('#9aa3ab'), [x, h + 0.08, z]);
    add(g, new THREE.CylinderGeometry(rad * 1.45, rad * 1.2, 0.05, 24), M(disc, { roughness: 0.35 }), [x, h + 0.15, z]);
    add(g, new THREE.CylinderGeometry(rad * 0.6, rad * 0.9, 0.06, 18), M(shade(disc, 0.3), { roughness: 0.35 }), [x, h + 0.2, z]);
  }
  if (dome) add(g, new THREE.SphereGeometry(rad, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(dome, { roughness: 0.3, metalness: 0.2 }), [x, h + 0.03, z]);
}
function glassTower(g, x, z, w, d, h, tint, crownColor) {
  let y = 0; const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const th = h / tiers * (i === 0 ? 1.25 : 0.88);
    add(g, facadeBox(w, th, d, 4), facadeMat(tint, 'glass'), [x, y + th / 2, z]);
    add(g, new THREE.BoxGeometry(w + 0.03, 0.025, d + 0.03), M('#eef2f4'), [x, y + th + 0.012, z]);
    y += th + 0.025; w *= 0.78; d *= 0.78;
  }
  const c = add(g, new THREE.ConeGeometry(Math.max(w, d) * 0.72, Math.max(w, d) * 0.9, 4), M(crownColor, { roughness: 0.3, metalness: 0.2 }), [x, y + Math.max(w, d) * 0.45, z]);
  c.rotation.y = Math.PI / 4;
}
function roundTree(g, x, z, s, r) {
  add(g, new THREE.CylinderGeometry(0.035 * s, 0.05 * s, 0.26 * s, 6), M('#7a5230'), [x, 0.13 * s, z]);
  const leaf = M(r() > 0.5 ? '#3f9e47' : '#4fb352', { flatShading: true, roughness: 0.8 });
  add(g, new THREE.IcosahedronGeometry(0.2 * s, 1), leaf, [x, 0.36 * s, z]);
  add(g, new THREE.IcosahedronGeometry(0.14 * s, 1), leaf, [x + 0.1 * s, 0.3 * s, z + 0.05 * s]);
  add(g, new THREE.IcosahedronGeometry(0.13 * s, 1), leaf, [x - 0.08 * s, 0.46 * s, z - 0.04 * s]);
}
function pineTree(g, x, z, s) {
  add(g, new THREE.CylinderGeometry(0.03 * s, 0.045 * s, 0.18 * s, 6), M('#6b4526'), [x, 0.09 * s, z]);
  const leaf = M('#2a7d3e', { flatShading: true, roughness: 0.8 });
  add(g, new THREE.ConeGeometry(0.22 * s, 0.34 * s, 8), leaf, [x, 0.3 * s, z]);
  add(g, new THREE.ConeGeometry(0.17 * s, 0.28 * s, 8), leaf, [x, 0.46 * s, z]);
  add(g, new THREE.ConeGeometry(0.11 * s, 0.22 * s, 8), leaf, [x, 0.6 * s, z]);
}
function bush(g, x, z, s) {
  add(g, new THREE.IcosahedronGeometry(0.09 * s, 1), M('#3e9a3f', { flatShading: true, roughness: 0.85 }), [x, 0.06 * s, z], [0, 0, 0], [1.3, 0.8, 1]);
}
const tree = (g, x, z, s, r) => (r() > 0.4 ? roundTree(g, x, z, s, r) : pineTree(g, x, z, s));
function pitchedHouse(g, x, z, w, d, h, wall, roof, rotY = 0) {
  const grp = new THREE.Group();
  add(grp, new THREE.BoxGeometry(w, h, d), M(wall, { roughness: 0.8 }), [0, h / 2, 0]);
  add(grp, prismGeo(d + 0.05, h * 0.6, w + 0.04), M(roof, { roughness: 0.7 }), [0, h, 0], [0, Math.PI / 2, 0]);
  add(grp, new THREE.BoxGeometry(0.045, 0.08, 0.01), M('#5a3a1e'), [0, 0.04, d / 2 + 0.005]);
  for (const dx of [-w * 0.3, w * 0.3]) add(grp, new THREE.BoxGeometry(0.04, 0.04, 0.01), M('#cfe6f5', { roughness: 0.2 }), [dx, h * 0.6, d / 2 + 0.005]);
  grp.position.set(x, 0, z); grp.rotation.y = rotY; g.add(grp);
}

// ---- Color districts ----
const THEMES = {
  red(g, x, z, cap, r) {
    if (r() < 0.6) {
      cylTower(g, x - 0.15, z - 0.1, 0.15, cap * (0.72 + 0.25 * r()), '#e05a4f', { disc: '#d8281f' });
      cylTower(g, x + 0.17, z + 0.14, 0.12, cap * (0.5 + 0.2 * r()), '#e8786e', { disc: '#c21f16' });
    } else {
      const y = block(g, x, z, 0.56, 0.5, cap * 0.55, '#d8574a', { roof: '#9c2a20', r });
      block(g, x + 0.06, z - 0.05, 0.34, 0.3, cap * 0.3, '#e0483d', { kind: 'glass', roof: '#9c2a20', y });
    }
    bush(g, x + 0.28, z - 0.28, 0.9);
  },
  orange(g, x, z, cap, r) {
    const y1 = block(g, x - 0.17, z, 0.36, 0.6, cap * (0.35 + 0.3 * r()), '#f28c1e', { roof: '#c96a10', r });
    add(g, new THREE.BoxGeometry(0.2, 0.05, 0.3), M('#4fae4a', { roughness: 0.9 }), [x - 0.17, y1 + 0.025, z - 0.05]);
    const y2 = block(g, x + 0.2, z + 0.08, 0.32, 0.46, cap * (0.3 + 0.3 * r()), '#f5a54a', { roof: '#c96a10' });
    block(g, x + 0.2, z + 0.08, 0.2, 0.28, 0.12, '#f28c1e', { roof: '#c96a10', y: y2 });
    if (r() > 0.5) tree(g, x + 0.24, z - 0.28, 0.8, r);
  },
  yellow(g, x, z, cap, r) {
    block(g, x, z - 0.14, 0.62, 0.3, Math.min(cap, 0.42 + 0.2 * r()), '#f5d21b', { roof: '#c9a40e', r });
    add(g, new THREE.BoxGeometry(0.46, 0.016, 0.26), M('#f2f2ec'), [x, 0.008, z + 0.2]);
    add(g, new THREE.BoxGeometry(0.4, 0.018, 0.2), M('#4fc4ee', { roughness: 0.1, metalness: 0.1 }), [x, 0.012, z + 0.2]);
    for (const dx of [-0.26, 0.26]) {
      add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.1, 4), M('#ffffff'), [x + dx, 0.05, z + 0.3]);
      add(g, new THREE.ConeGeometry(0.06, 0.035, 8), M(dx < 0 ? '#e0489a' : '#2fb6c9'), [x + dx, 0.11, z + 0.3]);
    }
    roundTree(g, x + 0.3, z - 0.32, 0.6, r);
  },
  green(g, x, z, cap, r) {
    glassTower(g, x - 0.06, z - 0.05, 0.42, 0.4, cap * (0.75 + 0.25 * r()), '#5bc982', '#1fa24a');
    block(g, x + 0.24, z + 0.24, 0.24, 0.24, cap * 0.35, '#7fd6a0', { kind: 'glass', roof: '#1b8a3e' });
    bush(g, x - 0.28, z + 0.3, 0.8);
  },
  dblue(g, x, z, cap, r) {
    cylTower(g, x - 0.08, z - 0.06, 0.2, cap * (0.62 + 0.3 * r()), '#4a86e0', { dome: '#1f4fb4' });
    block(g, x + 0.24, z + 0.22, 0.26, 0.28, cap * 0.32, '#6f9be6', { kind: 'glass', roof: '#1f4fb4' });
    if (r() > 0.5) tree(g, x - 0.3, z + 0.3, 0.7, r);
  },
  pink(g, x, z, cap, r) {
    if (r() < 0.5) {
      add(g, new THREE.CylinderGeometry(0.24, 0.24, 0.04, 24), M('#ffffff'), [x, 0.02, z]);
      for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5), M('#f0c040', { metalness: 0.5 }), [x + Math.cos(t) * 0.18, 0.13, z + Math.sin(t) * 0.18]); }
      add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), M('#f08cc0'), [x, 0.14, z]);
      add(g, new THREE.ConeGeometry(0.28, 0.14, 16), M('#e0489a', { roughness: 0.4 }), [x, 0.3, z]);
      add(g, new THREE.SphereGeometry(0.035, 10, 8), M('#ffd84a'), [x, 0.39, z]);
    } else {
      block(g, x - 0.12, z, 0.4, 0.5, cap * (0.35 + 0.25 * r()), '#f08cc0', { roof: '#b8326f', r });
      block(g, x + 0.24, z + 0.12, 0.24, 0.3, cap * 0.3, '#e0489a', { roof: '#b8326f' });
    }
    bush(g, x + 0.28, z - 0.3, 0.9);
  },
  lblue(g, x, z, cap, r) {
    if (r() < 0.45) {
      block(g, x - 0.1, z - 0.05, 0.46, 0.46, cap * (0.45 + 0.3 * r()), '#9fd8f2', { kind: 'glass', roof: '#5aa9cf', r });
      for (const [dx, dz] of [[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]]) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), M('#7d858c'), [x + 0.26 + dx, 0.15, z + 0.24 + dz]);
      add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 14), M('#9fd8f2', { roughness: 0.4 }), [x + 0.26, 0.36, z + 0.24]);
      add(g, new THREE.ConeGeometry(0.11, 0.06, 14), M('#5aa9cf'), [x + 0.26, 0.45, z + 0.24]);
    } else {
      pitchedHouse(g, x - 0.16, z - 0.1, 0.3, 0.26, 0.2, '#d8eef8', '#3f6f9a');
      pitchedHouse(g, x + 0.18, z + 0.15, 0.28, 0.24, 0.18, '#bfe3f5', '#2f5f8a');
      tree(g, x + 0.22, z - 0.22, 0.8, r);
    }
  },
  brown(g, x, z, cap, r) {
    const roll = r();
    if (roll < 0.4) {
      const cols = ['#8b4a2b', '#a0603a', '#7a3f22'];
      for (let i = 0; i < 3; i++) {
        const bx = x - 0.22 + i * 0.22, h = cap * (0.3 + 0.12 * r());
        block(g, bx, z, 0.2, 0.46, h, cols[i], { roof: '#4a2a18' });
        add(g, new THREE.BoxGeometry(0.06, 0.03, 0.06), M('#c9b8a0'), [bx, 0.015, z + 0.26]);
        add(g, new THREE.BoxGeometry(0.03, 0.06, 0.03), M('#6b3a24'), [bx + 0.05, h + 0.06, z - 0.12]);
      }
    } else if (roll < 0.7) {
      add(g, new THREE.BoxGeometry(0.62, 0.22, 0.5), M('#9a5a36', { roughness: 0.85 }), [x, 0.11, z]);
      for (let i = 0; i < 4; i++) add(g, prismGeo(0.155, 0.09, 0.5), M('#6b3a24'), [x - 0.23 + i * 0.155, 0.22, z]);
      add(g, new THREE.BoxGeometry(0.12, 0.12, 0.01), M('#5a3a1e'), [x, 0.06, z + 0.255]);
    } else {
      const h = Math.min(cap, 1.2) * (0.8 + 0.2 * r());
      add(g, facadeBox(0.22, h, 0.22), facadeMat('#a0603a'), [x, h / 2, z]);
      for (const [dx, dz, ry] of [[0, 0.112, 0], [0, -0.112, 0], [0.112, 0, Math.PI / 2], [-0.112, 0, Math.PI / 2]]) {
        const c = add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.01, 18), M('#fdfbf3'), [x + dx, h - 0.1, z + dz], [Math.PI / 2, ry, 0]);
        if (ry) { c.rotation.set(0, 0, Math.PI / 2); }
      }
      const roof = add(g, new THREE.ConeGeometry(0.18, 0.22, 4), M('#4a2a18'), [x, h + 0.11, z]); roof.rotation.y = Math.PI / 4;
      bush(g, x + 0.28, z + 0.28, 0.9); bush(g, x - 0.28, z + 0.28, 0.9);
    }
  },
};

// ---- Corner landmarks ----
const LANDMARKS = {
  ferris(g, x, z) {
    const pink = M('#e0489a', { roughness: 0.35 }), white = M('#ffffff'), cy = 0.72, R = 0.55;
    add(g, new THREE.BoxGeometry(0.8, 0.04, 0.5), M('#f6d6e6'), [x, 0.02, z]);
    for (const zz of [-0.11, 0.11]) {
      add(g, new THREE.TorusGeometry(R, 0.022, 8, 48), pink, [x, cy, z + zz]);
      add(g, new THREE.TorusGeometry(R * 0.55, 0.012, 6, 32), pink, [x, cy, z + zz]);
      for (const sx of [-1, 1]) { const leg = add(g, new THREE.CylinderGeometry(0.022, 0.03, 0.82, 8), white, [x + sx * 0.2, 0.37, z + zz * 1.6]); leg.rotation.z = sx * 0.27; }
    }
    add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.36, 12), white, [x, cy, z], [Math.PI / 2, 0, 0]);
    const cols = ['#ffd84a', '#2fb6c9', '#1fa24a', '#f28c1e', '#8f4fd8', '#d8281f'];
    for (let i = 0; i < 12; i++) {
      const t = i / 12 * Math.PI * 2;
      const sp = add(g, new THREE.CylinderGeometry(0.008, 0.008, R, 5), white, [x + Math.cos(t) * R / 2, cy + Math.sin(t) * R / 2, z]);
      sp.rotation.z = t - Math.PI / 2;
      add(g, new THREE.BoxGeometry(0.09, 0.08, 0.13), M(cols[i % cols.length], { roughness: 0.4 }), [x + Math.cos(t) * R, cy + Math.sin(t) * R - 0.05, z]);
    }
  },
  stadium(g, x, z) {
    const prof = [V2(0.3, 0), V2(0.42, 0), V2(0.44, 0.2), V2(0.4, 0.21), V2(0.3, 0.05)];
    add(g, new THREE.LatheGeometry(prof, 40), M('#1f4fb4', { roughness: 0.5 }), [x, 0, z], [0, 0, 0], [1.15, 1, 0.9]);
    add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.015, 32), M('#3fae4a', { roughness: 0.9 }), [x, 0.01, z], [0, 0, 0], [1.15, 1, 0.9]);
    add(g, new THREE.BoxGeometry(0.4, 0.004, 0.012), M('#ffffff'), [x, 0.02, z]);
    add(g, new THREE.TorusGeometry(0.07, 0.005, 4, 20), M('#ffffff'), [x, 0.02, z], [Math.PI / 2, 0, 0]);
    for (const [dx, dz] of [[-0.42, -0.34], [0.42, -0.34], [-0.42, 0.34], [0.42, 0.34]]) {
      add(g, new THREE.CylinderGeometry(0.01, 0.012, 0.42, 6), M('#c9ced3'), [x + dx, 0.21, z + dz]);
      add(g, new THREE.BoxGeometry(0.08, 0.05, 0.02), M('#fff6c2', { emissive: '#8a7a30' }), [x + dx, 0.44, z + dz]);
    }
  },
  helitower(g, x, z) {
    const h = 0.55;
    add(g, facadeBox(0.6, h, 0.6, 4), facadeMat('#e05a4f', 'glass'), [x, h / 2, z]);
    add(g, new THREE.BoxGeometry(0.66, 0.04, 0.66), M('#9c2a20'), [x, h + 0.02, z]);
    add(g, new THREE.CylinderGeometry(0.27, 0.27, 0.03, 28), M('#d8281f', { roughness: 0.4 }), [x, h + 0.055, z]);
    add(g, new THREE.TorusGeometry(0.22, 0.012, 4, 32), M('#ffffff'), [x, h + 0.072, z], [Math.PI / 2, 0, 0]);
    for (const dx of [-0.07, 0.07]) add(g, new THREE.BoxGeometry(0.03, 0.006, 0.18), M('#ffffff'), [x + dx, h + 0.073, z]);
    add(g, new THREE.BoxGeometry(0.14, 0.006, 0.03), M('#ffffff'), [x, h + 0.073, z]);
  },
  poolhotel(g, x, z) {
    block(g, x - 0.18, z - 0.2, 0.36, 0.3, 0.5, '#f5d21b', { roof: '#c9a40e' });
    block(g, x + 0.18, z - 0.24, 0.3, 0.22, 0.36, '#f7de55', { roof: '#c9a40e' });
    add(g, new THREE.BoxGeometry(0.66, 0.016, 0.34), M('#f2f2ec'), [x, 0.008, z + 0.18]);
    add(g, new THREE.BoxGeometry(0.58, 0.018, 0.26), M('#4fc4ee', { roughness: 0.1, metalness: 0.1 }), [x, 0.012, z + 0.18]);
    for (const dx of [-0.3, 0.3]) roundTree(g, x + dx, z + 0.38, 0.6, () => 0.7);
  },
};
const MONUMENTS = {
  gov(g, x, z) {
    const stone = M('#e6e2d6', { roughness: 0.8 });
    add(g, new THREE.BoxGeometry(0.7, 0.2, 0.6), stone, [x, 0.1, z]);
    add(g, new THREE.BoxGeometry(0.5, 0.2, 0.42), stone, [x, 0.3, z]);
    add(g, new THREE.BoxGeometry(0.3, 0.16, 0.26), M('#d6d0c0'), [x, 0.48, z]);
    for (let i = 0; i < 6; i++) add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8), M('#ffffff'), [x - 0.25 + i * 0.1, 0.1, z + 0.31]);
    add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.3, 5), M('#9aa3ab'), [x, 0.71, z]);
    add(g, new THREE.BoxGeometry(0.1, 0.06, 0.005), M('#d8281f'), [x + 0.05, 0.82, z]);
  },
  helipad(g, x, z) {
    block(g, x, z, 0.62, 0.55, 0.3, '#f1f3f5', { roof: '#c9ced3' });
    add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.02, 28), M('#5b646d'), [x, 0.345, z]);
    add(g, new THREE.TorusGeometry(0.19, 0.01, 4, 32), M('#ffd84a'), [x, 0.357, z], [Math.PI / 2, 0, 0]);
    for (const dx of [-0.06, 0.06]) add(g, new THREE.BoxGeometry(0.025, 0.005, 0.15), M('#ffffff'), [x + dx, 0.357, z]);
    add(g, new THREE.BoxGeometry(0.12, 0.005, 0.025), M('#ffffff'), [x, 0.357, z]);
  },
  whitecyl(g, x, z) {
    cylTower(g, x - 0.12, z - 0.1, 0.16, 1.15, '#f4f6f8', { kind: 'win' });
    cylTower(g, x + 0.17, z + 0.14, 0.13, 0.85, '#e9eef2', { kind: 'win' });
    add(g, new THREE.BoxGeometry(0.3, 0.06, 0.08), facadeMat('#bfe4f5', 'glass'), [x + 0.02, 0.6, z + 0.02], [0, -0.85, 0]);
  },
  fountain(g, x, z) {
    add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.02, 28), M('#d9d2bd', { roughness: 0.9 }), [x, 0.01, z]);
    add(g, new THREE.CylinderGeometry(0.26, 0.28, 0.07, 24), M('#c9c2ad'), [x, 0.045, z]);
    add(g, new THREE.CylinderGeometry(0.23, 0.23, 0.01, 24), M('#6fc3e8', { roughness: 0.1, metalness: 0.1 }), [x, 0.08, z]);
    add(g, new THREE.CylinderGeometry(0.03, 0.05, 0.16, 10), M('#c9c2ad'), [x, 0.14, z]);
    add(g, new THREE.CylinderGeometry(0.1, 0.06, 0.03, 16), M('#c9c2ad'), [x, 0.23, z]);
    add(g, new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#a9e0f7', { roughness: 0.05, transparent: true, opacity: 0.85 }), [x, 0.24, z]);
    for (let a = 0; a < 4; a++) bush(g, x + Math.cos(a * 1.57 + 0.78) * 0.36, z + Math.sin(a * 1.57 + 0.78) * 0.36, 0.8);
  },
};
function park(g, x, z, r) {
  roundTree(g, x - 0.2, z - 0.18, 0.75, r); roundTree(g, x + 0.22, z + 0.2, 0.7, r);
  for (const [dx, dz, c] of [[0.22, -0.22, '#e0489a'], [-0.22, 0.24, '#ffd84a']]) add(g, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), M(c, { roughness: 0.9 }), [x + dx, 0.015, z + dz]);
  add(g, new THREE.BoxGeometry(0.14, 0.02, 0.04), M('#8a5a30'), [x, 0.04, z + 0.05]);
  for (const dx of [-0.06, 0.06]) add(g, new THREE.BoxGeometry(0.012, 0.04, 0.035), M('#3c4248'), [x + dx, 0.02, z + 0.05]);
}

export function buildCity() {
  const g = new THREE.Group();
  const r = rng(7);
  for (const c of cityLayout()) {
    if (c.kind === 'district') THEMES[c.theme](g, c.x, c.z, capAt(c.x, c.z), r);
    else if (c.kind === 'landmark') LANDMARKS[c.theme](g, c.x, c.z);
    else if (c.kind === 'monument') MONUMENTS[c.theme](g, c.x, c.z);
    else if (c.kind === 'park') park(g, c.x, c.z, r);
  }
  // street lamps along the avenues and the ring road
  const pole = M('#3c4248', { metalness: 0.4 }), lamp = M('#fff1b8', { emissive: '#c9a640' });
  const lampAt = (x, z) => { add(g, new THREE.CylinderGeometry(0.01, 0.014, 0.3, 6), pole, [x, 0.15, z]); add(g, new THREE.SphereGeometry(0.026, 8, 6), lamp, [x, 0.31, z]); };
  for (const t of [1.9, 2.75, 3.4]) for (const s of [-1, 1]) for (const sd of [-0.29, 0.29]) { lampAt(sd, s * t); lampAt(s * t, sd); }
  // cars on the ring road
  const carCols = ['#d8281f', '#1f4fb4', '#ffd84a', '#ffffff', '#1fa24a', '#2b2b35', '#f28c1e'];
  const R = CITY.ring;
  for (let i = 0; i < 16; i++) {
    const side = i % 4, t = -3.2 + r() * 6.4, lane = r() > 0.5 ? 0.12 : -0.12;
    const [x, z, ry] = [[t, R + lane, 0], [t, -R + lane, 0], [R + lane, t, Math.PI / 2], [-R + lane, t, Math.PI / 2]][side];
    const car = new THREE.Group();
    const col = carCols[Math.floor(r() * carCols.length)];
    add(car, new THREE.BoxGeometry(0.22, 0.06, 0.11), M(col, { roughness: 0.3, metalness: 0.2 }), [0, 0.04, 0]);
    add(car, new THREE.BoxGeometry(0.11, 0.05, 0.1), M('#bfe4f5', { roughness: 0.1 }), [-0.01, 0.09, 0]);
    car.position.set(x, 0, z); car.rotation.y = ry; g.add(car);
  }
  return mergeGroup(g);
}

// ---------- Surroundings: ground, highway, sea, factories, trees ----------
const GROUND = 100, HWY = 11.6, SEA_X = 18;
const inIndustry = (x, z) => x > -28 && x < -14 && z > 12 && z < 27;
export function buildGround() {
  const S = 2048, k = S / GROUND, P = (v) => (v + GROUND / 2) * k;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#6fb55e'; g.fillRect(0, 0, S, S);
  const r = rng(3);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() > 0.5 ? 'rgba(80,150,70,.35)' : 'rgba(140,200,110,.25)'; g.beginPath(); g.arc(r() * S, r() * S, 10 + r() * 60, 0, Math.PI * 2); g.fill(); }
  const rrect = (h, rad) => { g.beginPath(); g.roundRect(P(-h), P(-h), h * 2 * k, h * 2 * k, rad * k); };
  // industrial area
  g.fillStyle = '#a3a39b'; g.fillRect(P(-28), P(12), 14 * k, 15 * k);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; for (let x = -27; x < -15; x += 1.2) { g.beginPath(); g.moveTo(P(x), P(23)); g.lineTo(P(x), P(25.5)); g.stroke(); }
  // highway exit
  g.strokeStyle = '#4f565d'; g.lineWidth = 1.4 * k; g.beginPath(); g.moveTo(P(-HWY + 2), P(HWY - 2)); g.lineTo(P(-18), P(18)); g.stroke();
  // highway (4 lanes)
  g.strokeStyle = '#4f565d'; g.lineWidth = 2.6 * k; rrect(HWY, 3.5); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = 0.08 * k;
  for (const o of [-1.2, 1.2]) { rrect(HWY + o, 3.5 + o); g.stroke(); }
  g.setLineDash([0.7 * k, 0.7 * k]); for (const o of [-0.6, 0.6]) { rrect(HWY + o, 3.5 + o); g.stroke(); } g.setLineDash([]);
  g.strokeStyle = '#f2c94c'; g.lineWidth = 0.1 * k; rrect(HWY, 3.5); g.stroke();
  // railway around the board
  g.strokeStyle = '#7a6248'; g.lineWidth = 0.55 * k; rrect(6.95, 0.8); g.stroke();
  g.strokeStyle = '#4a3a2a'; g.lineWidth = 0.45 * k; g.setLineDash([0.08 * k, 0.12 * k]); rrect(6.95, 0.8); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#c9ced3'; g.lineWidth = 0.05 * k; for (const o of [-0.1, 0.1]) { rrect(6.95 + o, 0.8 + o); g.stroke(); }
  // beach and sea
  g.fillStyle = '#ecd9a0'; g.beginPath(); g.moveTo(P(SEA_X - 2.5), 0);
  for (let z = -GROUND / 2; z <= GROUND / 2; z += 2) g.lineTo(P(SEA_X - 2.5 + Math.sin(z * 0.3) * 0.5), P(z));
  g.lineTo(S, S); g.lineTo(S, 0); g.closePath(); g.fill();
  const sea = g.createLinearGradient(P(SEA_X), 0, S, 0); sea.addColorStop(0, '#5cc3ec'); sea.addColorStop(1, '#1f6fb4');
  g.fillStyle = sea; g.beginPath(); g.moveTo(P(SEA_X), 0);
  for (let z = -GROUND / 2; z <= GROUND / 2; z += 2) g.lineTo(P(SEA_X + Math.sin(z * 0.25 + 1) * 0.6), P(z));
  g.lineTo(S, S); g.lineTo(S, 0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 0.15 * k; g.beginPath();
  for (let z = -GROUND / 2; z <= GROUND / 2; z += 2) { const x = P(SEA_X + 0.3 + Math.sin(z * 0.25 + 1) * 0.6); z === -GROUND / 2 ? g.moveTo(x, P(z)) : g.lineTo(x, P(z)); }
  g.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.position.y = -0.36; m.receiveShadow = true;
  return m;
}

export function buildSurroundings() {
  const g = new THREE.Group();
  const r = rng(11);
  // sea shine
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(40, GROUND), M('#3a9ad8', { roughness: 0.15, metalness: 0.15, transparent: true, opacity: 0.55 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(SEA_X + 21, -0.35, 0); g.add(sea);
  // factories
  const wall = M('#8f9aa5', { roughness: 0.8 }), roofM = M('#5b646d'), white = M('#e9ecef'), red = M('#d8281f');
  for (const [x, z, w, d] of [[-24, 15, 5, 3], [-18, 15.5, 3.5, 3]]) {
    add(g, new THREE.BoxGeometry(w, 1.2, d), wall, [x, 0.24, z]);
    for (let i = 0; i < Math.floor(w / 0.9); i++) add(g, prismGeo(0.9, 0.5, d), roofM, [x - w / 2 + 0.45 + i * 0.9, 0.84, z]);
  }
  for (const [x, z, h] of [[-21, 19, 4.5], [-19.5, 19.6, 3.6]]) {
    for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(0.32, 0.36, h / 4, 14), i % 2 ? red : white, [x, -0.36 + h / 8 + i * h / 4, z]);
  }
  for (const [x, z] of [[-25.5, 21], [-24, 23]]) {
    add(g, new THREE.CylinderGeometry(0.9, 0.9, 1.3, 20), white, [x, 0.29, z]);
    add(g, new THREE.SphereGeometry(0.9, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), white, [x, 0.94, z]);
  }
  // cars on the highway
  const carCols = ['#d8281f', '#1f4fb4', '#ffd84a', '#ffffff', '#1fa24a', '#2b2b35', '#f28c1e'];
  for (let i = 0; i < 18; i++) {
    const side = i % 4, t = -7 + r() * 14, lane = [-0.9, -0.3, 0.3, 0.9][Math.floor(r() * 4)];
    const [x, z, ry] = [[t, HWY + lane, 0], [t, -HWY + lane, 0], [HWY + lane, t, Math.PI / 2], [-HWY + lane, t, Math.PI / 2]][side];
    const car = new THREE.Group();
    add(car, new THREE.BoxGeometry(0.9, 0.26, 0.42), M(carCols[Math.floor(r() * carCols.length)], { roughness: 0.3, metalness: 0.2 }), [0, 0.13, 0]);
    add(car, new THREE.BoxGeometry(0.48, 0.2, 0.38), M('#bfe4f5', { roughness: 0.1 }), [-0.05, 0.34, 0]);
    car.position.set(x, -0.36, z); car.rotation.y = ry; g.add(car);
  }
  // trees (away from roads, sea, factories and the board)
  let n = 0;
  for (let i = 0; i < 600 && n < 110; i++) {
    const x = (r() - 0.5) * 80, z = (r() - 0.5) * 80;
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < 8.2 || Math.abs(m - HWY) < 2.2 || x > SEA_X - 3.5 || inIndustry(x, z) || Math.hypot(x, z) > 42) continue;
    const s = 1.8 + r() * 1.8, t = new THREE.Group();
    if (r() > 0.45) roundTree(t, 0, 0, s, r); else pineTree(t, 0, 0, s);
    t.position.set(x, -0.36, z); g.add(t); n++;
  }
  return mergeGroup(g, { cast: false });
}
