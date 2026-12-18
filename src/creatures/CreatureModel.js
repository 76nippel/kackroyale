// Procedural low-poly Kackwurst models built from species shape data + mutations.
import * as THREE from 'three';
import { getSpecies, rarityTier } from './CreatureDatabase.js';
import { addRarityFx } from './RarityFx.js';
import { MUTATIONS } from './MutationSystem.js';
import { SKINS, ACCESSORIES } from './Cosmetics.js';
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
  salmonellen: ['bacteria', 'bubbles'],
  haemorrhoiden: ['knobs'],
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

// Body builders return { meshes, height, radius, face: Vector3, faceScale, top: Vector3, wiggle?: [{obj, axis, amp, speed, ph}] }
function buildBody(shape, bodyMat, rnd, M) {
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
    case 'spiky': {
      const g = new THREE.IcosahedronGeometry(0.62, 1);
      jitter(g, rnd, 0.1);
      const core = new THREE.Mesh(g, bodyMat);
      core.position.y = 0.66;
      meshes.push(core);
      const dirs = new THREE.IcosahedronGeometry(1, 0).attributes.position;
      const seen = new Set();
      for (let i = 0; i < dirs.count; i++) {
        const d = new THREE.Vector3().fromBufferAttribute(dirs, i).normalize();
        const k = d.toArray().map((x) => x.toFixed(2)).join();
        if (seen.has(k) || d.y < -0.7) continue;
        seen.add(k);
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), bodyMat);
        c.position.copy(d).multiplyScalar(0.72).add(new THREE.Vector3(0, 0.66, 0));
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        meshes.push(c);
      }
      return { meshes, height: 1.45, radius: 0.85, face: new THREE.Vector3(0, 0.72, 0.6), faceScale: 0.95, top: new THREE.Vector3(0, 1.4, 0) };
    }
    case 'mushroom': {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.85, 8), M('#ecdcb8'));
      stem.position.y = 0.42;
      meshes.push(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
      cap.position.y = 0.78;
      cap.scale.y = 0.72;
      meshes.push(cap);
      return { meshes, height: 1.45, radius: 0.9, face: new THREE.Vector3(0, 0.45, 0.36), faceScale: 0.75, top: new THREE.Vector3(0, 1.43, 0), cap: { y: 0.78, r: 0.9, sy: 0.72 } };
    }
    case 'skull': {
      const cran = new THREE.Mesh(new THREE.SphereGeometry(0.62, 9, 7), bodyMat);
      cran.position.y = 0.92;
      cran.scale.set(1, 0.95, 1.05);
      meshes.push(cran);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.32, 0.62), bodyMat);
      jaw.position.set(0, 0.38, 0.12);
      meshes.push(jaw);
      const sock = M('#120808');
      for (const side of [-1, 1]) {
        const so = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), sock);
        so.position.set(side * 0.22, 1.0, 0.5);
        so.scale.z = 0.5;
        meshes.push(so);
      }
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 3), sock);
      nose.position.set(0, 0.8, 0.6);
      nose.rotation.x = Math.PI;
      meshes.push(nose);
      return { meshes, height: 1.55, radius: 0.68, face: new THREE.Vector3(0, 0.88, 0.62), faceScale: 0.85, top: new THREE.Vector3(0, 1.52, 0) };
    }
    case 'crystal': {
      const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), bodyMat);
      main.scale.y = 2.0;
      main.position.y = 0.95;
      meshes.push(main);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rnd();
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + rnd() * 0.12, 0), bodyMat);
        c.scale.y = 2.2;
        c.position.set(Math.cos(a) * 0.48, 0.45, Math.sin(a) * 0.48);
        c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        meshes.push(c);
      }
      return { meshes, height: 1.95, radius: 0.75, face: new THREE.Vector3(0, 0.95, 0.4), faceScale: 0.85, top: new THREE.Vector3(0, 1.95, 0) };
    }
    case 'tentacle': {
      const g = new THREE.IcosahedronGeometry(0.6, 1);
      jitter(g, rnd, 0.12);
      const head = new THREE.Mesh(g, bodyMat);
      head.position.y = 1.05;
      head.scale.set(1, 1.1, 1);
      meshes.push(head);
      const wiggle = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const pivot = new THREE.Group();
        pivot.position.set(Math.cos(a) * 0.35, 0.7, Math.sin(a) * 0.35);
        pivot.rotation.y = -a;
        const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.35, -0.35, 0), new THREE.Vector3(0.6, -0.55, 0), new THREE.Vector3(0.85, -0.5, 0), new THREE.Vector3(0.95, -0.3, 0)];
        const { geo } = taperedTube(pts, 5, (t) => 0.13 * (1 - t * 0.85), 12);
        pivot.add(new THREE.Mesh(geo, bodyMat));
        meshes.push(pivot);
        wiggle.push({ obj: pivot, axis: 'z', amp: 0.25, speed: 3, ph: i * 1.1 });
      }
      return { meshes, height: 1.7, radius: 1.0, face: new THREE.Vector3(0, 1.1, 0.58), faceScale: 0.95, top: new THREE.Vector3(0, 1.7, 0), wiggle };
    }
    case 'pyramid': {
      const sizes = [1.5, 1.15, 0.8, 0.48];
      sizes.forEach((w, i) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, w), bodyMat);
        b.position.y = 0.18 + i * 0.36;
        b.rotation.y = i * 0.12;
        meshes.push(b);
      });
      const swirl = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const a = t * Math.PI * 3;
        swirl.push(new THREE.Vector3(Math.cos(a) * 0.18 * (1 - t), 1.45 + t * 0.3, Math.sin(a) * 0.18 * (1 - t)));
      }
      meshes.push(new THREE.Mesh(taperedTube(swirl, 6, (t) => 0.11 * (1 - t * 0.8), 16).geo, bodyMat));
      return { meshes, height: 1.75, radius: 0.85, face: new THREE.Vector3(0, 0.56, 0.59), faceScale: 0.95, top: new THREE.Vector3(0, 1.75, 0) };
    }
    case 'jelly': {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), bodyMat);
      dome.scale.y = 1.35;
      meshes.push(dome);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), M(shape.color, true, shape.color));
      core.position.y = 0.55;
      meshes.push(core);
      return { meshes, height: 1.1, radius: 0.85, face: new THREE.Vector3(0, 0.62, 0.66), faceScale: 0.95, top: new THREE.Vector3(0, 1.08, 0), translucent: true, wiggle: [{ obj: core, axis: 'y', amp: 3, speed: 1, ph: 0, spin: true }] };
    }
    case 'stack': {
      const balls = [[0.58, 0.52], [0.44, 1.2], [0.32, 1.72]];
      for (const [r, y] of balls) {
        const g = new THREE.IcosahedronGeometry(r, 1);
        jitter(g, rnd, 0.08);
        const m = new THREE.Mesh(g, bodyMat);
        m.position.y = y;
        meshes.push(m);
      }
      return { meshes, height: 2.0, radius: 0.62, face: new THREE.Vector3(0, 1.24, 0.4), faceScale: 0.85, top: new THREE.Vector3(0, 2.02, 0) };
    }
    case 'worm': {
      const wiggle = [];
      for (let i = 0; i < 6; i++) {
        const r = 0.26 + i * 0.03;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), bodyMat);
        m.position.set(0, r, -1.0 + i * 0.3);
        meshes.push(m);
        wiggle.push({ obj: m, axis: 'x', amp: 0.12, speed: 5, ph: i * 0.8, pos: true });
      }
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), bodyMat);
      head.position.set(0, 0.72, 0.75);
      meshes.push(head);
      return { meshes, height: 1.16, radius: 1.0, face: new THREE.Vector3(0, 0.78, 1.12), faceScale: 0.85, top: new THREE.Vector3(0, 1.15, 0.75), wiggle };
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
  if (has('eyestalks')) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.copy(top).add(new THREE.Vector3(side * 0.18, -0.08, 0));
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 4), M(info.colorHex));
      stalk.position.y = 0.25;
      pivot.add(stalk);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), M('#f4f4e8', true));
      ball.position.y = 0.52;
      pivot.add(ball);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), M('#111111'));
      pu.position.set(0, 0.52, 0.09);
      pivot.add(pu);
      pivot.rotation.z = side * -0.35;
      group.add(pivot);
      anim.wiggle.push({ obj: pivot, axis: 'z', amp: 0.25, speed: 4, ph: side, base: side * -0.35 });
    }
  }
  if (has('bones')) {
    const bm = M('#f0ead8');
    for (let i = 0; i < 4; i++) {
      const bone = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 4), bm);
      shaft.rotation.z = Math.PI / 2;
      bone.add(shaft);
      for (const e of [-1, 1]) for (const f of [-1, 1]) {
        const k = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), bm);
        k.position.set(e * 0.22, f * 0.04, 0);
        bone.add(k);
      }
      const a = (i / 4) * Math.PI * 2 + 0.5;
      bone.position.set(Math.cos(a) * R * 0.85, 0.35 + (i % 2) * H * 0.3, Math.sin(a) * R * 0.85);
      bone.rotation.set(rnd(), a, rnd() - 0.5);
      group.add(bone);
    }
  }
  if (has('stitches')) {
    const sm = M('#1a1a10');
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.03), sm);
      st.position.copy(info.face).add(new THREE.Vector3(-0.28 + i * 0.07, -0.32, 0.08));
      st.rotation.z = 0.5;
      group.add(st);
    }
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.03), sm);
    line.position.copy(info.face).add(new THREE.Vector3(-0.18, -0.32, 0.09));
    group.add(line);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 6), M('#8a8a8a'));
    bolt.position.set(R * 0.7, H * 0.55, 0);
    bolt.rotation.z = Math.PI / 2;
    group.add(bolt);
  }
  if (has('visor')) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.62 * info.faceScale, 0.14, 0.1), emissive('#ff2a4a'));
    v.position.copy(info.face).add(new THREE.Vector3(0, 0.14 * info.faceScale, 0.08));
    group.add(v);
    anim.flicker.push({ m: v, base: 1, ph: 1, blink: true, slow: true });
  }
  if (has('circuits')) {
    const cm = emissive('#2affe8');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const y = 0.25 + (i % 3) * H * 0.2;
      const r = R * (1 - (y / H) * 0.45) * 0.98;
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.3), cm);
      l.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      l.rotation.y = -a;
      group.add(l);
    }
  }
  if (has('rainbow')) {
    const cols = ['#ff3a3a', '#ffa83a', '#ffe83a', '#4aff5a', '#3aa8ff', '#a84aff'];
    cols.forEach((c, i) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.95 - i * 0.07, 0.035, 4, 14, Math.PI), emissive(c));
      band.position.set(0, H * 0.35, -R * 0.55);
      group.add(band);
    });
  }
  if (has('knobs')) {
    const km = M('#d8304a', true, '#5a0010');
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2;
      const y = 0.15 + rnd() * H * 0.55;
      const r = R * (1 - (y / H) * 0.5) * 0.95;
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.09 + rnd() * 0.08, 6, 5), km);
      k.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      group.add(k);
      anim.pulse.push({ m: k, ph: rnd() * 6, amp: 0.3 });
    }
  }
  if (has('spots')) {
    const sm = M('#fff8e8');
    const cap = info.cap || { y: H * 0.6, r: R, sy: 0.8 };
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2;
      const phi = 0.3 + rnd() * 1.0;
      const sp = new THREE.Mesh(new THREE.CircleGeometry(0.1 + rnd() * 0.06, 6), sm);
      const n = new THREE.Vector3(Math.cos(a) * Math.sin(phi), Math.cos(phi) * cap.sy, Math.sin(a) * Math.sin(phi));
      sp.position.set(n.x * cap.r * 1.01, cap.y + Math.cos(phi) * cap.r * cap.sy * 1.01, n.z * cap.r * 1.01);
      sp.lookAt(sp.position.clone().add(n));
      group.add(sp);
    }
  }
  if (has('gems')) {
    const gm = M('#e8ffff', true, '#3a8aaa');
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      const y = 0.25 + rnd() * H * 0.6;
      const r = R * (1 - (y / H) * 0.5);
      const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 + rnd() * 0.05, 0), gm);
      g.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      group.add(g);
    }
  }
  if (has('cape')) {
    const cm = M('#a8101a', false, null, true);
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.6, H * 0.8, 1, 3), cm);
    cape.position.set(0, H * 0.45, -R * 0.75);
    cape.rotation.x = 0.15;
    group.add(cape);
    anim.wiggle.push({ obj: cape, axis: 'x', amp: 0.12, speed: 2.5, ph: 0, base: 0.15 });
  }
  if (has('sunglasses')) {
    const bm = M('#0a0a0a');
    for (const side of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.05), bm);
      l.position.copy(info.face).add(new THREE.Vector3(side * 0.14 * info.faceScale, 0.15 * info.faceScale, 0.14));
      group.add(l);
    }
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.04), bm);
    br.position.copy(info.face).add(new THREE.Vector3(0, 0.18 * info.faceScale, 0.14));
    group.add(br);
  }
  if (has('partyhat')) {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 8), M('#ff3ab8'));
    hat.position.copy(top).add(new THREE.Vector3(0, 0.25, 0));
    hat.rotation.z = -0.2;
    group.add(hat);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 5, 4), M('#ffe83a', true, '#5a4a00'));
    pom.position.copy(top).add(new THREE.Vector3(0.06, 0.52, 0));
    group.add(pom);
  }
  if (has('bowtie')) {
    const bm = M('#c41a2a');
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), bm);
      w.position.copy(info.face).add(new THREE.Vector3(side * 0.1, -0.3, 0.1));
      w.rotation.z = side * Math.PI / 2;
      group.add(w);
    }
  }
  if (has('headphones')) {
    const hm = M('#1a1a2a');
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 4, 12, Math.PI), hm);
    band.position.copy(info.face).add(new THREE.Vector3(0, 0.2, -0.25));
    group.add(band);
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8), M('#3affa8', true, '#0a5a3a'));
      cup.rotation.z = Math.PI / 2;
      cup.position.copy(info.face).add(new THREE.Vector3(side * 0.38, 0.2, -0.25));
      group.add(cup);
    }
  }
  if (has('sparkle') || has('stars') || has('bubbles') || has('stink') || has('steam') || has('wisps') || has('bacteria') || has('plasma')) {
    const specs = [];
    if (has('sparkle')) specs.push(['#fff2a0', 4, 'orbit', 0.06]);
    if (has('stars')) specs.push(['#ffffff', 8, 'orbit', 0.04]);
    if (has('bubbles')) specs.push(['#b45aff', 4, 'rise', 0.08]);
    if (has('stink')) specs.push(['#8ac83a', 4, 'rise', 0.07]);
    if (has('steam')) specs.push(['#f0f0f0', 5, 'rise', 0.12]);
    if (has('wisps')) specs.push(['#7a2aca', 6, 'orbit', 0.09]);
    if (has('bacteria')) specs.push(['#c8e82a', 7, 'orbit', 0.07, 'rod']);
    if (has('plasma')) specs.push(['#ff6aff', 5, 'orbit', 0.1]);
    for (const [color, count, mode, size, form] of specs) {
      const m = emissive(color);
      for (let i = 0; i < count; i++) {
        const geo = form === 'rod' ? new THREE.CapsuleGeometry(size * 0.6, size * 2.2, 2, 4) : mode === 'orbit' ? new THREE.OctahedronGeometry(size, 0) : new THREE.IcosahedronGeometry(size, 0);
        const o = new THREE.Mesh(geo, m);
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

// Main entry: build a model for a creature-like object.
// opts: { mutations, silhouette, skin, accessory, variant }
export function buildCreatureModel(speciesId, opts = {}) {
  const species = getSpecies(speciesId) || getSpecies('mini_kack');
  const mutations = opts.mutations || [];
  const silhouette = !!opts.silhouette;
  const rnd = seeded(species.id);
  const shape = species.shape;
  const skin = !silhouette && opts.skin ? SKINS[opts.skin] : null;

  const color = new THREE.Color(skin ? skin.color : shape.color);
  if (opts.variant && !skin) color.offsetHSL(opts.variant * 0.17, 0.1, 0.02);
  let emissiveColor = new THREE.Color(skin?.emissive || 0x000000).multiplyScalar(skin?.emissive ? 0.6 : 1);
  for (const m of mutations) {
    const def = MUTATIONS[m];
    if (!def) continue;
    if (!skin) color.lerp(new THREE.Color(def.color), m === 'golden' ? 0.8 : m === 'salmonellen' || m === 'haemorrhoiden' ? 0.45 : 0.3);
    emissiveColor.add(new THREE.Color(def.emissive).multiplyScalar(0.25));
  }
  const extras = new Set(shape.extras);
  for (const m of mutations) for (const x of MUTATION_EXTRAS[m] || []) extras.add(x);
  const acc = !silhouette && opts.accessory ? ACCESSORIES[opts.accessory] : null;
  if (acc) extras.add(acc.extra);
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
  const shiny = skin?.shiny || mutations.includes('schleim') || mutations.includes('golden') || shape.extras.includes('drips') || shape.body === 'jelly' || shape.body === 'crystal';
  let bodyMat;
  if (silMat) bodyMat = silMat;
  else {
    bodyMat = shiny ? shinyMat(color) : mat(color);
    bodyMat.emissive = emissiveColor.clone();
    if (shape.body === 'jelly') { bodyMat.transparent = true; bodyMat.opacity = 0.78; }
    materials.push(bodyMat);
  }

  const group = new THREE.Group();
  const inner = new THREE.Group(); // inner gets squash/bob animation
  group.add(inner);
  const info = buildBody(shape, bodyMat, rnd, M);
  info.colorHex = '#' + color.getHexString();
  for (const m of info.meshes) inner.add(m);
  // salmonellen / irregular bodies get lumpy proportions
  const irregular = shape.irregular || mutations.includes('salmonellen');
  if (irregular) for (const m of info.meshes) m.scale.multiply(new THREE.Vector3(0.9 + rnd() * 0.25, 0.85 + rnd() * 0.3, 0.9 + rnd() * 0.25));
  const anim = { arms: [], spin: [], wings: [], flicker: [], floaters: [], drips: [], wiggle: [...(info.wiggle || [])], pulse: [] };
  for (const w of anim.wiggle) w.base ??= w.obj.rotation[w.axis];
  const { face, eyes } = addFace(inner, info, { ...shape, extras: [...extras] }, M, { rnd, redEyes: mutations.includes('daemonisch') });
  addExtras(inner, info, extras, M, rnd, anim);

  for (const m of materials) m.userData.baseEmissive = m.emissive ? m.emissive.clone() : null;
  const rainbow = !silhouette && (skin?.anim === 'rainbow' || shape.rainbowBody);
  const pulse = extras.has('glow') || mutations.includes('radioaktiv') || skin?.anim === 'pulse';
  const grotesque = shape.grotesque || mutations.includes('haemorrhoiden');
  const idle = shape.idle || 'bob';
  const faceBase = face.scale.x;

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
      let sx = 1 + sq * 0.5 + bob * 0.5;
      let sy = 1 - sq + bob;
      inner.position.set(0, 0, 0);
      inner.rotation.set(0, idle === 'spin' ? inner.rotation.y : 0, 0);
      switch (idle) {
        case 'bounce': inner.position.y = Math.abs(Math.sin(t * 4)) * 0.16; sy += Math.abs(Math.sin(t * 4)) < 0.2 ? -0.06 : 0.03; break;
        case 'wobble': sx += Math.sin(t * 6) * 0.07; sy -= Math.sin(t * 6) * 0.05; break;
        case 'spin': inner.rotation.y += dt * 1.2; break;
        case 'float': inner.position.y = 0.18 + Math.sin(t * 2) * 0.12; break;
        case 'pulse': { const p = Math.sin(t * 6) * 0.05; sx += p; sy += p; break; }
        case 'sway': inner.rotation.z = Math.sin(t * 2) * 0.09; break;
        case 'jitter': inner.position.x = Math.sin(t * 47) * 0.015; inner.position.z = Math.cos(t * 39) * 0.015; break;
        case 'slither': inner.rotation.y = Math.sin(t * 3) * 0.25; break;
        default: break;
      }
      inner.scale.set(sx, sy, sx);
      for (const a of anim.arms) {
        a.pivot.rotation.x = -0.4 + Math.sin(t * 4 + a.side) * 0.25 - ud.punch * 1.6;
      }
      for (const s of anim.spin) s.rotation.z += dt * 1.5;
      for (const w of anim.wings) w.w.rotation.y = w.side * (0.5 + Math.sin(t * 8) * 0.35);
      for (const w of anim.wiggle) {
        if (w.spin) w.obj.rotation.y += dt * w.amp;
        else if (w.pos) w.obj.position.x = Math.sin(t * w.speed + w.ph) * w.amp;
        else w.obj.rotation[w.axis] = w.base + Math.sin(t * w.speed + w.ph) * w.amp;
      }
      for (const k of anim.pulse) k.m.scale.setScalar(1 + Math.sin(t * 7 + k.ph) * k.amp);
      for (const f of anim.flicker) {
        if (f.blink) f.m.visible = Math.sin(t * (f.slow ? 3 : 9) + f.ph) > -0.3;
        else f.m.scale.y = f.base * (0.75 + Math.abs(Math.sin(t * 11 + f.ph)) * 0.5);
      }
      for (const f of anim.floaters) {
        if (f.mode === 'orbit') {
          const a = t * f.speed + f.ph;
          f.o.position.set(Math.cos(a) * f.r, f.h * 0.5 + Math.sin(a * 2) * 0.3, Math.sin(a) * f.r);
          f.o.rotation.y += dt * 3;
          f.o.rotation.z += dt * 2;
        } else {
          const k = ((t * f.speed * 0.4 + f.ph / 6.28) % 1);
          f.o.position.set(f.top.x + Math.cos(f.ph) * 0.25 * (1 + k), f.top.y + k * 0.9, f.top.z + Math.sin(f.ph) * 0.25 * (1 + k));
          f.o.scale.setScalar(1 - k * 0.7);
        }
      }
      for (const d of anim.drips) d.d.position.y = d.base - ((t * 0.5 + d.ph) % 1) * 0.15;
      // grotesque cartoon face: mouth stretches, eyes bulge
      if (grotesque) {
        face.scale.set(faceBase * (1 + Math.sin(t * 9) * 0.06), faceBase * (1 + Math.sin(t * 7) * 0.12), faceBase);
      }
      blink -= dt;
      if (blink < 0) {
        for (const e of eyes) e.scale.y = 0.15;
        if (blink < -0.12) { blink = 2 + Math.random() * 4; for (const e of eyes) e.scale.y = 1; }
      } else if (grotesque) {
        for (const e of eyes) e.scale.setScalar(1 + Math.max(0, Math.sin(t * 5)) * 0.35);
      }
      if (rainbow) bodyMat.color.setHSL((t * 0.12) % 1, 0.85, 0.55);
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
  if (!silhouette && !opts.noAura) addRarityFx(group, rarityTier(species), info.height);
  return group;
}
