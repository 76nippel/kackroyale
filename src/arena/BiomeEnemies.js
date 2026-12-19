// Biome enemies for Arena 2.0. Same def format as ENEMY_TYPES in game/Enemy.js.
import * as THREE from 'three';
import { mat, basicMat, shinyMat } from '../render/ps1.js';

export const BIOME_ENEMY_TYPES = {
  riesenratte: { name: 'Riesen-Kanalratte', hp: 60, dmg: 12, speed: 4.4, radius: 0.85, xp: 14, score: 30, cooldown: 2.4, range: 1.7, weak: 'gift', minWave: 2, weight: 2, ai: 'charge' },
  bakterie:    { name: 'Salmonellen-Klumpen', hp: 26, dmg: 8, speed: 3.2, radius: 0.55, xp: 9, score: 18, cooldown: 2.0, range: 10, weak: 'feuer', minWave: 1, weight: 3, ai: 'ranged', shot: '#b6ff00' },
  imp:         { name: 'Darm-Imp', hp: 30, dmg: 10, speed: 5.6, radius: 0.5, xp: 11, score: 22, cooldown: 2.2, range: 1.4, weak: 'eis', minWave: 1, weight: 3, ai: 'charge' },
  alien:       { name: 'Klo-Alien', hp: 34, dmg: 9, speed: 3.4, radius: 0.55, xp: 12, score: 24, cooldown: 1.8, range: 12, weak: 'strom', minWave: 1, weight: 3, ai: 'ranged', shot: '#ff5aff' },
  lavaklumpen: { name: 'Lavaklumpen', hp: 24, dmg: 26, speed: 5.4, radius: 0.6, xp: 10, score: 20, cooldown: 0, range: 1.9, weak: 'eis', minWave: 1, weight: 3, ai: 'kamikaze', boom: ['#ff4a00', '#ffd000', '#3a0a00'] },
  // shield: blocks normal hits from the front, a combo slam or a hit from behind breaks through
  panzerkaefer: { name: 'Kakerlaken-Panzer', hp: 70, dmg: 13, speed: 2.8, radius: 0.8, xp: 16, score: 35, cooldown: 1.6, range: 1.7, weak: 'feuer', minWave: 3, weight: 2, ai: 'shield' },
  // swarm: comes in groups of 4, circles the player and dives in one after another
  kloakenfliege: { name: 'Kloakenfliege', hp: 12, dmg: 5, speed: 6.5, radius: 0.4, xp: 4, score: 8, cooldown: 2.6, range: 1.2, weak: 'strom', minWave: 2, weight: 2, ai: 'swarm', group: 4, floats: true },
  // mortar: keeps its distance and lobs slime onto a marked spot
  schleimmoerser: { name: 'Schleim-Mörser', hp: 40, dmg: 14, speed: 2.4, radius: 0.7, xp: 14, score: 30, cooldown: 3.4, range: 16, weak: 'eis', minWave: 4, weight: 1.6, ai: 'mortar' },
};

function eyes(g, x, y, z, s, pupil = '#111111', white = '#ffffff') {
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(s, 6, 4), basicMat(white));
    e.position.set(x + side * s * 1.2, y, z);
    g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(s * 0.5, 5, 3), basicMat(pupil));
    p.position.set(x + side * s * 1.2, y, z + s * 0.7);
    g.add(p);
  }
}

export const BIOME_ENEMY_BUILDERS = {
  riesenratte() {
    const g = new THREE.Group();
    const fur = mat('#4a4a3a');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), fur);
    body.scale.set(0.9, 0.75, 1.4);
    body.position.y = 0.75;
    g.add(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 7), fur);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.85, 1.2);
    g.add(head);
    // spiky mohawk of sewer junk
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 4), mat('#8a2a1a'));
      sp.position.set(0, 1.35, 0.7 - i * 0.3);
      sp.rotation.x = -0.4;
      g.add(sp);
    }
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 4, 3), basicMat('#7cff4f'));
      eye.position.set(s * 0.18, 1.0, 1.4);
      g.add(eye);
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.05), mat('#f0e8c0'));
      tooth.position.set(s * 0.05, 0.62, 1.6);
      g.add(tooth);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.6, 4), fur);
      leg.position.set(s * 0.5, 0.3, 0.5);
      g.add(leg);
      const leg2 = leg.clone();
      leg2.position.z = -0.6;
      g.add(leg2);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 1.8, 4), mat('#c89090'));
    tail.rotation.x = 1.3;
    tail.position.set(0, 0.6, -1.6);
    g.add(tail);
    return g;
  },
  bakterie() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.7, 4, 8), mat('#c8e03a', { emissive: new THREE.Color('#3a5a00'), transparent: true, opacity: 0.9 }));
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.6;
    g.add(body);
    for (let i = 0; i < 5; i++) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (i % 2) * 0.04, 5, 3), mat('#6a8a00'));
      spot.position.set(-0.4 + i * 0.2, 0.6 + Math.sin(i * 2) * 0.25, 0.3);
      g.add(spot);
    }
    // flagella
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.7, 3), mat('#e8ff8a'));
      const a = (i / 6) * Math.PI * 2;
      f.position.set(-0.85, 0.6 + Math.sin(a) * 0.2, Math.cos(a) * 0.2);
      f.rotation.z = Math.PI / 2 + Math.sin(a) * 0.5;
      f.name = 'flag';
      g.add(f);
    }
    eyes(g, 0.3, 0.75, 0.32, 0.09, '#2a0a00', '#ffff9a');
    return g;
  },
  imp() {
    const g = new THREE.Group();
    const red = mat('#c41a1a', { emissive: new THREE.Color('#3a0000') });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 5), red);
    body.scale.set(1, 1.2, 0.9);
    body.position.y = 0.75;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), red);
    head.position.y = 1.3;
    g.add(head);
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 4), mat('#1a1a1a'));
      horn.position.set(s * 0.17, 1.6, 0);
      horn.rotation.z = -s * 0.4;
      g.add(horn);
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 3), mat('#5a0a0a', { side: THREE.DoubleSide }));
      wing.scale.z = 0.1;
      wing.position.set(s * 0.5, 1.0, -0.25);
      wing.rotation.z = s * 1.1;
      g.add(wing);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.4, 4), red);
      leg.position.set(s * 0.15, 0.2, 0);
      g.add(leg);
    }
    const fork = new THREE.Group();
    fork.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 4), mat('#3a3a3a')));
    for (const x of [-0.12, 0, 0.12]) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 3), mat('#3a3a3a'));
      t.position.set(x, 0.75, 0);
      fork.add(t);
    }
    fork.position.set(0.45, 0.9, 0.2);
    g.add(fork);
    eyes(g, 0, 1.33, 0.24, 0.07, '#ffd000', '#2a0000');
    return g;
  },
  alien() {
    const g = new THREE.Group();
    const skin = mat('#9ab8a0');
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.8, 6), skin);
    body.position.y = 0.6;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), skin);
    head.scale.set(1, 1.25, 0.95);
    head.position.y = 1.35;
    g.add(head);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 4), shinyMat('#0a0a0a'));
      eye.scale.set(0.8, 1.4, 0.5);
      eye.rotation.z = s * 0.5;
      eye.position.set(s * 0.17, 1.38, 0.33);
      g.add(eye);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 4), skin);
      arm.position.set(s * 0.3, 0.7, 0.15);
      arm.rotation.x = -0.9;
      g.add(arm);
    }
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.4, 6), mat('#ff5aff', { emissive: new THREE.Color('#6a0a6a') }));
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0.3, 0.6, 0.5);
    g.add(gun);
    const antenna = new THREE.Mesh(new THREE.SphereGeometry(0.06, 4, 3), basicMat('#7cff4f'));
    antenna.position.set(0, 1.95, 0);
    g.add(antenna);
    return g;
  },
  lavaklumpen() {
    const g = new THREE.Group();
    const rock = mat('#2a0a00', { emissive: new THREE.Color('#ff3a00') });
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), rock);
    core.position.y = 0.55;
    g.add(core);
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 2) * 0.08, 0), mat('#1a0500'));
      const a = (i / 5) * Math.PI * 2;
      c.position.set(Math.cos(a) * 0.45, 0.5 + Math.sin(i) * 0.3, Math.sin(a) * 0.45);
      g.add(c);
    }
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 4, 3), basicMat('#ffd000'));
    glow.position.set(0, 1.15, 0);
    glow.name = 'fuse';
    g.add(glow);
    eyes(g, 0, 0.7, 0.45, 0.08, '#000000', '#ffd000');
    return g;
  },
  panzerkaefer() {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5a2a10'));
    shell.scale.set(1, 0.8, 1.3);
    shell.position.y = 0.45;
    g.add(shell);
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.7, 0.3, 8), mat('#2a1408'));
    belly.scale.z = 1.3;
    belly.position.y = 0.4;
    g.add(belly);
    // the shield: a dented toilet lid held in front
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 10), mat('#d8d8cc'));
    lid.rotation.x = Math.PI / 2;
    lid.position.set(0, 0.8, 1.15);
    lid.name = 'shield';
    g.add(lid);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 3), mat('#1a0a04'));
        leg.rotation.z = s * 1.1;
        leg.position.set(s * 0.8, 0.3, 0.5 - i * 0.5);
        g.add(leg);
      }
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 3), mat('#1a0a04'));
      ant.rotation.x = 0.9;
      ant.position.set(s * 0.25, 1.4, 0.9);
      g.add(ant);
    }
    eyes(g, 0, 1.0, 0.95, 0.08, '#000000', '#ffcf3a');
    return g;
  },
  kloakenfliege() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 4), mat('#1a2a1a'));
    body.scale.z = 1.4;
    body.position.y = 0.5;
    g.add(body);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), basicMat('#c8e8ff'));
      wing.material.transparent = true;
      wing.material.opacity = 0.6;
      wing.material.side = THREE.DoubleSide;
      wing.rotation.x = -Math.PI / 2;
      wing.position.set(s * 0.35, 0.72, -0.05);
      wing.name = 'wing';
      g.add(wing);
    }
    eyes(g, 0, 0.6, 0.3, 0.09, '#000000', '#ff2a2a');
    return g;
  },
  schleimmoerser() {
    const g = new THREE.Group();
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), mat('#4a8a1a', { emissive: new THREE.Color('#183a00') }));
    blob.scale.y = 0.75;
    blob.position.y = 0.55;
    g.add(blob);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.9, 7), mat('#5a5a62'));
    pipe.rotation.x = -0.6;
    pipe.position.set(0, 1.1, 0.25);
    g.add(pipe);
    const goo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 5, 4), basicMat('#b6ff00'));
    goo.position.set(0, 1.5, 0.5);
    g.add(goo);
    eyes(g, 0, 0.75, 0.6, 0.09);
    return g;
  },
};
