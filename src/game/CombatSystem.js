// Damage, status effects, projectiles, area zones and element special abilities.
import * as THREE from 'three';
import { basicMat } from '../render/ps1.js';
import { ELEMENTS } from '../inventory/FoodDatabase.js';
import { attackMult, defenseMult } from '../creatures/ElementSystem.js';

export const SPECIALS = {
  erde:    { name: 'Mega-Furz', cd: 8, desc: 'Riesige Furz-Schockwelle, schleudert Gegner weg.' },
  gift:    { name: 'Stinkwolke', cd: 10, desc: 'Giftwolke, die Gegner langsam zersetzt.' },
  feuer:   { name: 'Flammenring', cd: 9, desc: 'Ring aus Feuer, setzt Gegner in Brand.' },
  eis:     { name: 'Frostnova', cd: 9, desc: 'Friert Gegner ein und verlangsamt sie.' },
  strom:   { name: 'Kettenblitz', cd: 7, desc: 'Blitz springt von Gegner zu Gegner.' },
  schleim: { name: 'Schleimflut', cd: 11, desc: 'Heilende Schleimpfütze, bremst Gegner.' },
  radio:   { name: 'Kernschmelze', cd: 12, desc: 'Gewaltige Explosion. Kostet etwas Leben.' },
  daemon:  { name: 'Höllenfeuer', cd: 9, desc: 'Zielsuchende Höllenfeuerbälle.' },
  gold:    { name: 'Goldregen', cd: 10, desc: 'Explosion aus Gold, Gegner lassen Kackcoins fallen.' },
  kosmos:  { name: 'Meteoritenschauer', cd: 11, desc: 'Meteoriten regnen auf Gegner herab.' },
  salmonellen:   { name: 'Bakterienexplosion', cd: 10, desc: 'Bakterienexplosion + Infektionswelle: Gegner werden verseucht und schwächer, verseuchter Schleim bleibt liegen, eine Bakterienkolonie kämpft mit.' },
  // skill-tree element strikes (no species fires these on E)
  wasser:   { name: 'Flutwelle', cd: 9, desc: 'Riesige Abwasserwelle, spült Gegner weg und verlangsamt sie.' },
  licht:    { name: 'Heiliges Licht', cd: 12, desc: 'Lichtexplosion, heilt dich um 25 %.' },
  schatten: { name: 'Schattenstoß', cd: 9, desc: 'Trifft alle Gegner in der Nähe hart, du wirst kurz unverwundbar.' },
  seuche:   { name: 'Seuchenwolke', cd: 10, desc: 'Ansteckende Wolke: Gift und Infektion.' },
  haemorrhoiden: { name: 'Hämorrhoiden-Hammer', cd: 10, desc: 'Hämorrhoiden-Hammer + Schmerzexplosion, dann Entzündungsmodus (mehr Schaden) mit doppelter Schwellung, die um dich kreist.' },
};
export const SPECIAL_ICONS = { erde: '💨', gift: '☠️', feuer: '🔥', eis: '❄️', strom: '⚡', schleim: '🟢', radio: '☢️', daemon: '😈', gold: '🪙', kosmos: '☄️', salmonellen: '🦠', haemorrhoiden: '🔴', wasser: '💧', licht: '✨', schatten: '🌑', seuche: '🦠' };

const sphereGeo = new THREE.IcosahedronGeometry(1, 0);
const v1 = new THREE.Vector3();

// combo bonus on score: +2 % per chained hit, at most +100 %
export const comboMult = (n) => 1 + Math.min(50, n) * 0.02;

export class CombatSystem {
  constructor(arena) {
    this.arena = arena;
    this.projectiles = [];
    this.zones = [];
  }

  // ---------- enemies ----------
  damageEnemy(e, amount, opts = {}) {
    if (e.dead) return 0;
    const a = this.arena;
    let dmg = amount;
    if (opts.element && e.def.weak === opts.element) dmg *= 1.5;
    // element matchup: the player's attacks use the best of the creature's elements
    const els = opts.element && opts.element === a.player?.element ? a.player.elements : opts.element ? [opts.element] : null;
    const em = els ? attackMult(els, e.element) : 1;
    dmg *= em;
    // shield enemies block plain hits from the front; a combo slam staggers them
    if (e.def.ai === 'shield' && opts.melee && !e.status.stun) {
      const fx = Math.sin(e.model.rotation.y), fz = Math.cos(e.model.rotation.y);
      const front = (a.player.pos.x - e.pos.x) * fx + (a.player.pos.z - e.pos.z) * fz > 0;
      if (opts.heavy) e.status.stun = 1.2;
      else if (front) {
        dmg *= 0.15;
        a.floatText(e.pos.clone().setY(e.y + 1.8), 'BLOCK', 'resist');
      }
    }
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    // combo: every hit within 2.5 s of the last one counts up
    const ch = a.chain;
    ch.n = ch.t > 0 ? ch.n + 1 : 1;
    ch.t = 2.5;
    a.run.bestCombo = Math.max(a.run.bestCombo || 0, ch.n);
    a.run.damage = (a.run.damage || 0) + Math.min(dmg, Math.max(0, e.hp + dmg));
    e.hitFlash();
    if (opts.knock && !e.isBoss) e.knock.addScaledVector(opts.knock, 1);
    else if (opts.knock) e.knock.addScaledVector(opts.knock, 0.15);
    a.floatText(e.pos.clone().setY(e.y + (e.isBoss ? 4 : 1.6)), em > 1 ? `${dmg} SEHR EFFEKTIV` : em < 1 ? `${dmg} resistent` : String(dmg), opts.crit ? 'crit' : em > 1 || (opts.element && e.def.weak === opts.element) ? 'weak' : em < 1 ? 'resist' : 'dmg');
    if (!opts.silent) a.audio.play(opts.crit ? 'crit' : 'hit');
    a.particles.emit(e.pos.clone().setY(e.y + 0.8), { count: opts.crit ? 14 : 7, color: ['#7a4a21', '#5a3a10', '#e0e0d0'], speed: 4, life: 0.5, size: 0.14 });
    if (e.hp <= 0) this.killEnemy(e, true);
    return dmg;
  }

  // damage over time without spam
  tickDamage(e, amount, color) {
    if (e.dead) return;
    e.tickAcc = (e.tickAcc || 0) + amount;
    e.hp -= amount;
    if (e.tickAcc >= 10) {
      this.arena.floatText(e.pos.clone().setY(e.y + 1.5), String(Math.round(e.tickAcc)), 'dot', color);
      e.tickAcc = 0;
    }
    if (e.hp <= 0) this.killEnemy(e, true);
  }

  killEnemy(e, byPlayer) {
    if (e.dead) return;
    e.dead = true;
    const a = this.arena;
    const pos = e.pos.clone();
    if (e.def.ai === 'kamikaze') {
      // the air freshener explodes either way and hurts everyone close
      a.audio.play('explosion');
      a.particles.emit(pos.clone().setY(0.8), { count: 60, color: e.def.boom || ['#2aa83a', '#b8ff8a', '#ffffff'], speed: 8, life: 0.9, size: 0.25 });
      if (pos.distanceTo(a.player.pos) < 3.5) this.damagePlayer(e.dmg, e);
      for (const o of a.enemies) if (o !== e && !o.dead && o.pos.distanceTo(pos) < 3.5) this.damageEnemy(o, e.dmg, { silent: true });
      if (!byPlayer) { a.removeEnemy(e, false); return; }
    }
    a.audio.play('enemyDie');
    a.hitStop = Math.max(a.hitStop, e.isBoss ? 0.3 : 0.06); // short freeze sells the hit
    if (e.isBoss) a.cam.shakeAmt = Math.max(a.cam.shakeAmt, 1.2);
    a.particles.emit(pos.clone().setY(0.6), { count: e.isBoss ? 200 : 24, color: ['#e0e0d0', '#9ac8ff', '#ff9ac8', '#ffffff'], speed: e.isBoss ? 12 : 6, up: 1, life: 1, size: e.isBoss ? 0.35 : 0.18 });
    a.removeEnemy(e, byPlayer);
  }

  // ---------- player ----------
  damagePlayer(amount, source, knock) {
    // infected enemies (Salmonellen) only deal 65 % damage
    const weak = source?.status?.infect > 0 ? 0.65 : 1;
    const p = this.arena.player;
    // the creature defends with its best element against the attacker's element
    const em = source?.element ? defenseMult(source.element, p.elements) : 1;
    p.takeDamage(amount * weak * em, knock);
  }

  // area damage. owner 'enemy' hurts the player (jump to dodge!), 'player' hurts enemies.
  shockwave(pos, radius, dmg, owner, opts = {}) {
    const a = this.arena;
    a.particles.ring(pos.clone().setY(0.3), { count: 40, color: opts.color || (owner === 'enemy' ? ['#d8d8ff', '#ffffff'] : ['#7a4a21', '#8ac83a']), speed: radius * 2.2, life: 0.5, size: 0.3 });
    if (owner === 'enemy') {
      const p = a.player;
      if (p.y < 0.6 && v1.subVectors(p.pos, pos).setY(0).length() < radius + p.radius) {
        this.damagePlayer(dmg, null, v1.setY(0).normalize().multiplyScalar(14));
      }
      return;
    }
    for (const e of a.enemies) {
      if (e.dead) continue;
      const d = v1.subVectors(e.pos, pos).setY(0);
      const len = d.length();
      if (len < radius + e.radius) {
        const knock = d.normalize().multiplyScalar(opts.knock ?? 10);
        this.damageEnemy(e, dmg, { knock, element: opts.element, silent: true });
        if (opts.onHit) opts.onHit(e);
      }
    }
  }

  critChance(p) {
    return 0.08 + p.mods.crit + (p.creature.mutations.includes('kosmisch') ? 0.12 : 0);
  }

  // effects from mutations when the player hits an enemy
  onHit(e, dmg) {
    const p = this.arena.player;
    const muts = p.creature.mutations;
    if (muts.includes('feuer')) { e.status.burn = 3; e.status.burnDps = p.atk * 0.18; }
    if (muts.includes('giftig')) { e.status.poison = 4; e.status.poisonDps = p.atk * 0.14; }
    if (muts.includes('eis')) e.status.slow = Math.max(e.status.slow, 2);
    if (muts.includes('daemonisch')) p.heal(dmg * 0.08);
    if (muts.includes('elektrisch') && Math.random() < 0.3) this.chain(e, 2, p.atk * 0.45, 5, false, true);
    if (muts.includes('golden') && Math.random() < 0.12) this.arena.dropCurrency(e.pos, 1);
    // Salmonellen: infection weakens enemy damage; Hämorrhoiden: painful knock + bonus when inflamed
    if (muts.includes('salmonellen')) { e.status.infect = 5; e.status.poison = Math.max(e.status.poison, 3); e.status.poisonDps = Math.max(e.status.poisonDps, p.atk * 0.12); }
    if (muts.includes('haemorrhoiden') && Math.random() < 0.2) this.shockwave(e.pos.clone(), 2.2, p.atk * 0.5, 'player', { knock: 6, color: ['#ff2a4a', '#ff8aa0'] });
  }

  // melee swing; combo = 3rd hit is a slam
  playerAttack(p, combo) {
    const a = this.arena;
    const range = 1.5 + p.size * 0.9;
    const facing = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
    const origin = p.pos.clone();
    let hits = 0;
    const mult = combo ? 1.6 : 1;
    for (const e of a.enemies) {
      if (e.dead) continue;
      const d = v1.subVectors(e.pos, origin).setY(0);
      const len = d.length();
      if (len > range + e.radius) continue;
      if (Math.abs(e.y - p.y) > 2.5 + (e.isBoss ? 3 : 0)) continue;
      d.normalize();
      if (len > e.radius + 0.5 && d.dot(facing) < (combo ? -0.2 : 0.45)) continue;
      const crit = Math.random() < this.critChance(p);
      const dmg = p.atk * mult * (0.9 + Math.random() * 0.2) * (crit ? 2 : 1);
      const dealt = this.damageEnemy(e, dmg, { crit, knock: d.clone().multiplyScalar(combo ? 14 : 7), element: p.element, silent: hits > 0, melee: true, heavy: combo });
      this.onHit(e, dealt);
      hits++;
    }
    if (hits) a.hitStop = Math.max(a.hitStop, combo ? 0.08 : 0.035);
    a.hitBreakables(origin.clone().addScaledVector(facing, range * 0.7), range, p.atk * mult);
    const fx = origin.clone().addScaledVector(facing, range * 0.6).setY(p.y + 0.6);
    a.particles.emit(fx, { count: combo ? 30 : 12, color: ['#7a4a21', '#a06a31', '#5a3a10'], speed: combo ? 6 : 3.5, life: 0.4, size: 0.16 });
    if (combo) {
      a.particles.ring(origin.clone().setY(0.2), { count: 24, color: ['#7a4a21', '#8ac83a'], speed: 9, life: 0.35, size: 0.22 });
      a.shake(0.25);
    }
    return hits;
  }

  // lightning that jumps between enemies
  chain(start, jumps, dmg, range, stun, skipFirst = false) {
    const a = this.arena;
    const hit = new Set();
    let cur = start;
    let from = this.arena.player.pos.clone().setY(1);
    const points = [from];
    let d = dmg;
    for (let i = 0; i <= jumps && cur; i++) {
      hit.add(cur);
      points.push(cur.pos.clone().setY(cur.y + 0.8));
      if (!(skipFirst && i === 0)) this.damageEnemy(cur, d, { element: 'strom', silent: i > 0 });
      if (stun) cur.status.stun = 0.7;
      d *= 0.9;
      let best = null, bestD = range;
      for (const e of a.enemies) {
        if (e.dead || hit.has(e)) continue;
        const dd = e.pos.distanceTo(cur.pos);
        if (dd < bestD) { bestD = dd; best = e; }
      }
      cur = best;
    }
    // jagged line
    const jag = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i], p1 = points[i + 1];
      for (let k = 0; k < 4; k++) {
        const t = k / 4;
        jag.push(new THREE.Vector3().lerpVectors(p0, p1, t).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5)));
      }
    }
    jag.push(points[points.length - 1]);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(jag), new THREE.LineBasicMaterial({ color: '#fff23a' }));
    a.addTemp(line, 0.18);
    a.audio.play('zap');
  }

  // ---------- specials ----------
  special(p) {
    // dual-specials (combo species) fire both at 80 % power
    const power = p.specialKeys.length > 1 ? 0.8 : 1;
    this.arena.run.specials = (this.arena.run.specials || 0) + 1;
    p.specialKeys.forEach((k, i) => (i === 0 ? this.specialOne(p, k, power) : this.arena.later(0.35 * i, () => this.specialOne(p, k, power))));
  }

  specialOne(p, el, power = 1) {
    const a = this.arena;
    if (p.dead) return;
    const pos = p.pos.clone();
    const atk = p.atk * power;
    const color = ELEMENTS[el]?.color || { salmonellen: '#c8e03a', haemorrhoiden: '#ff2a4a' }[el] || '#7a4a21';
    a.audio.play('special');
    a.flashScreen(color);
    switch (el) {
      case 'salmonellen': {
        // Bakterienexplosion + Infektionswelle
        a.audio.play('explosion');
        a.audio.play('gurgle');
        this.shockwave(pos, 7, atk * 1.8, 'player', { element: 'gift', knock: 8, color: ['#c8e03a', '#e8ff8a', '#6a8a00'], onHit: (e) => { e.status.infect = 8; e.status.poison = 5; e.status.poisonDps = atk * 0.35; } });
        a.particles.emit(pos.clone().setY(1), { count: 90, color: ['#c8e03a', '#e8ff8a', '#ffffff'], speed: 9, up: 1, life: 1, size: 0.25 });
        // Verseuchter Schleim
        this.zones.push({ pos, radius: 5, time: 7, kind: 'gift', dps: atk * 0.45, color: ['#c8e03a', '#9ab800'] });
        // Bakterienkolonie: homing bacteria
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          this.spawnProjectile({ pos: pos.clone().setY(1), vel: new THREE.Vector3(Math.cos(ang) * 5, 2, Math.sin(ang) * 5), owner: 'player', dmg: atk * 0.9, color: '#e8ff3a', radius: 0.3, life: 5, homing: 7, element: 'gift', infect: true });
        }
        break;
      }
      case 'haemorrhoiden': {
        // Hämorrhoiden-Hammer: delayed slam with a big pain explosion
        const facing = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
        const hit = pos.clone().addScaledVector(facing, 2.5);
        a.addWarning(hit, 4.5, 0.35);
        a.later(0.35, () => {
          a.audio.play('bossSlam');
          a.shake(1);
          this.shockwave(hit, 4.5, atk * 3, 'player', { element: 'feuer', knock: 18, color: ['#ff2a4a', '#ff8aa0', '#ffffff'], onHit: (e) => { e.status.stun = 1.2; } });
          a.particles.emit(hit.clone().setY(0.6), { count: 80, color: ['#ff2a4a', '#c4304a', '#ffd0d8'], speed: 10, up: 1, life: 0.9, size: 0.3 });
        });
        // Entzündungsmodus + Doppelte Schwellung
        p.inflamed = 8;
        p.addOrbiters(2, '#ff2a4a', atk * 0.6, 8);
        break;
      }
      case 'gift':
        this.zones.push({ pos, radius: 5, time: 6, kind: 'gift', dps: atk * 0.6, color: ['#9b4dd1', '#6ab82a'] });
        a.audio.play('fart', { power: 1.5 });
        break;
      case 'feuer':
        a.audio.play('fire');
        this.shockwave(pos, 8, atk * 2, 'player', { element: 'feuer', color: ['#ff3a00', '#ff8a00', '#ffd000'], onHit: (e) => { e.status.burn = 4; e.status.burnDps = atk * 0.3; } });
        break;
      case 'eis':
        a.audio.play('freeze');
        this.shockwave(pos, 7, atk * 1.5, 'player', { element: 'eis', knock: 3, color: ['#bff0ff', '#ffffff'], onHit: (e) => { e.status.slow = 3.5; e.status.stun = 1.2; } });
        break;
      case 'strom': {
        let best = null, bd = 14;
        for (const e of a.enemies) if (!e.dead) { const d = e.pos.distanceTo(pos); if (d < bd) { bd = d; best = e; } }
        if (best) this.chain(best, 6, atk * 2.2, 7, true);
        else a.particles.emit(pos.clone().setY(1), { count: 30, color: '#fff23a', speed: 6, life: 0.4, size: 0.12 });
        break;
      }
      case 'schleim':
        this.zones.push({ pos, radius: 6, time: 6, kind: 'schleim', dps: atk * 0.3, color: ['#7cff4f', '#3a9a2a'] });
        p.heal(p.maxHp * 0.2);
        a.audio.play('squish');
        break;
      case 'radio':
        a.addWarning(pos.clone(), 9, 0.6);
        a.later(0.6, () => {
          a.audio.play('explosion');
          a.shake(1.2);
          a.flashScreen('#b6ff00');
          this.shockwave(p.pos.clone(), 9, atk * 3, 'player', { element: 'radio', knock: 16, color: ['#b6ff00', '#4cff00', '#ffffff'] });
          a.particles.emit(p.pos.clone().setY(1), { count: 120, color: ['#b6ff00', '#e0ff80'], speed: 12, up: 1, life: 1.2, size: 0.3 });
          p.takeDamage(p.maxHp * 0.05, null, null, true);
        });
        break;
      case 'daemon':
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          this.spawnProjectile({ pos: pos.clone().setY(1.2), vel: new THREE.Vector3(Math.cos(ang) * 7, 3, Math.sin(ang) * 7), owner: 'player', dmg: atk * 1.2, color: '#ff2a00', radius: 0.35, life: 4, homing: 9, element: 'daemon', burn: true });
        }
        a.audio.play('fire');
        break;
      case 'gold':
        a.audio.play('coin');
        this.shockwave(pos, 6, atk * 2, 'player', { element: 'gold', color: ['#ffd23f', '#fff2a0'], onHit: (e) => { if (Math.random() < 0.5) a.dropCurrency(e.pos, 1); } });
        for (let i = 0; i < 4; i++) a.dropCurrency(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)), 1);
        break;
      case 'kosmos': {
        const targets = a.enemies.filter((e) => !e.dead && e.pos.distanceTo(pos) < 22).sort(() => Math.random() - 0.5).slice(0, 6);
        if (!targets.length) for (let i = 0; i < 3; i++) targets.push({ pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10)) });
        targets.forEach((t, i) => {
          const tp = t.pos.clone();
          const arrive = 0.8 + i * 0.2;
          const offset = new THREE.Vector3(4, 18, 2);
          a.addWarning(tp.clone(), 3, arrive);
          this.spawnProjectile({ pos: tp.clone().add(offset), vel: offset.clone().negate().divideScalar(arrive), owner: 'player', dmg: atk * 3, color: '#6a4dff', radius: 0.7, life: 5, meteor: true, element: 'kosmos' });
        });
        break;
      }
      case 'wasser':
        a.audio.play('gurgle');
        this.shockwave(pos, 9, atk * 1.7, 'player', { element: 'wasser', knock: 22, color: ['#3a8aff', '#bfe0ff', '#ffffff'], onHit: (e) => { e.status.slow = 3; } });
        break;
      case 'licht':
        a.audio.play('evolveDone');
        p.heal(p.maxHp * 0.25);
        this.shockwave(pos, 7, atk * 1.6, 'player', { element: 'licht', knock: 6, color: ['#fff3a0', '#ffffff'] });
        break;
      case 'schatten':
        a.audio.play('teleport');
        p.invuln = Math.max(p.invuln, 1.5);
        for (const e of a.enemies) if (!e.dead && e.pos.distanceTo(pos) < 8) { this.damageEnemy(e, atk * 2.4, { element: 'schatten', silent: true }); a.particles.emit(e.pos.clone().setY(1), { count: 12, color: ['#4a2a6a', '#000000'], speed: 4, life: 0.5, size: 0.25 }); }
        break;
      case 'seuche':
        a.audio.play('fart', { power: 1.2 });
        this.zones.push({ pos, radius: 6, time: 7, kind: 'gift', dps: atk * 0.55, color: ['#8a9a2a', '#c8d82a'] });
        for (const e of a.enemies) if (!e.dead && e.pos.distanceTo(pos) < 6) e.status.infect = 6;
        break;
      case 'erde':
      default:
        a.audio.play('fart', { power: 2.5 });
        a.shake(0.8);
        this.shockwave(pos, 7, atk * 2.5, 'player', { element: 'erde', knock: 16, color: ['#7a4a21', '#8ac83a', '#c8b050'] });
        a.particles.emit(pos.clone().setY(0.5), { count: 90, color: ['#8ac83a', '#7a4a21', '#c8b050'], speed: 6, up: 0.2, life: 1.4, size: 0.4, gravity: -0.5 });
    }
  }

  // ---------- projectiles ----------
  spawnProjectile(o) {
    const mesh = new THREE.Mesh(sphereGeo, basicMat(o.color || '#ffffff', { transparent: true, opacity: 0.85 }));
    mesh.scale.setScalar(o.radius || 0.3);
    mesh.position.copy(o.pos);
    this.arena.scene.add(mesh);
    this.projectiles.push({ ...o, mesh, pos: o.pos.clone(), vel: o.vel.clone(), life: o.life ?? 3 });
  }

  explodeMeteor(pr) {
    const a = this.arena;
    a.audio.play('explosion');
    a.shake(0.4);
    a.particles.emit(pr.pos.clone().setY(0.4), { count: 50, color: ['#6a4dff', '#ffffff', '#ff8aff'], speed: 8, up: 1, life: 0.8, size: 0.25 });
    this.shockwave(pr.pos.clone().setY(0), 3.2, pr.dmg, 'player', { element: 'kosmos', color: ['#6a4dff', '#ffffff'] });
  }

  updateProjectiles(dt) {
    const a = this.arena;
    const p = a.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.homing && pr.owner === 'player') {
        let best = null, bd = 18;
        for (const e of a.enemies) if (!e.dead) { const d = e.pos.distanceTo(pr.pos); if (d < bd) { bd = d; best = e; } }
        if (best) {
          const want = v1.subVectors(best.pos.clone().setY(best.y + 0.8), pr.pos).normalize().multiplyScalar(13);
          pr.vel.lerp(want, Math.min(1, dt * pr.homing * 0.3));
        }
      }
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      pr.mesh.rotation.x += dt * 5;
      let done = pr.life <= 0;
      if (pr.meteor) {
        if (Math.random() < 0.8) a.particles.emit(pr.pos, { count: 2, color: ['#6a4dff', '#ff8aff'], speed: 1, life: 0.5, size: 0.3, gravity: 0 });
        if (pr.pos.y <= 0.3) { this.explodeMeteor(pr); done = true; }
      } else if (pr.owner === 'enemy') {
        if (!p.dead && v1.subVectors(p.pos, pr.pos).setY(p.y + 0.6 - pr.pos.y).length() < pr.radius + p.radius) {
          this.damagePlayer(pr.dmg, pr.src || null, pr.vel.clone().setY(0).normalize().multiplyScalar(5));
          done = true;
        }
      } else {
        for (const e of a.enemies) {
          if (e.dead) continue;
          if (v1.subVectors(e.pos, pr.pos).setY(e.y + 0.8 - pr.pos.y).length() < pr.radius + e.radius + 0.3) {
            const dealt = this.damageEnemy(e, pr.dmg, { element: pr.element, knock: pr.vel.clone().setY(0).normalize().multiplyScalar(5) });
            if (pr.burn) { e.status.burn = 3; e.status.burnDps = p.atk * 0.25; }
            if (pr.infect) { e.status.infect = 6; e.status.poison = 3; e.status.poisonDps = p.atk * 0.2; }
            this.onHit(e, dealt);
            done = true;
            break;
          }
        }
      }
      if (!done && (a.hitsWall(pr.pos) || (pr.pos.y < 0 && !pr.meteor))) done = true;
      if (done) {
        if (!pr.meteor) a.particles.emit(pr.pos, { count: 8, color: pr.color, speed: 3, life: 0.4, size: 0.12 });
        pr.mesh.removeFromParent();
        pr.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateZones(dt) {
    const a = this.arena;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.time -= dt;
      if (Math.random() < 0.7) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * z.radius;
        a.particles.emit(new THREE.Vector3(z.pos.x + Math.cos(ang) * r, 0.3, z.pos.z + Math.sin(ang) * r), { count: 2, color: z.color, speed: 0.6, gravity: -1.2, life: 1, size: 0.35, drag: 2 });
      }
      for (const e of a.enemies) {
        if (e.dead) continue;
        if (e.pos.distanceTo(z.pos) < z.radius + e.radius) {
          this.tickDamage(e, z.dps * dt, z.color[0]);
          if (z.kind === 'schleim') e.status.slow = Math.max(e.status.slow, 0.3);
          if (z.kind === 'gift') { e.status.poison = Math.max(e.status.poison, 0.5); e.status.poisonDps = Math.max(e.status.poisonDps, z.dps * 0.3); }
        }
      }
      if (z.kind === 'schleim' && a.player.pos.distanceTo(z.pos) < z.radius) a.player.heal(a.player.maxHp * 0.03 * dt);
      if (z.time <= 0) this.zones.splice(i, 1);
    }
  }

  dispose() {
    for (const pr of this.projectiles) { pr.mesh.removeFromParent(); pr.mesh.material.dispose(); }
    this.projectiles = [];
    this.zones = [];
  }
}
