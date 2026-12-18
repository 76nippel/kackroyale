// Reusable sewer building blocks: textures, pipes, valves, ladders, catwalks, lamps, grates, trash, runes …
// Every builder returns a THREE.Object3D. Static pieces are later merged per material (mergeStatic) for speed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat, shinyMat, basicMat, pixelTexture } from '../render/ps1.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const noise = (ctx, s, amt) => {
  const img = ctx.getImageData(0, 0, s, s);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amt;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
};

// ---------- textures ----------
export function brickTexture(brick, mortar, moss = null) {
  return (ctx, s) => {
    ctx.fillStyle = mortar; ctx.fillRect(0, 0, s, s);
    const rows = 8, bw = s / 4, bh = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * bw / 2;
      for (let c = -1; c < 5; c++) {
        const shade = Math.floor(rnd(-18, 18));
        const col = new THREE.Color(brick).offsetHSL(rnd(-0.02, 0.02), 0, shade / 255);
        ctx.fillStyle = `#${col.getHexString()}`;
        ctx.fillRect(c * bw + off + 1, r * bh + 1, bw - 2, bh - 2);
      }
    }
    noise(ctx, s, 22);
    // cracks and chipped bricks
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      let x = rnd(0, s), y = rnd(0, s);
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rnd(-6, 6); y += rnd(2, 7); ctx.lineTo(x, y); }
      ctx.stroke();
    }
    if (moss) {
      // slime/moss creeping up from the bottom
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = moss;
        ctx.globalAlpha = rnd(0.2, 0.6);
        const x = rnd(0, s);
        ctx.fillRect(x, s - rnd(0, s * 0.45), rnd(1, 4), rnd(2, 8));
      }
      ctx.globalAlpha = 1;
    }
  };
}

export function concreteTexture(base, stain) {
  return (ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 26);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = stain;
      ctx.globalAlpha = rnd(0.1, 0.3);
      ctx.beginPath(); ctx.arc(rnd(0, s), rnd(0, s), rnd(3, 12), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
    ctx.beginPath(); ctx.moveTo(rnd(0, s), 0); ctx.lineTo(rnd(0, s), s); ctx.stroke();
  };
}

export function metalTexture(base, rust = '#7a3a12') {
  return (ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 14);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeRect(1, 1, s / 2 - 2, s - 2); ctx.strokeRect(s / 2 + 1, 1, s / 2 - 2, s - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const [x, y] of [[4, 4], [s / 2 - 5, 4], [4, s - 5], [s / 2 - 5, s - 5], [s / 2 + 4, 4], [s - 5, 4], [s / 2 + 4, s - 5], [s - 5, s - 5]]) ctx.fillRect(x, y, 2, 2);
    for (let i = 0; i < 25; i++) {
      ctx.fillStyle = rust;
      ctx.globalAlpha = rnd(0.2, 0.6);
      ctx.fillRect(rnd(0, s), rnd(0, s), rnd(1, 5), rnd(2, 9));
    }
    ctx.globalAlpha = 1;
  };
}

export function grateTexture(bar = '#5a5a5a') {
  return (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = bar;
    for (let i = 0; i < s; i += 8) { ctx.fillRect(i, 0, 3, s); ctx.fillRect(0, i, s, 3); }
  };
}

function runeTexture(color) {
  return (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const x = s / 2 + Math.cos(a) * s * 0.36, y = s / 2 + Math.sin(a) * s * 0.36;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(s / 2 - 2, s / 2 - 6, 4, 12);
  };
}

function crackTexture() {
  return (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(10,6,4,0.9)'; ctx.lineWidth = 2;
    for (let b = 0; b < 3; b++) {
      ctx.beginPath(); let x = s / 2, y = s / 2; ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rnd(-8, 8); y += rnd(-8, 8); ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20,14,10,0.6)';
    ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.18, 0, Math.PI * 2); ctx.fill();
  };
}

function streakTexture(color) {
  return (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 6; i++) {
      const x = rnd(4, s - 8), w = rnd(2, 6), h = rnd(s * 0.4, s);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x, 0, w, h);
    }
  };
}

export function waterTexture(color, foam) {
  return (ctx, s) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = foam;
      ctx.globalAlpha = rnd(0.15, 0.5);
      ctx.fillRect(rnd(0, s), rnd(0, s), rnd(2, 8), 1);
    }
    ctx.globalAlpha = 1;
  };
}

// ---------- shared material / geometry caches (one set per arena) ----------
export class SewerKit {
  constructor(style) {
    this.style = style;
    this.geo = {};
    this.mats = {};
    const st = style;
    this.tex = {
      brick: pixelTexture(64, brickTexture(st.brick, st.mortar, st.moss), 1),
      floor: pixelTexture(64, st.metalFloor ? metalTexture('#4a4a50', st.rust) : concreteTexture(st.concrete, st.stain), 1),
      metal: pixelTexture(32, metalTexture(st.metal, st.rust), 1),
      grate: pixelTexture(32, grateTexture(st.metal), 1),
      crack: pixelTexture(32, crackTexture(), 1),
      streak: pixelTexture(32, streakTexture(st.moss || '#3a5a1a'), 1),
      rune: pixelTexture(32, runeTexture(st.rune || '#c46bff'), 1),
    };
    this.mats.brick = mat('#ffffff', { map: this.tex.brick });
    this.mats.pipe = mat(st.pipe, { side: THREE.DoubleSide });
    this.mats.pipeDark = mat(new THREE.Color(st.pipe).multiplyScalar(0.55));
    this.mats.rust = mat(st.rust);
    this.mats.metal = mat('#ffffff', { map: this.tex.metal });
    this.mats.grate = mat('#ffffff', { map: this.tex.grate, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mats.black = basicMat('#030303');
    this.mats.valve = mat('#a81a1a');
    this.mats.yellow = mat('#d8a81a');
    this.mats.concrete = mat(st.concrete);
    this.mats.crack = basicMat('#ffffff', { map: this.tex.crack, transparent: true, depthWrite: false });
    this.mats.streak = basicMat('#ffffff', { map: this.tex.streak, transparent: true, depthWrite: false, opacity: 0.8 });
    this.mats.rune = basicMat('#ffffff', { map: this.tex.rune, transparent: true, depthWrite: false });
    this.mats.vine = mat(st.vine || '#2a5a1a');
    this.mats.mushroom = mat(st.glow || '#b6ff00', { emissive: new THREE.Color(st.glow || '#b6ff00').multiplyScalar(0.6) });
    this.mats.lampOn = basicMat(st.lamp);
    this.mats.cage = mat('#2a2a2a');
  }

  g(key, make) {
    return this.geo[key] || (this.geo[key] = make());
  }

  mesh(geoKey, makeGeo, material) {
    return new THREE.Mesh(this.g(geoKey, makeGeo), material);
  }

  // straight pipe from a to b with flanges
  pipe(a, b, r = 0.4, material = this.mats.pipe) {
    const grp = new THREE.Group();
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), material);
    body.position.copy(a).addScaledVector(dir, 0.5);
    body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    grp.add(body);
    const flangeGeo = this.g(`flange${r}`, () => new THREE.CylinderGeometry(r * 1.3, r * 1.3, 0.18, 8));
    for (let t = 0; t <= len; t += 3.2) {
      const f = new THREE.Mesh(flangeGeo, this.mats.pipeDark);
      f.position.copy(a).addScaledVector(dir, t / len);
      f.quaternion.copy(body.quaternion);
      grp.add(f);
    }
    return grp;
  }

  // a big pipe mouth sticking out of a wall; normal = direction into the arena
  outlet(pos, normal, r = 1) {
    const grp = new THREE.Group();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.6, 10, 1, true), this.mats.pipe);
    tube.position.copy(pos).addScaledVector(normal, 0.8);
    tube.quaternion.copy(q);
    grp.add(tube);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.15, 5, 12), this.mats.rust);
    rim.position.copy(pos).addScaledVector(normal, 1.6);
    rim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    grp.add(rim);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 10), this.mats.black);
    dark.position.copy(pos).addScaledVector(normal, 0.3);
    dark.quaternion.copy(rim.quaternion);
    grp.add(dark);
    return grp;
  }

  valveWheel(pos, normal) {
    const grp = new THREE.Group();
    const wheel = new THREE.Mesh(this.g('wheel', () => new THREE.TorusGeometry(0.35, 0.06, 4, 10)), this.mats.valve);
    grp.add(wheel);
    for (let i = 0; i < 2; i++) {
      const spoke = new THREE.Mesh(this.g('spoke', () => new THREE.BoxGeometry(0.7, 0.06, 0.06)), this.mats.valve);
      spoke.rotation.z = i * Math.PI / 2;
      grp.add(spoke);
    }
    const stem = new THREE.Mesh(this.g('stem', () => new THREE.CylinderGeometry(0.08, 0.08, 0.5, 5)), this.mats.pipeDark);
    stem.rotation.x = Math.PI / 2;
    stem.position.z = -0.25;
    grp.add(stem);
    grp.position.copy(pos);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return grp;
  }

  ladder(pos, height, normal) {
    const grp = new THREE.Group();
    for (const s of [-0.3, 0.3]) {
      const rail = new THREE.Mesh(this.g(`rail${height}`, () => new THREE.BoxGeometry(0.07, height, 0.07)), this.mats.rust);
      rail.position.set(s, height / 2, 0);
      grp.add(rail);
    }
    for (let y = 0.4; y < height; y += 0.45) {
      const rung = new THREE.Mesh(this.g('rung', () => new THREE.BoxGeometry(0.6, 0.05, 0.05)), this.mats.rust);
      rung.position.set(0, y, 0);
      grp.add(rung);
    }
    grp.position.copy(pos);
    grp.rotation.y = Math.atan2(normal.x, normal.z);
    return grp;
  }

  // walkway along a wall; normal points into the arena, the railing faces it
  catwalk(center, length, normal, y = 4.4) {
    const along = new THREE.Vector3(0, 1, 0).cross(normal);
    const grp = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.12, 1.6), this.mats.grate);
    grp.add(deck);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, 0.06), this.mats.rust);
    rail.position.set(0, 0.9, 0.75);
    grp.add(rail);
    for (let x = -length / 2; x <= length / 2; x += 2) {
      const post = new THREE.Mesh(this.g('post', () => new THREE.BoxGeometry(0.06, 0.9, 0.06)), this.mats.rust);
      post.position.set(x, 0.45, 0.75);
      grp.add(post);
      const brace = new THREE.Mesh(this.g('brace', () => new THREE.BoxGeometry(0.08, 0.08, 1.6)), this.mats.rust);
      brace.position.set(x, -0.12, 0);
      grp.add(brace);
    }
    grp.position.copy(center).setY(y).addScaledVector(normal, 0.8);
    grp.rotation.y = Math.atan2(along.z, along.x) * -1;
    return grp;
  }

  // wall lamp in a cage; the light itself is added by the caller (only a few real lights)
  cageLamp(pos, normal, color) {
    const grp = new THREE.Group();
    const bulb = new THREE.Mesh(this.g('bulb', () => new THREE.SphereGeometry(0.18, 6, 4)), basicMat(color));
    grp.add(bulb);
    const cage = new THREE.Mesh(this.g('cage', () => new THREE.BoxGeometry(0.42, 0.42, 0.42)), this.mats.grate);
    grp.add(cage);
    const arm = new THREE.Mesh(this.g('arm', () => new THREE.BoxGeometry(0.08, 0.08, 0.6)), this.mats.cage);
    arm.position.z = -0.35;
    grp.add(arm);
    grp.position.copy(pos);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    grp.userData.bulb = bulb;
    return grp;
  }

  manhole(x, z) {
    const m = new THREE.Mesh(this.g('manhole', () => new THREE.CylinderGeometry(0.8, 0.8, 0.06, 12)), this.mats.metal);
    m.position.set(x, 0.03, z);
    return m;
  }

  drainGrate(x, z) {
    const m = new THREE.Mesh(this.g('drain', () => new THREE.PlaneGeometry(1.4, 1)), this.mats.grate);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.025, z);
    return m;
  }

  // flat decal on a wall (crack, slime streak, rune)
  decal(material, pos, normal, size) {
    const m = new THREE.Mesh(this.g('decal', () => new THREE.PlaneGeometry(1, 1)), material);
    m.scale.set(size, size, 1);
    m.position.copy(pos).addScaledVector(normal, 0.03);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return m;
  }

  rubble(x, z, n = 5) {
    const grp = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(this.g('rubble', () => new THREE.DodecahedronGeometry(0.3, 0)), i % 2 ? this.mats.brick : this.mats.concrete);
      r.position.set(x + rnd(-0.8, 0.8), 0.15, z + rnd(-0.8, 0.8));
      r.scale.setScalar(rnd(0.5, 1.4));
      r.rotation.set(rnd(0, 3), rnd(0, 3), 0);
      grp.add(r);
    }
    return grp;
  }

  // floating / lying garbage
  trash(kind) {
    switch (kind % 4) {
      case 0: return new THREE.Mesh(this.g('can', () => new THREE.CylinderGeometry(0.12, 0.12, 0.32, 6)), mat(['#c41a1a', '#2a6ad8', '#d8d8d8'][Math.floor(Math.random() * 3)]));
      case 1: return new THREE.Mesh(this.g('bottle', () => new THREE.CylinderGeometry(0.06, 0.12, 0.45, 6)), mat('#3a8a3a', { transparent: true, opacity: 0.8 }));
      case 2: return new THREE.Mesh(this.g('tire', () => new THREE.TorusGeometry(0.35, 0.14, 5, 10)), mat('#1a1a1a'));
      default: return new THREE.Mesh(this.g('bag', () => new THREE.DodecahedronGeometry(0.28, 0)), mat('#2a2a2a'));
    }
  }

  mushroom(x, z, scale = 1) {
    const grp = new THREE.Group();
    const stem = new THREE.Mesh(this.g('mstem', () => new THREE.CylinderGeometry(0.08, 0.12, 0.5, 5)), mat('#e0d8b0'));
    stem.position.y = 0.25;
    grp.add(stem);
    const cap = new THREE.Mesh(this.g('mcap', () => new THREE.SphereGeometry(0.3, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2)), this.mats.mushroom);
    cap.position.y = 0.48;
    grp.add(cap);
    grp.position.set(x, 0, z);
    grp.scale.setScalar(scale);
    return grp;
  }

  vine(pos, length) {
    const m = new THREE.Mesh(this.g(`vine${length}`, () => new THREE.CylinderGeometry(0.06, 0.1, length, 4)), this.mats.vine);
    m.position.copy(pos).setY(pos.y - length / 2);
    m.rotation.z = rnd(-0.08, 0.08);
    return m;
  }

  gear(r, teeth = 10) {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, teeth * 2), this.mats.metal));
    for (let i = 0; i < teeth; i++) {
      const t = new THREE.Mesh(this.g('tooth', () => new THREE.BoxGeometry(0.3, 0.3, 0.3)), this.mats.metal);
      const a = (i / teeth) * Math.PI * 2;
      t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      t.rotation.y = -a;
      grp.add(t);
    }
    const hub = new THREE.Mesh(this.g('hub', () => new THREE.CylinderGeometry(0.25, 0.25, 0.4, 6)), this.mats.yellow);
    grp.add(hub);
    return grp;
  }
}

// Merge all static meshes of a group into one mesh per material (fewer draw calls).
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map();
  group.traverse((o) => {
    if (!o.isMesh || o.userData.dynamic) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(o.matrixWorld);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [m, geos] of byMat) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (merged) out.add(new THREE.Mesh(merged, m));
  }
  return out;
}
