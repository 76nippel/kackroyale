// Hygiene-themed enemies and bosses with simple state-machine AI.
import * as THREE from 'three';
import { mat, basicMat, shinyMat, emojiSprite } from '../render/ps1.js';
import { enemyElement, elIcon } from '../creatures/ElementSystem.js';
import { buildToilet } from '../lobby/Lobby.js';
import { BIOME_ENEMY_TYPES, BIOME_ENEMY_BUILDERS } from '../arena/BiomeEnemies.js';
import { NEW_BOSS_TYPES, NEW_BOSS_BUILDERS, OLD_BOSS_ATTACKS } from '../arena/BossSystem.js';

export const ENEMY_TYPES = {
  ratte:     { name: 'Kanalratte', hp: 22, dmg: 6, speed: 5.2, radius: 0.5, xp: 6, score: 10, cooldown: 1.0, range: 1.3, weak: 'gift', minWave: 1, weight: 5 },
  buerste:   { name: 'Klobürsten-Krieger', hp: 42, dmg: 11, speed: 3.4, radius: 0.6, xp: 10, score: 20, cooldown: 3.0, range: 1.5, weak: 'feuer', minWave: 2, weight: 3, ai: 'charge' },
  seife:     { name: 'Seifenspucker', hp: 28, dmg: 7, speed: 3.0, radius: 0.55, xp: 9, score: 20, cooldown: 2.2, range: 11, weak: 'strom', minWave: 3, weight: 2.5, ai: 'ranged' },
  duftbombe: { name: 'Duftbaum-Bomber', hp: 16, dmg: 22, speed: 6.2, radius: 0.5, xp: 8, score: 15, cooldown: 0, range: 1.8, weak: 'eis', minWave: 4, weight: 2, ai: 'kamikaze' },
  roboter:   { name: 'Putzroboter', hp: 95, dmg: 15, speed: 2.3, radius: 0.95, xp: 20, score: 40, cooldown: 1.6, range: 1.9, weak: 'strom', minWave: 6, weight: 1.6 },
  ...BIOME_ENEMY_TYPES,
};

export const BOSS_TYPES = {
  kloschuessel: { name: 'König Kloschüssel', hp: 850, dmg: 22, speed: 2.6, radius: 2.0, xp: 150, score: 500, range: 3.2, weak: 'feuer' },
  desinfektor:  { name: 'Der Desinfektor', hp: 780, dmg: 16, speed: 3.2, radius: 1.6, xp: 160, score: 550, range: 3.0, weak: 'gift' },
  puempel:      { name: 'Mega-Pümpel', hp: 950, dmg: 26, speed: 3.0, radius: 1.5, xp: 170, score: 600, range: 3.0, weak: 'schleim' },
};
for (const [k, v] of Object.entries(OLD_BOSS_ATTACKS)) Object.assign(BOSS_TYPES[k], v);
Object.assign(BOSS_TYPES, NEW_BOSS_TYPES);
export const BOSS_ORDER = ['kloschuessel', 'desinfektor', 'puempel'];

// ---------- models ----------
function eyesOn(g, x, y, z, s, color = '#ff2a2a') {
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(s, 6, 4), mat('#ffffff'));
    e.position.set(x + side * s * 1.3, y, z);
    g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(s * 0.5, 5, 3), mat(color));
    p.position.set(x + side * s * 1.3, y, z + s * 0.7);
    g.add(p);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(s * 2, s * 0.4, s * 0.4), mat('#111111'));
    brow.position.set(x + side * s * 1.3, y + s * 1.1, z + s * 0.3);
    brow.rotation.z = side * -0.5;
    g.add(brow);
  }
}

const builders = {
  ratte() {
    const g = new THREE.Group();
    const fur = mat('#6a6a72');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 5), fur);
    body.scale.set(0.8, 0.7, 1.3);
    body.position.y = 0.4;
    g.add(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), fur);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.48, 0.65);
    g.add(head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 4, 3), mat('#f08ca0'));
    nose.position.set(0, 0.48, 0.95);
    g.add(nose);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CircleGeometry(0.15, 6), mat('#f0a0b0', { side: THREE.DoubleSide }));
      ear.position.set(s * 0.2, 0.75, 0.45);
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 4, 3), basicMat('#ff1a1a'));
      eye.position.set(s * 0.12, 0.6, 0.72);
      g.add(eye);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.0, 4), mat('#f0a0b0'));
    tail.rotation.x = 1.2;
    tail.position.set(0, 0.35, -0.9);
    g.add(tail);
    return g;
  },
  buerste() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), mat('#f0f0f0'));
    handle.position.y = 0.55;
    g.add(handle);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.7, 8), mat('#3a6ad8'));
    head.position.y = 1.35;
    g.add(head);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 3), mat('#2a4aa8'));
      b.position.set(Math.cos(a) * 0.42, 1.35 + ((i % 3) - 1) * 0.2, Math.sin(a) * 0.42);
      b.rotation.z = -Math.cos(a) * Math.PI / 2;
      b.rotation.x = Math.sin(a) * Math.PI / 2;
      g.add(b);
    }
    eyesOn(g, 0, 1.45, 0.36, 0.1);
    return g;
  },
  seife() {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.7, 2, 2, 2), shinyMat('#ff9ac8'));
    bar.position.y = 0.4;
    g.add(bar);
    eyesOn(g, 0, 0.55, 0.36, 0.1, '#1a1a1a');
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.04, 4, 8), mat('#5a1a3a'));
    mouth.position.set(0, 0.3, 0.37);
    g.add(mouth);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 + i * 0.03, 0), mat('#e0f8ff', { transparent: true, opacity: 0.6 }));
      b.position.set(-0.4 + i * 0.25, 0.85 + (i % 2) * 0.15, 0);
      g.add(b);
    }
    return g;
  },
  duftbombe() {
    const g = new THREE.Group();
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 3), mat('#2aa83a'));
    tree.scale.z = 0.25;
    tree.position.y = 0.9;
    g.add(tree);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.05), mat('#2aa83a'));
    trunk.position.y = 0.15;
    g.add(trunk);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 3), mat('#f0f0f0'));
    str.position.y = 1.75;
    g.add(str);
    const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.08, 4, 3), basicMat('#ffd000'));
    fuse.position.y = 2.0;
    g.add(fuse);
    eyesOn(g, 0, 0.9, 0.12, 0.08);
    fuse.name = 'fuse';
    return g;
  },
  roboter() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.35, 10), mat('#d8d8e0'));
    base.position.y = 0.25;
    g.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), shinyMat('#3a3a4a'));
    dome.position.y = 0.42;
    g.add(dome);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.1), basicMat('#ff2a2a'));
    visor.position.set(0, 0.7, 0.5);
    g.add(visor);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.9), mat('#8a8a9a'));
      arm.position.set(s * 0.8, 0.5, 0.4);
      g.add(arm);
      const sponge = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.3), mat('#ffe03a'));
      sponge.position.set(s * 0.8, 0.5, 0.9);
      g.add(sponge);
    }
    return g;
  },
};

Object.assign(builders, BIOME_ENEMY_BUILDERS);

const bossBuilders = {
  ...NEW_BOSS_BUILDERS,
  kloschuessel() {
    const g = buildToilet();
    g.scale.setScalar(3.2);
    const crown = new THREE.Group();
    const gm = shinyMat('#ffcf30', { emissive: new THREE.Color('#5a3a00') });
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 8, 1, true), gm));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), gm);
      c.position.set(Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3);
      crown.add(c);
    }
    crown.position.set(0, 1.25, -0.42);
    g.add(crown);
    eyesOn(g, 0, 0.9, -0.28, 0.08);
    return g;
  },
  desinfektor() {
    const g = new THREE.Group();
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 3.0, 10), mat('#4ab8ff', { transparent: true, opacity: 0.85 }));
    bottle.position.y = 1.5;
    g.add(bottle);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 1.8, 10), mat('#2a7aff', { emissive: new THREE.Color('#0a2a6a') }));
    liquid.position.y = 1.0;
    g.add(liquid);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 1.6), mat('#f0f0f0'));
    head.position.set(0, 3.4, 0.3);
    g.add(head);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.5, 6), mat('#e83a3a'));
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 3.4, 1.3);
    g.add(nozzle);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.2), mat('#e83a3a'));
    trigger.position.set(0, 2.8, 0.9);
    trigger.rotation.x = 0.4;
    g.add(trigger);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), mat('#ffffff'));
    label.position.set(0, 1.6, 1.0);
    g.add(label);
    eyesOn(g, 0, 2.2, 1.0, 0.15);
    return g;
  },
  puempel() {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c41a1a', { side: THREE.DoubleSide }));
    cup.rotation.x = Math.PI;
    cup.position.y = 1.4;
    g.add(cup);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 6), mat('#a8743a'));
    stick.position.y = 3.2;
    g.add(stick);
    eyesOn(g, 0, 0.9, 1.25, 0.16);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.1), mat('#2a0505'));
    mouth.position.set(0, 0.5, 1.3);
    g.add(mouth);
    return g;
  },
};

const protoCache = {};
function makeModel(type) {
  if (!protoCache[type]) protoCache[type] = builders[type]();
  const m = protoCache[type].clone();
  // own materials so hit flashes don't affect every clone (geometry stays shared)
  m.traverse((o) => { if (o.material) o.material = o.material.clone(); });
  return m;
}

function collectMaterials(model) {
  const list = [];
  model.traverse((o) => {
    if (o.material && o.material.emissive) {
      o.material.userData.base = o.material.emissive.clone();
      list.push(o.material);
    }
  });
  return list;
}

const FLASH = new THREE.Color(1, 1, 1);
const tmp = new THREE.Vector3();

export class Enemy {
  constructor(arena, type, pos, wave, isBoss = false, elite = false) {
    const def = isBoss ? BOSS_TYPES[type] : ENEMY_TYPES[type];
    this.arena = arena;
    this.type = type;
    this.def = def;
    this.isBoss = isBoss;
    // bosses appear every 5 waves; cycle = how many bosses came before
    const cycle = isBoss ? Math.max(0, Math.floor(wave / 5) - 1) : 0;
    const hpScale = isBoss ? 1 + cycle * 0.55 : 1 + (wave - 1) * 0.16;
    this.elite = elite && !isBoss;
    this.maxHp = Math.round(def.hp * hpScale * (this.elite ? 3 : 1));
    this.hp = this.maxHp;
    this.dmg = def.dmg * (1 + (wave - 1) * 0.07) * (this.elite ? 1.4 : 1);
    this.phase = 1;
    this.speed = def.speed * (1 + Math.min(0.4, (wave - 1) * 0.015));
    this.radius = def.radius;
    this.pos = pos.clone();
    this.vel = new THREE.Vector3();
    this.knock = new THREE.Vector3();
    this.y = 0;
    this.vy = 0;
    this.cooldown = 1 + Math.random();
    this.state = 'chase';
    this.stateTime = 0;
    this.status = { burn: 0, poison: 0, slow: 0, stun: 0, burnDps: 0, poisonDps: 0, infect: 0 };
    this.dead = false;
    this.cycle = cycle;
    this.model = isBoss ? bossBuilders[type]() : makeModel(type);
    if (this.elite) {
      // golden glow + crown of light: easy to spot, worth a crystal
      this.model.scale.multiplyScalar(1.35);
      this.radius *= 1.3;
      this.model.traverse((o) => { if (o.material?.emissive) o.material.emissive.set('#6a4a00'); });
      const aura = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 4, 14), basicMat('#ffd23f'));
      aura.rotation.x = Math.PI / 2;
      aura.position.y = 2.1;
      aura.name = 'eliteAura';
      this.model.add(aura);
    }
    // element: decides weak / resisted hits both ways (shown as a small icon over the head)
    this.element = enemyElement(def, arena.biomeId);
    const tag = emojiSprite(elIcon(this.element), isBoss ? 0.5 : 0.38);
    tag.position.y = isBoss ? 3.4 : 2.0;
    tag.name = 'elementTag';
    this.model.add(tag);
    this.mats = collectMaterials(this.model);
    this.flash = 0;
    this.model.position.copy(this.pos);
    this.baseScale = this.model.scale.x; // bosses can be built pre-scaled
    this.spawnAnim = 0;
    arena.scene.add(this.model);
  }

  get alive() {
    return !this.dead;
  }

  hitFlash() {
    this.flash = 1;
  }

  update(dt) {
    const a = this.arena;
    const p = a.player;
    this.stateTime += dt;
    this.cooldown -= dt;
    this.spawnAnim = Math.min(1, this.spawnAnim + dt * 2.5);

    // status effects
    const st = this.status;
    if (st.burn > 0) {
      st.burn -= dt;
      a.combat.tickDamage(this, st.burnDps * dt, '#ff7a2a');
      if (Math.random() < dt * 8) a.particles.emit(this.pos.clone().setY(this.y + 1), { count: 1, color: ['#ff5a1f', '#ffd000'], speed: 1, gravity: -3, life: 0.5, size: 0.15 });
    }
    if (st.poison > 0) {
      st.poison -= dt;
      a.combat.tickDamage(this, st.poisonDps * dt, '#b45aff');
      if (Math.random() < dt * 5) a.particles.emit(this.pos.clone().setY(this.y + 1), { count: 1, color: '#9b4dd1', speed: 0.6, gravity: -1, life: 0.7, size: 0.15 });
    }
    if (this.dead) return;
    st.slow = Math.max(0, st.slow - dt);
    st.stun = Math.max(0, st.stun - dt);
    st.infect = Math.max(0, st.infect - dt);
    if (st.infect > 0 && Math.random() < dt * 4) a.particles.emit(this.pos.clone().setY(this.y + 1.2), { count: 1, color: '#c8e03a', speed: 0.5, gravity: -1, life: 0.6, size: 0.12 });

    const toPlayer = tmp.subVectors(p.pos, this.pos);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    const dir = dist > 0.001 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);
    let speed = this.speed * (st.slow > 0 ? 0.45 : 1) * (a.inSlime(this.pos) ? 0.6 : 1);
    const move = new THREE.Vector3();

    if (st.stun > 0 || p.dead) {
      speed = 0;
    } else if (this.isBoss) {
      this.bossAI(dt, dir, dist, move);
    } else {
      switch (this.def.ai) {
        case 'charge': this.chargeAI(dt, dir, dist, move); break;
        case 'ranged': this.rangedAI(dt, dir, dist, move); break;
        case 'kamikaze': this.kamikazeAI(dt, dir, dist, move); break;
        case 'swarm': this.swarmAI(dt, dir, dist, move); break;
        case 'mortar': this.mortarAI(dt, dir, dist, move); break;
        default: this.meleeAI(dt, dir, dist, move);
      }
    }

    // separation from other enemies
    for (const o of a.enemies) {
      if (o === this || o.dead) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z;
      const d2 = dx * dx + dz * dz;
      const min = this.radius + o.radius;
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        move.x += (dx / d) * (min - d) * 3;
        move.z += (dz / d) * (min - d) * 3;
      }
    }

    this.vel.copy(move).multiplyScalar(speed);
    this.pos.addScaledVector(this.vel, dt);
    this.pos.addScaledVector(this.knock, dt);
    this.knock.multiplyScalar(Math.max(0, 1 - dt * 6));
    // vertical (knock-ups, boss leaps)
    if (this.y > 0 || this.vy > 0) {
      this.vy -= 30 * dt;
      this.y = Math.max(0, this.y + this.vy * dt);
      if (this.y === 0) this.vy = 0;
    }
    a.resolveCollision(this.pos, this.radius);

    // visuals
    const m = this.model;
    m.position.set(this.pos.x, this.y + (this.def.floats ? 0.8 + Math.sin(a.time * 2) * 0.4 : 0), this.pos.z);
    if (this.faceDir) m.rotation.y = Math.atan2(this.faceDir.x, this.faceDir.z);
    else if (dist > 0.1) m.rotation.y = Math.atan2(dir.x, dir.z);
    const wob = this.vel.lengthSq() > 0.1 ? Math.sin(a.time * 14 + this.pos.x) * 0.08 : 0;
    const sc = (0.2 + 0.8 * this.spawnAnim) * this.baseScale;
    m.scale.set(sc * (1 - wob), sc * (1 + wob), sc * (1 - wob));
    if (this.windup) m.position.x += (Math.random() - 0.5) * 0.12;
    if (this.elite) m.getObjectByName('eliteAura').rotation.z = a.time * 3;
    this.flash = Math.max(0, this.flash - dt * 8);
    for (const mt of this.mats) {
      mt.emissive.copy(mt.userData.base);
      if (this.flash > 0) mt.emissive.lerp(FLASH, this.flash);
      else if (st.slow > 0) mt.emissive.setRGB(0.1, 0.25, 0.4);
    }
  }

  meleeAI(dt, dir, dist, move) {
    if (dist > this.def.range * 0.8) move.copy(dir);
    if (dist < this.def.range + this.arena.player.radius && this.cooldown <= 0) {
      this.cooldown = this.def.cooldown;
      this.model.position.addScaledVector(dir, 0.3);
      this.arena.combat.damagePlayer(this.dmg, this);
    }
  }

  chargeAI(dt, dir, dist, move) {
    const a = this.arena;
    if (this.state === 'chase') {
      move.copy(dir);
      if (dist < 9 && this.cooldown <= 0) { this.state = 'windup'; this.stateTime = 0; this.windup = true; this.lock = dir.clone(); }
      else if (dist < this.def.range && this.cooldown <= 0) { this.cooldown = 1; a.combat.damagePlayer(this.dmg * 0.6, this); }
    } else if (this.state === 'windup') {
      this.faceDir = this.lock;
      if (this.stateTime > 0.55) { this.state = 'dash'; this.stateTime = 0; this.windup = false; this.hitDone = false; }
    } else if (this.state === 'dash') {
      move.copy(this.lock).multiplyScalar(4.2);
      if (Math.random() < 0.5) a.particles.emit(this.pos.clone().setY(0.3), { count: 1, color: '#d8d8d8', speed: 1, life: 0.4, size: 0.2 });
      if (!this.hitDone && dist < this.radius + a.player.radius + 0.4) {
        this.hitDone = true;
        a.combat.damagePlayer(this.dmg, this, this.lock.clone().multiplyScalar(10));
      }
      if (this.stateTime > 0.5) { this.state = 'chase'; this.cooldown = this.def.cooldown; this.faceDir = null; }
    }
  }

  rangedAI(dt, dir, dist, move) {
    const a = this.arena;
    if (dist > 10) move.copy(dir);
    else if (dist < 6) move.copy(dir).negate();
    else move.set(-dir.z, 0, dir.x).multiplyScalar(Math.sin(this.stateTime * 0.8 + this.pos.x) > 0 ? 0.6 : -0.6);
    if (dist < 14 && this.cooldown <= 0) {
      this.cooldown = this.def.cooldown * (0.8 + Math.random() * 0.4);
      const from = this.pos.clone().setY(0.6);
      const target = a.player.pos.clone().addScaledVector(a.player.vel, 0.4).setY(0.8);
      const v = target.sub(from).normalize().multiplyScalar(9);
      a.combat.spawnProjectile({ pos: from, vel: v, owner: 'enemy', src: this, dmg: this.dmg, color: this.def.shot || '#e0f8ff', radius: 0.35, life: 3 });
      a.audio.play('bubble');
    }
  }

  // circle the player, then dive in for one bite
  swarmAI(dt, dir, dist, move) {
    const a = this.arena;
    for (const w of this.model.children) if (w.name === 'wing') w.rotation.y = Math.sin(a.time * 60) * 0.6;
    if (this.state === 'dive') {
      move.copy(this.lock).multiplyScalar(2.2);
      if (!this.hitDone && dist < this.radius + a.player.radius + 0.3) { this.hitDone = true; a.combat.damagePlayer(this.dmg, this); }
      if (this.stateTime > 0.6) { this.state = 'chase'; this.stateTime = 0; this.cooldown = this.def.cooldown * (0.7 + Math.random() * 0.6); }
      return;
    }
    // orbit: tangent plus a pull towards a 4.5 m ring
    const side = this.pos.x > 0 ? 1 : -1;
    move.set(-dir.z * side, 0, dir.x * side).addScaledVector(dir, (dist - 4.5) * 0.5);
    if (this.cooldown <= 0 && dist < 8) { this.state = 'dive'; this.stateTime = 0; this.hitDone = false; this.lock = dir.clone(); a.audio.play('bubble'); }
  }

  // keep distance, mark the player's spot, slime lands there a moment later
  mortarAI(dt, dir, dist, move) {
    const a = this.arena;
    if (dist > 14) move.copy(dir);
    else if (dist < 8) move.copy(dir).negate();
    if (dist < this.def.range && this.cooldown <= 0) {
      this.cooldown = this.def.cooldown * (0.8 + Math.random() * 0.4);
      const tp = a.player.pos.clone().addScaledVector(a.player.vel, 0.5).setY(0);
      a.addWarning(tp.clone(), 2.2, 1.1);
      a.particles.emit(this.pos.clone().setY(1.6), { count: 10, color: ['#b6ff00', '#4a8a1a'], speed: 3, up: 3, life: 0.6, size: 0.2 });
      a.audio.play('gurgle');
      a.later(1.1, () => {
        if (this.dead) return;
        a.particles.emit(tp.clone().setY(0.4), { count: 24, color: ['#b6ff00', '#4a8a1a'], speed: 5, up: 1.5, life: 0.6, size: 0.25 });
        a.combat.shockwave(tp, 2.2, this.dmg, 'enemy', { color: ['#b6ff00'] });
        a.hazards.addPool(tp, 1.6, 3, this.dmg * 0.3, '#b6ff00');
      });
    }
  }

  kamikazeAI(dt, dir, dist, move) {
    const a = this.arena;
    if (this.state === 'chase') {
      move.copy(dir);
      if (dist < this.def.range) { this.state = 'fuse'; this.stateTime = 0; }
    } else if (this.state === 'fuse') {
      move.copy(dir).multiplyScalar(0.3);
      const fuse = this.model.getObjectByName('fuse');
      if (fuse) fuse.visible = Math.sin(this.stateTime * 40) > 0;
      this.flash = Math.sin(this.stateTime * 30) > 0 ? 0.8 : 0;
      if (this.stateTime > 0.65) a.combat.killEnemy(this, false);
    }
  }

  // Bosses: chase + rotating special attacks
  bossAI(dt, dir, dist, move) {
    const a = this.arena;
    const c = a.combat;
    if (this.phase === 1 && this.hp < this.maxHp * 0.5) this.enterPhase2();
    else if (this.phase === 2 && this.hp < this.maxHp * 0.25) this.enterPhase3();
    if (this.state === 'chase') {
      move.copy(dir);
      if (dist < this.def.range + a.player.radius && this.cooldown <= 0) {
        this.cooldown = 1.3;
        c.damagePlayer(this.dmg, this, dir.clone().multiplyScalar(12));
        this.model.position.addScaledVector(dir, 0.6);
      }
      if (this.stateTime > [0, 4.5, 2.8, 1.8][this.phase]) {
        const attacks = this.phase >= 2 ? [...this.def.attacks, ...(this.def.phase2 || [])] : this.def.attacks;
        let next = attacks[Math.floor(Math.random() * attacks.length)];
        if (next === this.lastAttack) next = attacks[Math.floor(Math.random() * attacks.length)];
        this.lastAttack = next;
        this.state = next;
        this.stateTime = 0;
        this.acted = false;
        if (this.state === 'leap' || this.state === 'slam') {
          this.target = a.player.pos.clone();
          a.addWarning(this.state === 'slam' ? this.pos.clone() : this.target.clone(), this.state === 'slam' ? 7 : 5, 1.0);
        }
      }
      return;
    }
    const t = this.stateTime;
    switch (this.state) {
      case 'slam': // jump in place, shockwave
        if (t < 0.3) this.windup = true;
        if (t > 0.3 && !this.acted) { this.windup = false; this.vy = 14; this.acted = true; }
        if (this.acted && this.y === 0 && t > 0.6 && !this.landed) {
          this.landed = true;
          c.shockwave(this.pos, 7, this.dmg * 1.1, 'enemy');
          a.audio.play('bossSlam');
          a.shake(1.2);
        }
        if (t > 1.6) this.endAttack();
        break;
      case 'leap': // jump onto player's old position
        if (t < 0.35) { this.windup = true; break; }
        if (!this.acted) { this.windup = false; this.vy = 16; this.acted = true; this.leapFrom = this.pos.clone(); }
        if (t < 1.4 && this.y > 0) {
          const k = Math.min(1, (t - 0.35) / 0.95);
          this.pos.lerpVectors(this.leapFrom, this.target, k);
        }
        if (this.acted && this.y === 0 && t > 0.7 && !this.landed) {
          this.landed = true;
          c.shockwave(this.pos, 5, this.dmg * 1.3, 'enemy');
          a.audio.play('bossSlam');
          a.shake(1.4);
        }
        if (t > 1.8) this.endAttack();
        break;
      case 'summon':
        if (!this.acted) {
          this.acted = true;
          a.audio.play('bossRoar');
          const n = 3 + Math.min(4, this.cycle);
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * Math.PI * 2;
            a.spawnEnemy(this.def.summon || 'ratte', this.pos.clone().add(new THREE.Vector3(Math.cos(ang) * 3, 0, Math.sin(ang) * 3)));
          }
        }
        if (t > 1.2) this.endAttack();
        break;
      case 'suck': // pulls the player in
        this.faceDir = dir;
        if (t < 2.4) {
          a.player.external.addScaledVector(dir, -22 * dt);
          if (Math.random() < 0.6) a.particles.emit(a.player.pos.clone().setY(1), { count: 2, color: '#a0c8ff', speed: 1, life: 0.6, size: 0.15, vx: -dir.x * 8, vz: -dir.z * 8, gravity: 0 });
          if (dist < this.radius + 1.6 && this.cooldown <= 0) { this.cooldown = 0.6; c.damagePlayer(this.dmg * 0.6, this); }
        }
        if (t > 2.6) this.endAttack();
        break;
      case 'fan':
        this.faceDir = dir;
        if (t > 0.4 && !this.acted) {
          this.acted = true;
          const n = 12 + Math.min(12, this.cycle * 2);
          const base = Math.atan2(dir.x, dir.z);
          for (let i = 0; i < n; i++) {
            const ang = base + (i / (n - 1) - 0.5) * Math.PI * 0.9;
            c.spawnProjectile({ pos: this.pos.clone().setY(1.2), vel: new THREE.Vector3(Math.sin(ang) * 10, 0, Math.cos(ang) * 10), owner: 'enemy', src: this, dmg: this.dmg * 0.6, color: '#c8f0ff', radius: 0.4, life: 3 });
          }
          a.audio.play('shoot');
        }
        if (t > 1.0) this.endAttack();
        break;
      case 'spray': // damaging cone in front for 1.6s
        if (!this.sprayDir) this.sprayDir = dir.clone();
        this.sprayDir.lerp(dir, dt * 1.5).normalize();
        this.faceDir = this.sprayDir;
        if (t > 0.4 && t < 2.0) {
          const nozzle = this.pos.clone().setY(2.5).addScaledVector(this.sprayDir, 1.5);
          a.particles.emit(nozzle, { count: 4, color: ['#c8f0ff', '#ffffff', '#7ac8ff'], speed: 0.5, vx: this.sprayDir.x * 14, vz: this.sprayDir.z * 14, vy: -3, life: 0.6, size: 0.3, gravity: 2, drag: 0.5 });
          const ang = Math.acos(Math.max(-1, Math.min(1, this.sprayDir.dot(dir))));
          if (dist < 9 && ang < 0.45 && this.cooldown <= 0) { this.cooldown = 0.35; c.damagePlayer(this.dmg * 0.45, this); }
          if (Math.random() < dt * 4) a.audio.play('fire', { gap: 0.3 });
        }
        if (t > 2.2) { this.sprayDir = null; this.endAttack(); }
        break;
      case 'spin':
        this.model.rotation.y += dt * 20;
        this.faceDir = null;
        move.copy(dir).multiplyScalar(0.7);
        if (t > 0.3 && t < 2.3 && dist < 4.5 && this.cooldown <= 0) { this.cooldown = 0.45; c.damagePlayer(this.dmg * 0.55, this, dir.clone().multiplyScalar(8)); }
        if (Math.random() < 0.5) a.particles.emit(this.pos.clone().setY(1), { count: 2, color: '#c41a1a', speed: 6, up: 0, life: 0.4, size: 0.2 });
        if (t > 2.4) this.endAttack();
        break;
      case 'charge': // lock on, then ram through the arena
        if (t < 0.7) {
          this.windup = true;
          this.lock = dir.clone();
          this.faceDir = this.lock;
          break;
        }
        this.windup = false;
        if (t < 1.5) {
          move.copy(this.lock).multiplyScalar(4.5);
          if (Math.random() < 0.6) a.particles.emit(this.pos.clone().setY(0.4), { count: 2, color: this.def.color || '#ffffff', speed: 2, life: 0.4, size: 0.3 });
          if (dist < this.radius + a.player.radius + 0.5 && this.cooldown <= 0) { this.cooldown = 0.8; c.damagePlayer(this.dmg * 1.2, this, this.lock.clone().multiplyScalar(16)); }
        }
        if (t > 1.8) this.endAttack();
        break;
      case 'nova': { // 360° ring of projectiles, twice in phase 2
        const waves = this.phase >= 2 ? 2 : 1;
        const fired = this.novaFired || 0;
        if (fired < waves && t > 0.5 + fired * 0.6) {
          this.novaFired = fired + 1;
          const n = 18 + this.cycle * 2;
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * Math.PI * 2 + fired * 0.17;
            c.spawnProjectile({ pos: this.pos.clone().setY(1.2), vel: new THREE.Vector3(Math.cos(ang) * 8, 0, Math.sin(ang) * 8), owner: 'enemy', src: this, dmg: this.dmg * 0.5, color: this.def.color || '#ffffff', radius: 0.38, life: 3.5 });
          }
          a.audio.play('shoot');
          a.particles.ring(this.pos.clone().setY(1), { count: 30, color: this.def.color || '#ffffff', speed: 8, life: 0.4, size: 0.3 });
        }
        if (t > 0.6 + waves * 0.6) { this.novaFired = 0; this.endAttack(); }
        break;
      }
      case 'rain': // strikes from above around the player
        if (!this.acted) {
          this.acted = true;
          a.audio.play('bossRoar');
          const n = this.phase >= 2 ? 8 : 5;
          for (let i = 0; i < n; i++) {
            const tp = a.player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 12));
            if (i === 0) tp.copy(a.player.pos);
            const delay = 0.9 + i * 0.15;
            a.addWarning(tp, 2.4, delay);
            a.later(delay, () => {
              if (this.dead) return;
              a.particles.emit(tp.clone().setY(0.5), { count: 30, color: [this.def.color || '#ffffff', '#ffffff'], speed: 6, up: 1.5, life: 0.7, size: 0.3 });
              c.shockwave(tp, 2.4, this.dmg * 0.8, 'enemy', { color: [this.def.color || '#ffffff'] });
              a.audio.play('explosion');
            });
          }
        }
        if (t > 2.2) this.endAttack();
        break;
      case 'pools': // hazardous puddles near the player
        if (!this.acted) {
          this.acted = true;
          a.audio.play('gurgle');
          for (let i = 0; i < 3; i++) {
            const pp = a.player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8));
            a.hazards.addPool(pp, 2.6, 7, this.dmg * 0.6, this.def.color || '#b6ff00');
          }
        }
        if (t > 1.0) this.endAttack();
        break;
      default:
        this.endAttack();
    }
  }

  enterPhase2() {
    const a = this.arena;
    this.phase = 2;
    this.speed *= 1.3;
    this.baseScale *= 1.1;
    for (const mt of this.mats) mt.userData.base.lerp(new THREE.Color('#8a0000'), 0.5);
    a.hud.banner(`${this.def.name}: PHASE 2`, 'Er wird wütend!');
    a.audio.play('bossRoar');
    a.shake(1.2);
    a.flashScreen('#ff0000');
    a.particles.emit(this.pos.clone().setY(2), { count: 120, color: [this.def.color || '#ff0000', '#ffffff'], speed: 10, up: 1, life: 1.2, size: 0.35 });
    this.endAttack();
  }

  // last quarter: faster, attacks back to back, calls help once
  enterPhase3() {
    const a = this.arena;
    this.phase = 3;
    this.speed *= 1.15;
    this.dmg *= 1.15;
    for (const mt of this.mats) mt.userData.base.lerp(new THREE.Color('#ff3a00'), 0.4);
    a.hud.banner(`${this.def.name}: RASEREI`, 'Letzte Phase – gleich hast du ihn!');
    a.audio.play('bossRoar');
    a.shake(1.5);
    a.flashScreen('#ff6a00');
    for (let i = 0; i < 3; i++) a.spawnEnemy(a.randomEnemyType(), this.pos.clone().add(new THREE.Vector3(Math.cos(i * 2.1) * 4, 0, Math.sin(i * 2.1) * 4)));
    this.endAttack();
  }

  endAttack() {
    this.state = 'chase';
    this.stateTime = 0;
    this.windup = false;
    this.faceDir = null;
    this.landed = false;
    this.acted = false;
    this.cooldown = 0.8;
  }

  dispose() {
    this.model.removeFromParent();
    // enemy clones share geometry with the prototype: only dispose materials; bosses own everything
    this.model.traverse((o) => {
      if (this.isBoss && o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}
