// Procedural low-poly Kackwurst models built from species shape data + mutations.
import * as THREE from 'three';
import { getSpecies } from './CreatureDatabase.js';
import { MUTATIONS } from './MutationSystem.js';
import { mat, shinyMat, basicMat } from '../render/ps1.js';

const FLASH = new THREE.Color(1, 0.2, 0.2);

const MUTATION_EXTRAS = {
  radioaktiv: ['glow', 'antenna'],
  giftig: ['bubbles'],
  feuer: ['flames'],
  eis: ['crystals'],
  elektrisch: ['bolts'],
  schleim: ['drips'],
  daemonisch: ['horns'],
  golden: ['sparkle'],
  kosmisch: ['stars'],
};

// seeded random so a species always looks the same
function seeded(seed) {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function taperedTube(points, radialSegs, radiusFn, segs = 64) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, segs, 1, radialSegs, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    const r = radiusFn(i / segs);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return { geo, curve };
}

function jitter(geo, rnd, amount) {
  const pos = geo.attributes.position;
  // merge-safe jitter: same displacement for vertices at the same location
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, [(rnd() - 0.5) * amount, (rnd() - 0.5) * amount, (rnd() - 0.5) * amount]);
    const d = map.get(key);
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  geo.computeVertexNormals();
}

// Body builders return { meshes, height, radius, face: Vector3, faceScale, top: Vector3 }
function buildBody(shape, bodyMat, rnd) {
  const coils = shape.coils || 3;
  const meshes = [];
  switch (shape.body) {
    case 'tower':
    case 'swirl': {
      const tower = shape.body === 'tower';
      const H = tower ? 0.32 * coils + 0.25 : 0.3 * coils + 0.15;
      const R = tower ? 0.42 : 0.55;
      const thick = tower ? 0.27 : 0.32;
      const pts = [];
      const N = 12 * coils;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const a = t * coils * Math.PI * 2;
        const r = R * (1 - t * 0.85);
        pts.push(new THREE.Vector3(Math.cos(a) * r, thick * 0.9 + t * (H - thick), Math.sin(a) * r));
      }
      // tip curls up
      const last = pts[pts.length - 1];
      pts.push(new THREE.Vector3(last.x * 0.4, last.y + thick * 1.2, last.z * 0.4 + 0.05));
      const { geo } = taperedTube(pts, 7, (t) => thick * (1 - 0.72 * t) * (t > 0.93 ? Math.max(0.15, (1 - t) / 0.07) : 1), 14 * coils);
      meshes.push(new THREE.Mesh(geo, bodyMat));
      const base = new THREE.Mesh(new THREE.SphereGeometry(R + thick * 0.6, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
      base.scale.y = 0.55;
      meshes.push(base);
      const top = last.clone().setY(last.y + thick * 1.3);
      return { meshes, height: H + thick, radius: R + thick, face: new THREE.Vector3(0, H * 0.45 + 0.1, R * 0.75 + thick * 0.7), faceScale: tower ? 0.85 : 1, top };
    }
    case 'sausage': {
      const pts = [
        new THREE.Vector3(0.15, 0.28, -0.95), new THREE.Vector3(-0.35, 0.3, -0.45), new THREE.Vector3(0.25, 0.3, 0.0),
        new THREE.Vector3(-0.05, 0.42, 0.45), new THREE.Vector3(0.0, 0.85, 0.6), new THREE.Vector3(0.0, 1.15, 0.5),
      ];
      const { geo } = taperedTube(pts, 8, (t) => 0.3 * (t < 0.08 ? 0.5 + t / 0.16 : t > 0.92 ? Math.max(0.6, 1 - (t - 0.92) * 4) : 1) * (1 + Math.sin(t * 18) * 0.06), 48);
      meshes.push(new THREE.Mesh(geo, bodyMat));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.27, 8, 6), bodyMat);
      cap.position.copy(pts[pts.length - 1]);
      meshes.push(cap);
      return { meshes, height: 1.4, radius: 0.9, face: new THREE.Vector3(0, 1.05, 0.72), faceScale: 0.85, top: new THREE.Vector3(0, 1.42, 0.5) };
    }
    case 'snake': {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const a = t * Math.PI * 3;
        const r = 0.75 * (1 - t * 0.6);
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.22 + t * 0.25, Math.sin(a) * r));
      }
      pts.push(new THREE.Vector3(0.1, 0.8, 0.2), new THREE.Vector3(0.0, 1.25, 0.35), new THREE.Vector3(0.0, 1.45, 0.55));
      const { geo } = taperedTube(pts, 7, (t) => 0.22 * (t < 0.05 ? 0.3 + t * 14 : 1) * (t > 0.95 ? 1.3 : 1), 60);
      meshes.push(new THREE.Mesh(geo, bodyMat));
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), bodyMat);
      head.position.set(0, 1.45, 0.55);
      head.scale.set(1, 0.8, 1.3);
      meshes.push(head);
      return { meshes, height: 1.75, radius: 0.9, face: new THREE.Vector3(0, 1.5, 0.92), faceScale: 0.75, top: new THREE.Vector3(0, 1.75, 0.55) };
    }
    case 'cube': {
      const g = new THREE.BoxGeometry(1.1, 1.0, 1.0, 2, 2, 2);
      jitter(g, rnd, 0.12);
      const box = new THREE.Mesh(g, bodyMat);
      box.position.y = 0.5;
      meshes.push(box);
      const swirlPts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const a = t * Math.PI * 4;
        swirlPts.push(new THREE.Vector3(Math.cos(a) * 0.3 * (1 - t), 1.05 + t * 0.35, Math.sin(a) * 0.3 * (1 - t)));
      }
      const { geo } = taperedTube(swirlPts, 6, (t) => 0.16 * (1 - t * 0.8), 24);
      meshes.push(new THREE.Mesh(geo, bodyMat));
      return { meshes, height: 1.45, radius: 0.75, face: new THREE.Vector3(0, 0.55, 0.52), faceScale: 1, top: new THREE.Vector3(0, 1.45, 0) };
    }
    case 'blob':
    default: {
      const g = new THREE.IcosahedronGeometry(0.7, 1);
      jitter(g, rnd, 0.22);
      const blob = new THREE.Mesh(g, bodyMat);
      blob.scale.set(1.05, 0.85, 1);
      blob.position.y = 0.58;
      meshes.push(blob);
      return { meshes, height: 1.2, radius: 0.75, face: new THREE.Vector3(0, 0.65, 0.62), faceScale: 1, top: new THREE.Vector3(0, 1.18, 0) };
    }
  }
}

function addFace(group, info, shape, M, opts) {
  const face = new THREE.Group();
  face.position.copy(info.face);
  face.scale.setScalar(info.faceScale);
  group.add(face);
  const n = shape.eyes || 2;
  const es = 0.13 * (shape.eyeSize || 1);
  const white = M('#f4f4e8', true);
  const pupil = M('#111111');
  const eyeTint = opts.redEyes ? M('#ff1a1a', true) : null;
  const rows = n > 3 ? 2 : 1;
  const perRow = Math.ceil(n / rows);
  const eyes = [];
  for (let k = 0; k < n; k++) {
    const row = Math.floor(k / perRow);
    const col = k % perRow;
    const cnt = Math.min(perRow, n - row * perRow);
    const x = (col - (cnt - 1) / 2) * es * 2.3;
    const y = 0.12 + es * 0.6 - row * es * 2.1;
    const s = es * (0.85 + opts.rnd() * 0.35);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(s, 7, 5), eyeTint || white);
    eye.position.set(x, y, 0);
    face.add(eye);
    const p = new THREE.Mesh(new THREE.SphereGeometry(s * 0.45, 6, 4), pupil);
    // googly: pupils look in slightly random directions
    p.position.set(x + (opts.rnd() - 0.5) * s * 0.5, y + (opts.rnd() - 0.5) * s * 0.4, s * 0.75);
    face.add(p);
    eyes.push(eye);
  }
  if (shape.extras.includes('brows')) {
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(es * 2, es * 0.45, es * 0.5), M('#1a0d05'));
      b.position.set(side * es * 1.2, 0.12 + es * 1.9, es * 0.3);
      b.rotation.z = side * -0.45;
      face.add(b);
    }
  }
  const mouthY = -0.12;
  const dark = M('#2a0505');
  switch (shape.mouth) {
    case 'teeth': {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), dark);
      m.position.set(0, mouthY, 0.02);
      face.add(m);
      for (let i = 0; i < 4; i++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), white);
        t.position.set(-0.12 + i * 0.08, mouthY + 0.035, 0.06);
        face.add(t);
      }
      break;
    }
    case 'o': {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.035, 4, 8), dark);
      m.position.set(0, mouthY, 0.04);
      face.add(m);
      break;
    }
    case 'fangs': {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), dark);
      m.position.set(0, mouthY, 0.02);
      face.add(m);
      for (const side of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), white);
        f.position.set(side * 0.11, mouthY - 0.05, 0.07);
        f.rotation.x = Math.PI;
        face.add(f);
      }
      break;
    }
    case 'grin':
    default: {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 4, 8, Math.PI), dark);
      m.position.set(0, mouthY + 0.06, 0.03);
      m.rotation.z = Math.PI;
      face.add(m);
      const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), M('#d44a6a'));
      tongue.position.set(0.04, mouthY - 0.08, 0.06);
      tongue.scale.set(1, 0.6, 0.6);
      face.add(tongue);
    }
  }
  return { face, eyes };
}

function addExtras(group, info, extras, M, rnd, anim) {
  const H = info.height;
  const R = info.radius;
  const top = info.top;
  const has = (k) => extras.has(k);
  const emissive = (c) => M(c, true, c);

  if (has('arms')) {
    const armMat = M(info.colorHex);
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * R * 0.85, H * 0.4, 0.1);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.55, 5), armMat);
      arm.position.y = -0.2;
      pivot.add(arm);
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), armMat);
      fist.position.y = -0.5;
      pivot.add(fist);
      pivot.rotation.z = side * 0.9;
      pivot.rotation.x = -0.4;
      group.add(pivot);
      anim.arms.push({ pivot, side });
      if (side === -1 && has('shield')) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 8), M('#f0f0f0'));
        sh.rotation.x = Math.PI / 2;
        sh.position.set(0, -0.5, 0.15);
        pivot.add(sh);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.08), M('#2a5aa8'));
        stripe.position.set(0, -0.5, 0.18);
        pivot.add(stripe);
      }
    }
  }
  if (has('spikes')) {
    const sm = M('#2a1a0a');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const y = 0.25 + (i % 3) * H * 0.22;
      const r = R * (1 - (y / H) * 0.6);
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 4), sm);
      c.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      c.lookAt(Math.cos(a) * 5, y, Math.sin(a) * 5);
      c.rotateX(Math.PI / 2);
      group.add(c);
    }
  }
  if (has('halo')) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 4, 12), emissive('#ffe680'));
    h.position.copy(top).add(new THREE.Vector3(0, 0.35, 0));
    h.rotation.x = Math.PI / 2;
    group.add(h);
    anim.spin.push(h);
  }
  if (has('wings')) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.9, 0.5);
    shape.lineTo(0.8, 0.1);
    shape.lineTo(1.0, -0.1);
    shape.lineTo(0.6, -0.15);
    shape.lineTo(0.7, -0.4);
    shape.lineTo(0, -0.1);
    const wg = new THREE.ShapeGeometry(shape);
    const wm = M(extras.has('horns') ? '#3a0a0a' : '#f0f0ff', false, null, true);
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wg, wm);
      w.position.set(side * 0.2, H * 0.6, -R * 0.5);
      w.scale.set(side, 1, 1);
      w.rotation.y = side * 0.5;
      group.add(w);
      anim.wings.push({ w, side });
    }
  }
  if (has('helmet')) {
    const hm = M('#c8c8d0');
    const hel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.35, 8), hm);
    hel.position.set(0, H - 0.05, 0);
    group.add(hel);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 4), M('#c41a1a'));
    plume.position.set(0, H + 0.3, 0);
    group.add(plume);
  }
  if (has('crown')) {
    const gm = emissive('#ffcf30');
    const crown = new THREE.Group();
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.12, 8, 1, true), gm);
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), gm);
      c.position.set(Math.cos(a) * 0.24, 0.12, Math.sin(a) * 0.24);
      crown.add(c);
    }
    crown.position.copy(top).add(new THREE.Vector3(0, 0.05, 0));
    crown.rotation.z = 0.2;
    group.add(crown);
  }
  if (has('horns')) {
    const hm = M('#b01010');
    for (const side of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 5), hm);
      h.position.set(side * 0.22, top.y - 0.05, top.z);
      h.rotation.z = -side * 0.5;
      group.add(h);
    }
  }
  if (has('tail')) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.8, 4), M('#5a0a0a'));
    t.position.set(0, 0.3, -R - 0.2);
    t.rotation.x = -1.0;
    group.add(t);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 3), M('#b01010'));
    tip.position.set(0, 0.62, -R - 0.55);
    tip.rotation.x = -1.0;
    group.add(tip);
  }
  if (has('flames')) {
    const cols = ['#ff3a00', '#ff8a00', '#ffd000'];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.1 + rnd() * 0.06, 0.4 + rnd() * 0.3, 4), emissive(cols[i % 3]));
      const a = (i / 5) * Math.PI * 2;
      f.position.set(top.x + Math.cos(a) * 0.18, top.y + 0.05, top.z + Math.sin(a) * 0.18);
      group.add(f);
      anim.flicker.push({ m: f, base: f.scale.y, ph: rnd() * 6 });
    }
  }
  if (has('lava')) {
    for (let i = 0; i < 8; i++) {
      const a = rnd() * Math.PI * 2;
      const y = 0.2 + rnd() * H * 0.6;
      const r = R * (1 - (y / H) * 0.55);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), emissive('#ff5a00'));
      l.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      l.rotation.set(rnd(), a, rnd());
      group.add(l);
    }
  }
  if (has('crystals')) {
    const cm = M('#bff0ff', true, '#3a7a9a');
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 + rnd() * 0.08, 0), cm);
      const a = (i / 6) * Math.PI * 2;
      const y = 0.3 + rnd() * H * 0.7;
      const r = R * (1 - (y / H) * 0.5);
      c.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      c.scale.y = 1.8;
      c.rotation.z = rnd() - 0.5;
      group.add(c);
    }
  }
  if (has('scarf')) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.08, 4, 10), M('#c41a1a'));
    s.position.set(0, H * 0.62, 0);
    s.rotation.x = Math.PI / 2;
    group.add(s);
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.05), M('#f0f0f0'));
    end.position.set(0.25, H * 0.5, R * 0.5);
    end.rotation.z = 0.3;
    group.add(end);
  }
  if (has('beard')) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 5), M('#e8e8e8'));
    b.position.copy(info.face).add(new THREE.Vector3(0, -0.35, 0.02));
    b.rotation.x = Math.PI;
    group.add(b);
  }
  if (has('bolts')) {
    const bm = emissive('#fff23a');
    for (let i = 0; i < 3; i++) {
      const bolt = new THREE.Group();
      let x = 0, y = 0;
      for (let k = 0; k < 3; k++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), bm);
        seg.position.set(x, y, 0);
        seg.rotation.z = k % 2 ? 0.7 : -0.7;
        bolt.add(seg);
        x += k % 2 ? -0.08 : 0.08;
        y -= 0.13;
      }
      const a = (i / 3) * Math.PI * 2;
      bolt.position.set(Math.cos(a) * (R + 0.15), H * 0.6, Math.sin(a) * (R + 0.15));
      group.add(bolt);
      anim.flicker.push({ m: bolt, base: 1, ph: i * 2, blink: true });
    }
  }
  if (has('antenna')) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 4), M('#333333'));
    a.position.copy(top).add(new THREE.Vector3(0.05, 0.2, 0));
    group.add(a);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), emissive('#ff2a2a'));
    ball.position.copy(top).add(new THREE.Vector3(0.05, 0.45, 0));
    group.add(ball);
    anim.flicker.push({ m: ball, base: 1, ph: 0, blink: true });
  }
  if (has('tentacles')) {
    const tm = M(info.colorHex);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const pts = [
        new THREE.Vector3(Math.cos(a) * R * 0.6, 0.2, Math.sin(a) * R * 0.6),
        new THREE.Vector3(Math.cos(a) * (R + 0.3), 0.15, Math.sin(a) * (R + 0.3)),
        new THREE.Vector3(Math.cos(a + 0.4) * (R + 0.55), 0.35, Math.sin(a + 0.4) * (R + 0.55)),
      ];
      const { geo } = taperedTube(pts, 5, (t) => 0.09 * (1 - t * 0.8), 8);
      group.add(new THREE.Mesh(geo, tm));
    }
  }
  if (has('warts')) {
    const wm = M('#4a5a1a');
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      const y = 0.2 + rnd() * H * 0.6;
      const r = R * (1 - (y / H) * 0.5) * 0.95;
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.06 + rnd() * 0.04, 5, 4), wm);
      w.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      group.add(w);
    }
  }
  if (has('pepperoni')) {
    const pm = M('#b01a1a');
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      const y = 0.25 + rnd() * H * 0.5;
      const r = R * 0.55;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 7), pm);
      p.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      p.lookAt(Math.cos(a) * 9, y, Math.sin(a) * 9);
      p.rotateX(Math.PI / 2);
      group.add(p);
    }
  }
  if (has('bun')) {
    const bm = M('#d8a050');
    const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.7, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), bm);
    topBun.position.set(0, H - 0.15, 0);
    topBun.scale.y = 0.45;
    group.add(topBun);
    const seeds = M('#fff8e0');
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.09), seeds);
      const a = rnd() * Math.PI * 2;
      const r = rnd() * 0.45;
      s.position.set(Math.cos(a) * r, H + 0.13 - r * 0.2, Math.sin(a) * r);
      group.add(s);
    }
    const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.7, 0.06, 10), M('#5ac83a'));
    lettuce.position.set(0, H - 0.17, 0);
    group.add(lettuce);
  }
  if (has('hat')) {
    const hm = M('#1a1a1a');
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 8), hm);
    brim.position.copy(top).add(new THREE.Vector3(0, 0.0, 0));
    group.add(brim);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 8), hm);
    cyl.position.copy(top).add(new THREE.Vector3(0, 0.2, 0));
    group.add(cyl);
  }
  if (has('monocle')) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 4, 10), emissive('#ffd23f'));
    m.position.copy(info.face).add(new THREE.Vector3(0.15 * info.faceScale, 0.14, 0.12));
    group.add(m);
  }
  if (has('sparkle') || has('stars') || has('bubbles') || has('stink') || has('steam')) {
    const specs = [];
    if (has('sparkle')) specs.push(['#fff2a0', 4, 'orbit', 0.06]);
    if (has('stars')) specs.push(['#ffffff', 8, 'orbit', 0.04]);
    if (has('bubbles')) specs.push(['#b45aff', 4, 'rise', 0.08]);
    if (has('stink')) specs.push(['#8ac83a', 4, 'rise', 0.07]);
    if (has('steam')) specs.push(['#f0f0f0', 5, 'rise', 0.12]);
    for (const [color, count, mode, size] of specs) {
      const m = emissive(color);
      for (let i = 0; i < count; i++) {
        const o = new THREE.Mesh(mode === 'orbit' ? new THREE.OctahedronGeometry(size, 0) : new THREE.IcosahedronGeometry(size, 0), m);
        group.add(o);
        anim.floaters.push({ o, mode, ph: (i / count) * Math.PI * 2, r: R + 0.25 + rnd() * 0.2, h: H, speed: 0.8 + rnd() * 0.8, top });
      }
    }
  }
  if (has('drips')) {
    const dm = M('#7cff4f', true, '#1d6b00');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd();
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 5, 4), dm);
      d.scale.y = 1.8;
      d.position.set(Math.cos(a) * R * 0.85, 0.15 + rnd() * 0.3, Math.sin(a) * R * 0.85);
      group.add(d);
      anim.drips.push({ d, base: d.position.y, ph: rnd() * 6 });
    }
    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.2, R + 0.3, 0.03, 10), dm);
    puddle.position.y = 0.015;
    group.add(puddle);
  }
}

// Main entry: build a model for a creature-like object { speciesId, mutations }.
export function buildCreatureModel(speciesId, opts = {}) {
  const species = getSpecies(speciesId) || getSpecies('mini_kack');
  const mutations = opts.mutations || [];
  const silhouette = !!opts.silhouette;
  const rnd = seeded(species.id);
  const shape = species.shape;

  const color = new THREE.Color(shape.color);
  let emissiveColor = new THREE.Color(0x000000);
  for (const m of mutations) {
    const def = MUTATIONS[m];
    if (!def) continue;
    color.lerp(new THREE.Color(def.color), m === 'golden' ? 0.8 : 0.3);
    emissiveColor.add(new THREE.Color(def.emissive).multiplyScalar(0.25));
  }
  const extras = new Set(shape.extras);
  for (const m of mutations) for (const x of MUTATION_EXTRAS[m] || []) extras.add(x);
  if (extras.has('glow')) emissiveColor.add(color.clone().multiplyScalar(0.35));
  if (extras.has('lava')) emissiveColor.add(new THREE.Color('#3a0800'));

  const materials = [];
  const silMat = silhouette ? basicMat('#000000') : null;
  // M(color, bright, emissive, doubleSide)
  const M = (c, bright = false, em = null, dbl = false) => {
    if (silMat) return silMat;
    const m = mat(c, { side: dbl ? THREE.DoubleSide : THREE.FrontSide });
    if (em) m.emissive = new THREE.Color(em).multiplyScalar(bright ? 0.6 : 0.4);
    materials.push(m);
    return m;
  };
  const shiny = mutations.includes('schleim') || mutations.includes('golden') || shape.extras.includes('drips');
  let bodyMat;
  if (silMat) bodyMat = silMat;
  else {
    bodyMat = shiny ? shinyMat(color) : mat(color);
    bodyMat.emissive = emissiveColor.clone();
    materials.push(bodyMat);
  }

  const group = new THREE.Group();
  const inner = new THREE.Group(); // inner gets squash/bob animation
  group.add(inner);
  const info = buildBody(shape, bodyMat, rnd);
  info.colorHex = '#' + color.getHexString();
  for (const m of info.meshes) inner.add(m);
  const anim = { arms: [], spin: [], wings: [], flicker: [], floaters: [], drips: [] };
  const { eyes } = addFace(inner, info, { ...shape, extras: [...extras] }, M, { rnd, redEyes: mutations.includes('daemonisch') });
  addExtras(inner, info, extras, M, rnd, anim);

  for (const m of materials) m.userData.baseEmissive = m.emissive ? m.emissive.clone() : null;
  const pulse = extras.has('glow') || mutations.includes('radioaktiv');

  let blink = 2 + rnd() * 3;
  group.userData = {
    species, height: info.height, radius: info.radius, materials, bodyMat, eyes,
    punch: 0, squash: 0, flash: 0,
    update(t, dt) {
      const ud = group.userData;
      const bob = Math.sin(t * 3.2) * 0.04;
      ud.squash = Math.max(0, ud.squash - dt * 4);
      ud.punch = Math.max(0, ud.punch - dt * 5);
      const sq = Math.sin(ud.squash * Math.PI) * 0.35;
      inner.scale.set(1 + sq * 0.5 + bob * 0.5, 1 - sq + bob, 1 + sq * 0.5 + bob * 0.5);
      for (const a of anim.arms) {
        a.pivot.rotation.x = -0.4 + Math.sin(t * 4 + a.side) * 0.25 - ud.punch * 1.6;
      }
      for (const s of anim.spin) s.rotation.z += dt * 1.5;
      for (const w of anim.wings) w.w.rotation.y = w.side * (0.5 + Math.sin(t * 8) * 0.35);
      for (const f of anim.flicker) {
        if (f.blink) f.m.visible = Math.sin(t * 9 + f.ph) > -0.3;
        else f.m.scale.y = f.base * (0.75 + Math.abs(Math.sin(t * 11 + f.ph)) * 0.5);
      }
      for (const f of anim.floaters) {
        if (f.mode === 'orbit') {
          const a = t * f.speed + f.ph;
          f.o.position.set(Math.cos(a) * f.r, f.h * 0.5 + Math.sin(a * 2) * 0.3, Math.sin(a) * f.r);
          f.o.rotation.y += dt * 3;
        } else {
          const k = ((t * f.speed * 0.4 + f.ph / 6.28) % 1);
          f.o.position.set(f.top.x + Math.cos(f.ph) * 0.25 * (1 + k), f.top.y + k * 0.9, f.top.z + Math.sin(f.ph) * 0.25 * (1 + k));
          f.o.scale.setScalar(1 - k * 0.7);
        }
      }
      for (const d of anim.drips) d.d.position.y = d.base - ((t * 0.5 + d.ph) % 1) * 0.15;
      blink -= dt;
      if (blink < 0) {
        for (const e of eyes) e.scale.y = 0.15;
        if (blink < -0.12) { blink = 2 + Math.random() * 4; for (const e of eyes) e.scale.y = 1; }
      }
      // flash on hit / glow pulse
      ud.flash = Math.max(0, ud.flash - dt * 6);
      if (ud.flash > 0 || pulse || ud.dirty) {
        ud.dirty = ud.flash > 0;
        for (const m of materials) {
          if (!m.emissive || !m.userData.baseEmissive) continue;
          m.emissive.copy(m.userData.baseEmissive);
          if (pulse && m === bodyMat) m.emissive.multiplyScalar(0.7 + Math.sin(t * 4) * 0.3);
          if (ud.flash > 0) m.emissive.lerp(FLASH, ud.flash);
        }
      }
    },
  };
  return group;
}
