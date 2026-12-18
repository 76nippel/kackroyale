// Timed arena events: something happens about every 45 seconds.
import * as THREE from 'three';
import { mat, basicMat, disposeObject } from '../render/ps1.js';
import { rollLoot } from '../inventory/FoodDatabase.js';

export const ARENA_EVENTS = {
  goldregen:   { name: '🪙 GOLDREGEN', sub: 'Kackcoins fallen vom Himmel!', time: 12, weight: 3 },
  elite:       { name: '👑 ELITE-INVASION', sub: 'Goldene Elite-Gegner! Sie droppen Mutationskristalle.', time: 20, weight: 3 },
  gefahrenzone:{ name: '☢️ GEFAHRENZONE', sub: 'Eine Strahlenzone jagt dich. Bleib in Bewegung!', time: 15, weight: 2 },
  meteore:     { name: '☄️ METEORSCHAUER', sub: 'Achte auf die roten Kreise!', time: 12, weight: 2 },
  schatz:      { name: '💰 SCHATZKAMMER', sub: 'Eine goldene Truhe ist erschienen. Schnell hin!', time: 25, weight: 2 },
  doppelt:     { name: '✨ DOPPELTE PUNKTE', sub: 'Punkte und Kackcoins zählen doppelt!', time: 20, weight: 2 },
  kristallregen:{ name: '💠 KRISTALLREGEN', sub: 'Seltene Mutationskristalle liegen herum!', time: 15, weight: 1 },
};

export class ArenaEvents {
  constructor(arena) {
    this.a = arena;
    this.timer = 40;
    this.active = null;
    this.left = 0;
    this.objs = [];
  }

  pick() {
    const list = Object.entries(ARENA_EVENTS).filter(([k]) => !(k === this.lastId));
    let x = Math.random() * list.reduce((s, [, e]) => s + e.weight, 0);
    for (const [k, e] of list) { x -= e.weight; if (x <= 0) return k; }
    return list[0][0];
  }

  start(id) {
    const a = this.a;
    const ev = ARENA_EVENTS[id];
    this.active = id;
    this.lastId = id;
    this.left = ev.time;
    this.tick = 0;
    a.run.events++;
    a.audio.play('arenaEvent');
    a.hud.banner(ev.name, ev.sub);
    if (id === 'elite') {
      const n = 2 + Math.min(3, Math.floor(a.run.wave / 4));
      for (let i = 0; i < n; i++) a.spawnEnemy(a.randomEnemyType(), null, false, true);
    } else if (id === 'doppelt') {
      a.run.mult = 2;
    } else if (id === 'schatz') {
      this.spawnChest();
    } else if (id === 'kristallregen') {
      for (let i = 0; i < 3; i++) a.dropCrystal(a.randomFreePos(6), true);
    } else if (id === 'gefahrenzone') {
      const m = new THREE.Mesh(new THREE.CircleGeometry(4.5, 20), basicMat('#b6ff00', { transparent: true, opacity: 0.3, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.copy(a.randomFreePos(10)).setY(0.07);
      a.scene.add(m);
      this.zone = m;
      this.objs.push(m);
    }
  }

  spawnChest() {
    const a = this.a;
    const g = new THREE.Group();
    const gold = mat('#ffd23f', { emissive: new THREE.Color('#5a3a00') });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 1.1), gold);
    base.position.y = 0.5;
    g.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.4, 1.15), mat('#ffe680', { emissive: new THREE.Color('#6a4a00') }));
    lid.position.y = 1.2;
    g.add(lid);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 30, 8, 1, true), basicMat('#ffd23f', { transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.y = 15;
    g.add(beam);
    g.position.copy(a.randomFreePos(12));
    a.scene.add(g);
    this.chest = { group: g, lid };
    this.objs.push(g);
  }

  end() {
    const a = this.a;
    if (this.active === 'doppelt') a.run.mult = 1;
    for (const o of this.objs) { o.removeFromParent(); disposeObject(o); }
    this.objs = [];
    this.zone = null;
    this.chest = null;
    this.active = null;
    a.hud.event(null);
  }

  update(dt) {
    const a = this.a;
    const p = a.player;
    if (p.dead) return;
    if (!this.active) {
      // no new events while a boss is fighting
      if (a.boss || a.run.wave < 1) return;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 40 + Math.random() * 12;
        this.start(this.pick());
      }
      return;
    }
    this.left -= dt;
    this.tick -= dt;
    a.hud.event(ARENA_EVENTS[this.active].name, this.left);
    switch (this.active) {
      case 'goldregen':
        if (this.tick <= 0) {
          this.tick = 0.25;
          const pos = p.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14));
          a.dropCurrency(pos, 1, true);
        }
        break;
      case 'meteore':
        if (this.tick <= 0) {
          this.tick = 0.7;
          const tp = Math.random() < 0.4 ? p.pos.clone() : a.randomFreePos(0);
          a.addWarning(tp, 2.6, 1.1);
          a.later(1.1, () => {
            a.audio.play('explosion');
            a.particles.emit(tp.clone().setY(0.5), { count: 40, color: ['#ff8a00', '#ffd000', '#3a3a3a'], speed: 7, up: 1.5, life: 0.8, size: 0.3 });
            a.combat.shockwave(tp, 2.6, 18 + a.run.wave, 'enemy');
            a.combat.shockwave(tp, 2.6, 40 + a.run.wave * 4, 'player', { knock: 10 });
            a.shake(0.4);
          });
        }
        break;
      case 'gefahrenzone': {
        const z = this.zone;
        const to = new THREE.Vector3(p.pos.x - z.position.x, 0, p.pos.z - z.position.z);
        if (to.length() > 0.1) z.position.addScaledVector(to.normalize(), dt * 3.2);
        z.material.opacity = 0.25 + Math.abs(Math.sin(a.time * 6)) * 0.2;
        if (Math.random() < 0.5) a.particles.emit(z.position.clone().setY(0.3), { count: 2, color: '#b6ff00', speed: 1, gravity: -2, life: 0.8, size: 0.2, radius: 4.5 });
        if (p.y < 2 && Math.hypot(p.pos.x - z.position.x, p.pos.z - z.position.z) < 4.5) a.hazards.hurtTick(p, 14 * dt);
        for (const e of a.enemies) if (!e.dead && Math.hypot(e.pos.x - z.position.x, e.pos.z - z.position.z) < 4.5) a.combat.tickDamage(e, 20 * dt, '#b6ff00');
        break;
      }
      case 'schatz': {
        const c = this.chest;
        if (c && p.pos.distanceTo(c.group.position) < 2.2) {
          const pos = c.group.position.clone();
          a.audio.play('rarePickup');
          a.audio.play('secret');
          a.particles.emit(pos.clone().setY(1), { count: 90, color: ['#ffd23f', '#ffffff'], speed: 7, up: 1.5, life: 1.3, size: 0.22 });
          const luck = p.mods.luck;
          for (let i = 0; i < 4; i++) a.spawnPickup(rollLoot(Math.random, luck + 0.7, i < 2 ? 'epic' : 'rare'), pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, 1.5)));
          for (let i = 0; i < 8; i++) a.dropCurrency(pos.clone(), 3);
          a.dropCrystal(pos.clone());
          a.run.score += 300;
          a.hud.banner('SCHATZ GEPLÜNDERT!', 'Epische Beute und ein Mutationskristall');
          this.left = 0;
        }
        break;
      }
      default:
        break;
    }
    if (this.left <= 0) this.end();
  }
}
