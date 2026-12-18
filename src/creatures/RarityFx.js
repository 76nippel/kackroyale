// Visual rarity effects that stay on a creature model (lobby, production, arena, fusion):
// uncommon green glow, rare blue particles, epic violet energy rings, legendary gold sparkle,
// mythical magic aura, divine light rays + halo, secret dark aura with red shards.
import * as THREE from 'three';
import { basicMat } from '../render/ps1.js';

const add = (color, opacity) => basicMat(color, { transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

export function addRarityFx(group, tier, height = 1.4) {
  if (!tier || tier === 'common') return;
  const fx = new THREE.Group();
  fx.name = 'rarityFx';
  group.add(fx);
  const h = height;
  const parts = []; // { o, kind, ... } animated below
  const disk = (color, r, opacity) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), add(color, opacity));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    fx.add(m);
    parts.push({ o: m, kind: 'breathe', base: opacity });
    return m;
  };
  const motes = (color, n, size, r, mode) => {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), add(color, 0.9));
      fx.add(m);
      parts.push({ o: m, kind: mode, r: r * (0.8 + (i % 3) * 0.15), ph: (i / n) * Math.PI * 2, speed: 0.8 + (i % 4) * 0.25 });
    }
  };
  const ring = (color, r, opacity, tilt) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 4, 28), add(color, opacity));
    m.rotation.x = Math.PI / 2 + tilt;
    m.position.y = h * 0.5;
    fx.add(m);
    parts.push({ o: m, kind: 'spinRing', tilt, speed: 1.5 + tilt });
  };
  const shell = (color, opacity, additive = true) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), additive ? add(color, opacity) : basicMat(color, { transparent: true, opacity, depthWrite: false, side: THREE.BackSide }));
    m.scale.set(0.95, h * 0.62, 0.95);
    m.position.y = h * 0.48;
    fx.add(m);
    parts.push({ o: m, kind: 'pulseShell', base: opacity, sy: h * 0.62 });
  };

  switch (tier) {
    case 'uncommon':
      disk('#6fd35a', 0.9, 0.35);
      break;
    case 'rare':
      disk('#4aa8ff', 0.95, 0.3);
      motes('#4aa8ff', 6, 0.06, 0.8, 'rise');
      break;
    case 'epic':
      disk('#c46bff', 1, 0.35);
      ring('#c46bff', 0.85, 0.7, 0.3);
      ring('#e0a0ff', 0.7, 0.5, -0.5);
      motes('#c46bff', 5, 0.06, 0.7, 'orbit');
      break;
    case 'legendary':
      disk('#ffb52e', 1.1, 0.45);
      motes('#ffd23f', 10, 0.07, 0.9, 'rise');
      motes('#fff0a0', 5, 0.05, 0.75, 'orbit');
      break;
    case 'mythical':
      disk('#ff4f6d', 1.2, 0.5);
      shell('#ff4f9d', 0.18);
      ring('#ff4f6d', 1, 0.6, 0.2);
      motes('#ff9ad0', 12, 0.07, 1, 'orbit');
      break;
    case 'divine': {
      disk('#fff3a0', 1.4, 0.55);
      // light rays fanning up from below
      for (let i = 0; i < 8; i++) {
        const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.22, h * 2.2), add('#fff6c0', 0.28));
        const a = (i / 8) * Math.PI;
        ray.position.y = h * 1.1;
        ray.rotation.set(0, a, (i % 2 ? 1 : -1) * 0.12);
        fx.add(ray);
        parts.push({ o: ray, kind: 'ray', ph: i, base: 0.28 });
      }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 4, 24), add('#ffe680', 0.95));
      halo.rotation.x = Math.PI / 2;
      halo.position.y = h + 0.35;
      fx.add(halo);
      parts.push({ o: halo, kind: 'halo', y: h + 0.35 });
      motes('#ffffff', 10, 0.06, 1, 'rise');
      motes('#ffe680', 6, 0.07, 0.85, 'orbit');
      break;
    }
    case 'secret': {
      // dark aura: a black smoky shell (normal blending) with violet and red shards circling
      const dark = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), basicMat('#0a0010', { transparent: true, opacity: 0.45, depthWrite: false }));
      dark.rotation.x = -Math.PI / 2;
      dark.position.y = 0.03;
      fx.add(dark);
      shell('#1a0024', 0.45, false);
      shell('#8a2aff', 0.12);
      ring('#ff1a3a', 1.05, 0.55, 0.45);
      ring('#8a2aff', 0.9, 0.6, -0.35);
      motes('#8a2aff', 8, 0.09, 1.1, 'orbit');
      motes('#ff1a3a', 6, 0.06, 0.9, 'rise');
      break;
    }
    default: break;
  }

  const base = group.userData.update;
  group.userData.update = function (t, dt) {
    base(t, dt);
    for (const p of parts) {
      const o = p.o;
      switch (p.kind) {
        case 'breathe': o.material.opacity = p.base * (0.7 + Math.sin(t * 2.5) * 0.3); break;
        case 'spinRing': o.rotation.z += dt * p.speed; o.rotation.x = Math.PI / 2 + p.tilt + Math.sin(t * 1.3 + p.tilt) * 0.2; break;
        case 'pulseShell': { const k = 1 + Math.sin(t * 3) * 0.06; o.scale.set(0.95 * k, p.sy * k, 0.95 * k); o.material.opacity = p.base * (0.75 + Math.sin(t * 3) * 0.25); break; }
        case 'orbit': { const a = t * p.speed + p.ph; o.position.set(Math.cos(a) * p.r, h * (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(a * 1.7))), Math.sin(a) * p.r); o.rotation.y += dt * 4; break; }
        case 'rise': { const k = (t * 0.35 * p.speed + p.ph / 6.28) % 1; o.position.set(Math.cos(p.ph) * p.r, k * h * 1.4, Math.sin(p.ph) * p.r); o.scale.setScalar(1 - k * 0.8); break; }
        case 'ray': o.material.opacity = p.base * (0.5 + 0.5 * Math.sin(t * 2 + p.ph)); o.rotation.y += dt * 0.25; break;
        case 'halo': o.position.y = p.y + Math.sin(t * 2) * 0.06; o.rotation.z += dt; break;
        default: break;
      }
    }
  };
}
