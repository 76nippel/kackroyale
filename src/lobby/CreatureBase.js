// 3D creature base, built next to the lobby (far enough away to be hidden by fog). Creatures wander inside
// their area, idle, and greet each other with a hop when they meet. Rebuilt whenever the base changes.
import * as THREE from 'three';
import { mat, shinyMat, basicMat, pixelTexture, tileTexture, disposeObject, emojiSprite } from '../render/ps1.js';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { computeStats, modelOpts } from '../creatures/Creature.js';
import { baseLevel, baseCreatures, zoneFor, has, decorSlots, FLOORS } from '../progression/BaseSystem.js';

export const BASE_POS = new THREE.Vector3(-46, 0, 0);

function decorModel(id) {
  const g = new THREE.Group();
  const add = (geo, m, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  switch (id) {
    case 'laterne': add(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 5), mat('#2a2a2a'), 1.1); add(new THREE.BoxGeometry(0.35, 0.4, 0.35), basicMat('#ffb84a'), 2.3); break;
    case 'palme': add(new THREE.CylinderGeometry(0.1, 0.16, 2, 5), mat('#7a5a2a'), 1); for (let i = 0; i < 5; i++) { const l = add(new THREE.BoxGeometry(1.1, 0.04, 0.3), mat('#3aa82a'), 2, 0, 0); l.rotation.set(0.4, (i / 5) * Math.PI * 2, 0); l.translateX(0.5); } break;
    case 'fass': add(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 8), mat('#c8a82a'), 0.45); add(new THREE.CircleGeometry(0.36, 8), basicMat('#7cff4f'), 0.91).rotation.x = -Math.PI / 2; break;
    case 'pilze': for (let i = 0; i < 3; i++) { add(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 5), mat('#e8e0c8'), 0.2, i * 0.3 - 0.3, (i % 2) * 0.2); add(new THREE.SphereGeometry(0.22, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), basicMat(['#ff4ad8', '#4ad8ff', '#d8ff4a'][i]), 0.4, i * 0.3 - 0.3, (i % 2) * 0.2); } break;
    case 'fahne': add(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), mat('#8a8a8a'), 1.3); add(new THREE.PlaneGeometry(0.9, 0.55), mat('#7a4a21', { side: THREE.DoubleSide }), 2.3, 0.45); break;
    case 'brunnen': add(new THREE.CylinderGeometry(0.9, 1, 0.4, 10), mat('#7a7a6a'), 0.2); add(new THREE.CircleGeometry(0.8, 10), basicMat('#5a7a3a'), 0.41).rotation.x = -Math.PI / 2; add(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6), mat('#6a6a5a'), 0.7); break;
    case 'thron': add(new THREE.BoxGeometry(0.9, 0.5, 0.7), shinyMat('#f2f0e6'), 0.25); add(new THREE.BoxGeometry(0.9, 1.3, 0.2), shinyMat('#ffd23f'), 0.9, 0, -0.35); break;
    case 'statue': add(new THREE.BoxGeometry(0.8, 0.5, 0.8), mat('#5a5a5a'), 0.25); add(new THREE.ConeGeometry(0.4, 1.4, 6), shinyMat('#ffd23f', { emissive: new THREE.Color('#4a3000') }), 1.2); break;
    default: break;
  }
  return g;
}

function buildingModel(id) {
  const g = new THREE.Group();
  const add = (geo, m, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (id === 'maschine') {
    add(new THREE.BoxGeometry(2, 1.8, 1.4), mat('#5a5a6a'), 0.9);
    g.userData.gear = add(new THREE.TorusGeometry(0.5, 0.12, 4, 8), mat('#c8a82a'), 1.2, 0, 0.75);
    add(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 6), mat('#3a3a3a'), 2.3, 0.6);
  } else if (id === 'brut') {
    add(new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e8dcc0', { transparent: true, opacity: 0.8 }), 0);
    add(new THREE.SphereGeometry(0.4, 8, 6), mat('#c8b890'), 0.4).scale.y = 1.3;
  } else if (id === 'labor') {
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 8), mat('#7cff4f', { transparent: true, opacity: 0.6, emissive: new THREE.Color('#1d6b00') }), 0.8, i * 0.6 - 0.6);
  } else if (id === 'training') {
    add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4), mat('#8a8a8a'), 1).rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 8), mat('#2a2a2a'), 1, -0.8).rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 8), mat('#2a2a2a'), 1, 0.8).rotation.z = Math.PI / 2;
    add(new THREE.BoxGeometry(0.1, 1, 0.1), mat('#5a3a10'), 0.5, -0.6); add(new THREE.BoxGeometry(0.1, 1, 0.1), mat('#5a3a10'), 0.5, 0.6);
  }
  return g;
}

export class CreatureBase {
  constructor(lobby) {
    this.lobby = lobby;
    this.group = null;
    this.walkers = [];
  }

  // zone rectangles in base coordinates: [minX, maxX, minZ, maxZ]
  zones(save, h) {
    return {
      gehege: [-h + 1.2, has(save, 'prunk') || has(save, 'heiligtum') ? h * 0.15 : h - 1.2, -h + 1.2, h - 1.2],
      prunk: [h * 0.3, h - 1.2, 0.6, h - 1.2],
      heiligtum: [h * 0.3, h - 1.2, -h + 1.2, -0.6],
    };
  }

  build(save) {
    this.dispose();
    const g = new THREE.Group();
    g.position.copy(BASE_POS);
    const L = baseLevel(save);
    const h = L.size / 2;
    const F = FLOORS[save.base.floor] || FLOORS.fliesen;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.size, L.size), mat('#ffffff', { map: pixelTexture(32, tileTexture(F.a, F.b, 32, 4, 12), L.size / 3) }));
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);
    // low brick walls
    const wallMat = mat('#6a4a2a');
    for (const [x, z, w, d] of [[0, -h, L.size, 0.4], [0, h, L.size, 0.4], [-h, 0, 0.4, L.size], [h, 0, 0.4, L.size]]) {
      const wl = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), wallMat);
      wl.position.set(x, 0.5, z);
      g.add(wl);
    }
    const light = new THREE.PointLight('#ffe0a0', 60, L.size * 1.6, 1.4);
    light.position.set(0, 8, 0);
    g.add(light);
    g.add(new THREE.HemisphereLight('#c8d8ff', '#3a2a10', 0.6));
    const Z = this.zones(save, h);
    const pad = (z, color, label, built) => {
      const [x0, x1, z0, z1] = z;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), basicMat(color, { transparent: true, opacity: built ? 0.35 : 0.12 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
      g.add(m);
      const s = emojiSprite(built ? label : '🚧', 0.9);
      s.position.set((x0 + x1) / 2, 2.6, (z0 + z1) / 2);
      g.add(s);
    };
    pad(Z.prunk, '#ffb52e', '🏛️', has(save, 'prunk'));
    pad(Z.heiligtum, '#c46bff', '⛩️', has(save, 'heiligtum'));
    if (has(save, 'heiligtum')) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 4, 24), basicMat('#fff3a0'));
      ring.rotation.x = Math.PI / 2;
      ring.position.set((Z.heiligtum[0] + Z.heiligtum[1]) / 2, 3.5, (Z.heiligtum[2] + Z.heiligtum[3]) / 2);
      g.add(ring);
      this.halo = ring;
    }
    if (has(save, 'prunk')) for (const [x, z] of [[Z.prunk[0], Z.prunk[2]], [Z.prunk[1], Z.prunk[2]], [Z.prunk[0], Z.prunk[3]], [Z.prunk[1], Z.prunk[3]]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 2.4, 8), shinyMat('#f2f0e6'));
      col.position.set(x, 1.2, z);
      g.add(col);
    }
    // buildings along the back wall
    let bx = -h + 2;
    for (const id of ['maschine', 'brut', 'labor', 'training']) {
      if (!has(save, id)) continue;
      const b = buildingModel(id);
      b.position.set(bx, 0, -h + 1.4);
      g.add(b);
      if (id === 'maschine') this.gear = b.userData.gear;
      bx += 3;
    }
    // decorations along the front and side walls
    const n = decorSlots(save);
    for (let i = 0; i < n; i++) {
      const id = save.base.decor[i];
      if (!id) continue;
      const d = decorModel(id);
      const t = (i + 0.5) / n;
      d.position.set(-h + 1 + t * (L.size - 2), 0, h - 0.9);
      g.add(d);
    }
    // creatures
    this.walkers = [];
    for (const c of baseCreatures(save)) {
      const m = buildCreatureModel(c.speciesId, modelOpts(c));
      m.scale.setScalar(0.45 * computeStats(c).size);
      const zone = Z[zoneFor(save, c)];
      const w = { c, m, zone, pos: this.randomIn(zone), target: null, wait: Math.random() * 2, hop: 0, greet: 0 };
      m.position.copy(w.pos);
      g.add(m);
      this.walkers.push(w);
    }
    this.lobby.scene.add(g);
    this.group = g;
  }

  randomIn([x0, x1, z0, z1]) {
    return new THREE.Vector3(x0 + Math.random() * (x1 - x0), 0, z0 + Math.random() * (z1 - z0));
  }

  update(dt, t) {
    if (!this.group) return;
    if (this.gear) this.gear.rotation.z += dt * 2;
    if (this.halo) this.halo.rotation.z += dt;
    for (const w of this.walkers) {
      w.m.userData.update?.(t, dt);
      w.greet = Math.max(0, w.greet - dt);
      if (w.wait > 0) { w.wait -= dt; }
      else {
        if (!w.target) w.target = this.randomIn(w.zone);
        const d = w.target.clone().sub(w.pos);
        const len = d.length();
        if (len < 0.2) { w.target = null; w.wait = 1 + Math.random() * 3; }
        else {
          w.pos.addScaledVector(d.normalize(), Math.min(len, dt * 1.2));
          w.m.rotation.y = Math.atan2(d.x, d.z);
        }
      }
      // two creatures meet: both hop and a few hearts fly
      if (w.greet <= 0) for (const o of this.walkers) {
        if (o === w || o.greet > 0 || o.pos.distanceTo(w.pos) > 1.1) continue;
        w.greet = o.greet = 6;
        w.hop = o.hop = 0.6;
        w.wait = o.wait = 1.2;
        this.lobby.particles.emit(w.pos.clone().add(BASE_POS).setY(1.4), { count: 8, color: ['#ff6a9a', '#ffd23f'], speed: 1.5, gravity: -1, life: 1, size: 0.18 });
        break;
      }
      w.hop = Math.max(0, w.hop - dt);
      w.m.position.set(w.pos.x, Math.sin((w.hop / 0.6) * Math.PI) * 0.5, w.pos.z);
    }
  }

  dispose() {
    if (!this.group) return;
    this.lobby.scene.remove(this.group);
    disposeObject(this.group);
    this.group = null;
    this.walkers = [];
    this.gear = null;
    this.halo = null;
  }
}
