// The player's Kackwurst in the arena: movement, fart-jumps, attacks, specials.
import * as THREE from 'three';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { computeStats, traitMod } from '../creatures/Creature.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { arenaModifiers } from '../systems/ProgressionSystem.js';
import { SPECIALS } from './CombatSystem.js';
import { disposeObject } from '../render/ps1.js';

const GRAVITY = 26;

export class Player {
  constructor(arena, creature, save) {
    this.arena = arena;
    this.creature = creature;
    const stats = computeStats(creature);
    const up = arenaModifiers(save);
    const species = getSpecies(creature.speciesId);
    this.element = species.element;
    this.special = SPECIALS[this.element] || SPECIALS.erde;
    this.mods = {
      armor: traitMod(creature, 'armor'),
      crit: traitMod(creature, 'crit', 0),
      magnet: traitMod(creature, 'magnet') * up.magnet,
      luck: traitMod(creature, 'luck', 0) + up.luck,
      jump: traitMod(creature, 'jump') * up.jump,
      area: traitMod(creature, 'area'),
    };
    this.maxHp = Math.round(stats.hp * up.hp);
    this.hp = this.maxHp;
    this.atk = stats.atk * up.atk;
    this.speed = stats.spd;
    this.size = stats.size;
    this.radius = 0.55 * stats.size;
    this.slimeImmune = creature.mutations.includes('schleim') || this.element === 'schleim' || creature.traits.includes('glibberig');
    this.maxStamina = 100 * up.stamina;
    this.stamina = this.maxStamina;
    this.staminaDelay = 0;
    this.specialMax = this.special.cd * up.cooldown;
    this.specialCd = 2;
    this.attackCd = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.invuln = 0;
    this.pos = new THREE.Vector3(0, 0, 8);
    this.vel = new THREE.Vector3();
    this.external = new THREE.Vector3();
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.jumpsLeft = 1;
    this.peakFall = 0;
    this.facing = Math.PI;
    this.stepTimer = 0;
    this.dead = false;
    this.radTimer = 0;
    this.model = buildCreatureModel(creature.speciesId, { mutations: creature.mutations });
    this.model.scale.setScalar(0.85 * this.size);
    arena.scene.add(this.model);
    // drop shadow blob
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.8 * this.size, 10), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    arena.scene.add(this.shadow);
  }

  heal(n) {
    if (this.dead) return;
    this.hp = Math.min(this.maxHp, this.hp + n);
  }

  takeDamage(amount, knock, _src, ignoreInvuln = false) {
    if (this.dead || (!ignoreInvuln && this.invuln > 0)) return;
    const a = this.arena;
    const dmg = Math.max(1, Math.round(amount * this.mods.armor));
    this.hp -= dmg;
    this.invuln = ignoreInvuln ? this.invuln : 0.55;
    this.model.userData.flash = 1;
    if (knock) this.external.add(knock);
    a.floatText(this.pos.clone().setY(this.y + 1.8), `-${dmg}`, 'hurt');
    a.audio.play('hurt');
    a.hud.hurt();
    a.shake(0.35);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      a.audio.play('death');
      a.particles.emit(this.pos.clone().setY(0.8), { count: 150, color: ['#7a4a21', '#5a3a10', '#8ac83a'], speed: 9, up: 1, life: 1.5, size: 0.3 });
      this.model.visible = false;
      a.onPlayerDeath();
    }
  }

  update(dt, input, cam) {
    const a = this.arena;
    if (this.dead) return;
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCd -= dt;
    this.specialCd = Math.max(0, this.specialCd - dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;

    // movement relative to camera
    const { f, r } = cam.basis();
    const wish = new THREE.Vector3();
    if (input.down('KeyW') || input.down('ArrowUp')) wish.add(f);
    if (input.down('KeyS') || input.down('ArrowDown')) wish.sub(f);
    if (input.down('KeyD') || input.down('ArrowRight')) wish.add(r);
    if (input.down('KeyA') || input.down('ArrowLeft')) wish.sub(r);
    const moving = wish.lengthSq() > 0;
    if (moving) wish.normalize();

    const inSlime = a.inSlime(this.pos) && this.y < 0.2;
    let speed = this.speed;
    const sprinting = moving && (input.down('ShiftLeft') || input.down('ShiftRight')) && this.stamina > 1;
    if (sprinting) {
      speed *= 1.65;
      this.stamina = Math.max(0, this.stamina - 32 * dt);
      this.staminaDelay = 0.7;
      if (Math.random() < dt * 12) a.particles.emit(this.pos.clone().setY(0.2), { count: 1, color: '#8ac83a', speed: 0.5, life: 0.5, size: 0.2, gravity: -0.5 });
    } else {
      this.staminaDelay -= dt;
      if (this.staminaDelay <= 0) this.stamina = Math.min(this.maxStamina, this.stamina + 24 * dt);
    }
    if (inSlime) {
      if (this.slimeImmune) this.heal(5 * dt);
      else {
        speed *= 0.55;
        this.slimeTick = (this.slimeTick || 0) + dt;
        if (this.slimeTick > 0.5) { this.slimeTick = 0; this.takeDamage(3, null, null, true); }
      }
    }
    const accel = this.grounded ? 14 : 6;
    this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, accel * dt);
    this.pos.addScaledVector(this.vel, dt);
    this.pos.addScaledVector(this.external, dt);
    this.external.multiplyScalar(Math.max(0, 1 - dt * 6));
    a.resolveCollision(this.pos, this.radius);

    // facing: towards camera forward while attacking, else movement direction
    let want = this.facing;
    if (input.mouse.left || this.attackAnim > 0) want = Math.atan2(f.x, f.z);
    else if (moving) want = Math.atan2(wish.x, wish.z);
    let diff = want - this.facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.facing += diff * Math.min(1, dt * 14);

    // fart jump (double jump in the air)
    if (input.pressed('Space')) {
      const power = 9.5 * this.mods.jump;
      if (this.grounded) {
        this.vy = power;
        this.grounded = false;
        a.audio.play('fart', { power: 0.6 });
        a.particles.emit(this.pos.clone().setY(0.2), { count: 20, color: ['#8ac83a', '#b8c850', '#7a4a21'], speed: 2.5, up: -0.2, life: 0.9, size: 0.3, gravity: -0.5 });
      } else if (this.jumpsLeft > 0) {
        this.jumpsLeft--;
        this.vy = power * 0.95;
        a.audio.play('fart', { power: 1.3, gap: 0 });
        a.particles.emit(this.pos.clone().setY(this.y), { count: 40, color: ['#8ac83a', '#b8c850', '#a0d860'], speed: 4, up: -1, life: 1.1, size: 0.4, gravity: -0.3 });
      }
    }
    if (!this.grounded) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      this.peakFall = Math.min(this.peakFall, this.vy);
      if (this.y <= 0) {
        this.y = 0;
        this.grounded = true;
        this.jumpsLeft = 1;
        this.model.userData.squash = 1;
        a.audio.play('squish');
        // hard landing = stomp shockwave
        if (this.peakFall < -11) {
          a.combat.shockwave(this.pos.clone(), 3 * this.mods.area, this.atk * 0.8, 'player', { knock: 8 });
          a.shake(0.3);
        }
        this.peakFall = 0;
        this.vy = 0;
      }
    }
    // geysers can launch the player
    if (this.launch) { this.vy = this.launch; this.grounded = false; this.launch = 0; }

    // attack
    this.attackAnim = Math.max(0, (this.attackAnim || 0) - dt);
    if (input.mouse.left && this.attackCd <= 0) {
      this.combo++;
      const comboHit = this.combo >= 3;
      if (comboHit) this.combo = 0;
      this.comboTimer = 0.9;
      this.attackCd = comboHit ? 0.6 : 0.38;
      this.attackAnim = 0.25;
      this.model.userData.punch = 1;
      this.model.userData.squash = comboHit ? 1 : 0.6;
      a.audio.play('swing');
      a.combat.playerAttack(this, comboHit);
    }
    // special ability
    if (input.pressed('KeyE') && this.specialCd <= 0) {
      this.specialCd = this.specialMax;
      a.combat.special(this);
      this.model.userData.squash = 1;
    }
    // radioactive aura
    if (this.creature.mutations.includes('radioaktiv')) {
      this.radTimer -= dt;
      if (this.radTimer <= 0) {
        this.radTimer = 0.5;
        for (const e of a.enemies) if (!e.dead && e.pos.distanceTo(this.pos) < 3.5) a.combat.tickDamage(e, this.atk * 0.12, '#b6ff00');
        a.particles.ring(this.pos.clone().setY(0.3), { count: 10, color: '#b6ff00', speed: 6, life: 0.3, size: 0.12 });
      }
    }

    // footsteps
    if (moving && this.grounded) {
      this.stepTimer -= dt * (sprinting ? 1.6 : 1);
      if (this.stepTimer <= 0) { this.stepTimer = 0.3; a.audio.play('step'); }
    }

    // visuals
    const m = this.model;
    m.position.set(this.pos.x, this.y, this.pos.z);
    m.rotation.y = this.facing;
    m.rotation.x = moving && this.grounded ? Math.sin(a.time * 16) * 0.06 : 0;
    m.visible = this.invuln <= 0 || Math.floor(this.invuln * 20) % 2 === 0;
    m.userData.update(a.time, dt);
    this.shadow.position.set(this.pos.x, 0.03, this.pos.z);
    this.shadow.scale.setScalar(Math.max(0.3, 1 - this.y * 0.1));
    // mutation particles
    for (const k of this.creature.mutations) {
      if (Math.random() < dt * 6) a.particles.emit(this.pos.clone().setY(this.y + 0.6 * this.size), { count: 1, color: a.mutationColor(k), speed: 0.6, gravity: -1, life: 0.8, size: 0.12, radius: 0.5 * this.size });
    }
  }

  dispose() {
    this.model.removeFromParent();
    disposeObject(this.model);
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
