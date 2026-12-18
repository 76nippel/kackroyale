// Arena 2.0 bosses: definitions (HP, attack patterns per phase, rewards) and their models.
// The old three bosses get attack lists here too, so every boss runs through the same phase logic.
import * as THREE from 'three';
import { mat, basicMat, shinyMat } from '../render/ps1.js';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { buildToilet } from '../lobby/Lobby.js';

// attacks: phase 1 list; phase2: extra attacks once HP < 50 %. summon: enemy type for 'summon'.
export const NEW_BOSS_TYPES = {
  kloakenkoenig: {
    name: 'KLOAKENKÖNIG', hp: 1000, dmg: 20, speed: 3.0, radius: 2.0, xp: 180, score: 650, range: 3.0, weak: 'gift',
    attacks: ['summon', 'slam', 'charge'], phase2: ['rain', 'nova'], summon: 'riesenratte', color: '#8ac83a',
  },
  lava_darmzerstoerer: {
    name: 'LAVA-DARMZERSTÖRER', hp: 1150, dmg: 24, speed: 3.4, radius: 1.8, xp: 200, score: 750, range: 3.0, weak: 'eis',
    attacks: ['charge', 'pools', 'leap'], phase2: ['nova', 'rain'], summon: 'lavaklumpen', color: '#ff5a00',
  },
  salmonellen_satan: {
    name: 'SALMONELLEN-SATAN', hp: 1250, dmg: 22, speed: 2.9, radius: 2.0, xp: 220, score: 850, range: 3.2, weak: 'feuer',
    attacks: ['fan', 'pools', 'summon'], phase2: ['nova', 'suck'], summon: 'bakterie', color: '#b6ff00',
  },
  haemorrhoiden_colossus: {
    name: 'HÄMORRHOIDEN-COLOSSUS', hp: 1450, dmg: 28, speed: 2.5, radius: 2.3, xp: 240, score: 950, range: 3.4, weak: 'eis',
    attacks: ['slam', 'leap', 'spin'], phase2: ['rain', 'charge'], summon: 'imp', color: '#ff2a4a',
  },
  abortgott: {
    name: 'GALAKTISCHER ABORTGOTT', hp: 1700, dmg: 26, speed: 2.8, radius: 2.2, xp: 300, score: 1200, range: 3.4, weak: 'strom',
    attacks: ['nova', 'rain', 'summon'], phase2: ['suck', 'fan', 'pools'], summon: 'alien', color: '#8a6aff', floats: true,
  },
  // hidden raid boss: only after every secret room was found
  urkacker: {
    name: 'DER UR-KACKER', hp: 2200, dmg: 30, speed: 3.2, radius: 2.4, xp: 400, score: 2000, range: 3.6, weak: 'licht',
    attacks: ['slam', 'charge', 'nova', 'summon'], phase2: ['fan', 'pools', 'rain', 'suck'], summon: 'riesenratte', color: '#c4304a',
  },
};

// attack lists for the original bosses
export const OLD_BOSS_ATTACKS = {
  kloschuessel: { attacks: ['slam', 'summon', 'suck'], phase2: ['nova', 'pools'], summon: 'ratte', color: '#e0e0d0' },
  desinfektor: { attacks: ['fan', 'spray', 'slam'], phase2: ['rain', 'nova'], summon: 'seife', color: '#4ab8ff' },
  puempel: { attacks: ['leap', 'spin', 'summon'], phase2: ['charge', 'rain'], summon: 'buerste', color: '#c41a1a' },
};

function crown(size, color = '#ffcf30') {
  const g = new THREE.Group();
  const gm = shinyMat(color, { emissive: new THREE.Color('#5a3a00') });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(size, size, size * 0.4, 8, 1, true), gm));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(size * 0.18, size * 0.55, 4), gm);
    c.position.set(Math.cos(a) * size, size * 0.4, Math.sin(a) * size);
    g.add(c);
  }
  return g;
}

export const NEW_BOSS_BUILDERS = {
  kloakenkoenig() {
    const g = new THREE.Group();
    const fur = mat('#5a5a48');
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), fur);
    body.scale.set(1, 1.1, 1.2);
    body.position.y = 1.8;
    g.add(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.9, 8), fur);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 2.6, 1.8);
    g.add(head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.2, 5, 4), mat('#f08ca0'));
    nose.position.set(0, 2.6, 2.75);
    g.add(nose);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CircleGeometry(0.5, 8), mat('#d8909a', { side: THREE.DoubleSide }));
      ear.position.set(s * 0.7, 3.4, 1.2);
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 5, 4), basicMat('#ff1a1a'));
      eye.position.set(s * 0.4, 3.0, 2.2);
      g.add(eye);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 1.4, 5), fur);
      arm.position.set(s * 1.5, 1.8, 0.8);
      arm.rotation.x = -0.8;
      g.add(arm);
    }
    // royal cape and sewer-pipe scepter
    const cape = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3, 8, 1, true), mat('#7a0a2a', { side: THREE.DoubleSide }));
    cape.position.set(0, 1.6, -0.4);
    g.add(cape);
    const scepter = new THREE.Group();
    scepter.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.2, 6), mat('#6a7a6a')));
    const top = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 5, 10), mat('#6a7a6a'));
    top.position.y = 1.7;
    scepter.add(top);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), basicMat('#7cff4f'));
    gem.position.y = 1.7;
    scepter.add(gem);
    scepter.position.set(1.9, 2, 1.2);
    g.add(scepter);
    const c = crown(0.6);
    c.position.set(0, 3.6, 1.0);
    g.add(c);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 4, 5), mat('#d8909a'));
    tail.rotation.x = 1.3;
    tail.position.set(0, 1.0, -2.6);
    g.add(tail);
    return g;
  },
  lava_darmzerstoerer() {
    const g = new THREE.Group();
    const segs = [];
    for (let i = 0; i < 7; i++) {
      const r = 1.2 - i * 0.12;
      const seg = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat('#2a0a00', { emissive: new THREE.Color(i % 2 ? '#ff2a00' : '#ff6a00') }));
      seg.position.set(0, 1.4 + Math.sin(i * 0.9) * 0.3, -i * 1.1);
      g.add(seg);
      segs.push(seg);
      for (const s of [-1, 1]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 4), mat('#1a0500'));
        spike.position.set(s * r * 0.9, seg.position.y + r * 0.5, seg.position.z);
        spike.rotation.z = -s * 0.7;
        g.add(spike);
      }
    }
    // gaping maw
    const maw = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.3, 6, 12), mat('#4a0a00', { emissive: new THREE.Color('#8a1a00') }));
    maw.position.set(0, 1.5, 1.05);
    g.add(maw);
    const throat = new THREE.Mesh(new THREE.CircleGeometry(0.6, 10), basicMat('#ffd000'));
    throat.position.set(0, 1.5, 1.0);
    g.add(throat);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 3), mat('#f0e0c0'));
      t.position.set(Math.cos(a) * 0.7, 1.5 + Math.sin(a) * 0.7, 1.2);
      t.rotation.x = Math.PI / 2;
      g.add(t);
    }
    g.userData.update = (time) => {
      segs.forEach((s, i) => { s.position.x = Math.sin(time * 3 - i * 0.7) * 0.5; });
    };
    return g;
  },
  salmonellen_satan() {
    const g = new THREE.Group();
    const m = buildCreatureModel('salmonellen_satan', { mutations: ['salmonellen'], noAura: true });
    m.scale.setScalar(3.2);
    g.add(m);
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.8, 6), mat('#2a1a00'));
      horn.position.set(s * 0.9, 4.4, 0.2);
      horn.rotation.z = -s * 0.5;
      g.add(horn);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 4, 20), basicMat('#b6ff00'));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 5.2;
    g.add(halo);
    g.userData.update = (time, dt) => {
      m.userData.update?.(time, dt);
      halo.rotation.z = time;
    };
    return g;
  },
  haemorrhoiden_colossus() {
    const g = new THREE.Group();
    const m = buildCreatureModel('schwellkoenig', { mutations: ['haemorrhoiden'], noAura: true });
    m.scale.setScalar(3.6);
    g.add(m);
    // extra throbbing swellings
    const knobs = [];
    for (let i = 0; i < 9; i++) {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.5 + (i % 3) * 0.2, 7, 5), mat('#c4304a', { emissive: new THREE.Color('#4a0010') }));
      const a = (i / 9) * Math.PI * 2;
      k.position.set(Math.cos(a) * 1.9, 1.2 + (i % 3) * 0.9, Math.sin(a) * 1.9);
      g.add(k);
      knobs.push(k);
    }
    const c = crown(0.7, '#ff8aa0');
    c.position.y = 4.8;
    g.add(c);
    g.userData.update = (time, dt) => {
      m.userData.update?.(time, dt);
      knobs.forEach((k, i) => k.scale.setScalar(1 + Math.sin(time * 5 + i) * 0.18));
    };
    return g;
  },
  abortgott() {
    const g = new THREE.Group();
    const throne = buildToilet();
    throne.traverse((o) => { if (o.material) o.material = shinyMat('#c0b8ff', { emissive: new THREE.Color('#2a1a6a') }); });
    throne.scale.setScalar(3.4);
    throne.position.y = 1.2;
    g.add(throne);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), basicMat('#ffffff'));
    eye.position.set(0, 3.2, 0.2);
    g.add(eye);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), basicMat('#8a00ff'));
    iris.position.set(0, 3.2, 0.85);
    g.add(iris);
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(2.4 + i * 0.6, 0.07, 4, 28), basicMat(['#ff8aff', '#4ac8ff', '#ffd23f'][i]));
      r.position.y = 2.6;
      g.add(r);
      rings.push(r);
    }
    const tentacles = [];
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.3, 2.4, 5), mat('#5a3a9a', { emissive: new THREE.Color('#1a0a4a') }));
      const a = (i / 6) * Math.PI * 2;
      t.position.set(Math.cos(a) * 1.3, 0.6, Math.sin(a) * 1.3);
      g.add(t);
      tentacles.push({ t, a });
    }
    g.userData.update = (time) => {
      rings.forEach((r, i) => { r.rotation.x = time * (0.6 + i * 0.3); r.rotation.y = time * (0.4 + i * 0.2); });
      tentacles.forEach(({ t, a }, i) => { t.rotation.z = Math.sin(time * 2 + i) * 0.5; t.rotation.x = Math.cos(time * 2 + a) * 0.4; });
      iris.position.x = Math.sin(time * 0.8) * 0.25;
    };
    return g;
  },
};

// the Ur-Kacker: the sewer king's body, darkened, bigger, with a burning core
NEW_BOSS_BUILDERS.urkacker = () => {
  const g = NEW_BOSS_BUILDERS.kloakenkoenig();
  g.traverse((o) => {
    if (!o.material?.color) return;
    o.material = o.material.clone();
    o.material.color.lerp(new THREE.Color('#2a0a10'), 0.55);
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), basicMat('#ff3a2a'));
  core.position.set(0, 2.2, 1.2);
  g.add(core);
  g.scale.multiplyScalar(1.25);
  const up = g.userData.update;
  g.userData.update = (time, dt) => { up?.(time, dt); core.scale.setScalar(1 + Math.sin(time * 6) * 0.2); };
  return g;
};
