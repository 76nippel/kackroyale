// Arena 2.0 hazards: river with bridges and moving platforms, trapdoors, explosive barrels, loot crates,
// a rotating sweeper, teleporters, poison vents, hidden crystals, boss puddles and biome decoration.
import * as THREE from 'three';
import { mat, basicMat, pixelTexture, emojiSprite, disposeObject } from '../render/ps1.js';
import { rollLoot } from '../inventory/FoodDatabase.js';

const RIVER = { minZ: -3.6, maxZ: -0.6 };
const BRIDGES = [-14, 14];
const v = new THREE.Vector3();

export class ArenaHazards {
  constructor(arena, half) {
    this.a = arena;
    this.half = half;
    this.biome = arena.biome;
    this.scene = arena.scene;
    this.pools = []; // boss puddles
    this.breakables = [];
    this.trapdoors = [];
    this.platforms = [];
    this.vents = [];
    this.teleporters = [];
    this.collectibles = [];
    this.time = 0;
    this.buildRiver();
    this.buildTrapdoors();
    this.buildBreakables();
    this.buildSweeper();
    this.buildTeleporters();
    this.buildVents();
    this.buildCollectibles();
    buildBiomeDecor(this.scene, arena.biomeId, half);
  }

  // ---------- build ----------
  buildRiver() {
    const r = this.biome.river;
    const H = this.half;
    const isVoid = r.kind === 'void';
    const tex = pixelTexture(32, (ctx, sz) => {
      ctx.fillStyle = r.color; ctx.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = isVoid ? (Math.random() < 0.5 ? '#ffffff' : '#8a6aff') : r.emissive;
        ctx.fillRect(Math.random() * sz, Math.random() * sz, isVoid ? 1 : 3, isVoid ? 1 : 2);
      }
    }, 1);
    tex.repeat.set(16, 1);
    this.riverTex = tex;
    this.riverMat = mat('#ffffff', { map: tex, emissive: new THREE.Color(r.emissive), emissiveMap: tex });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, RIVER.maxZ - RIVER.minZ), this.riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, isVoid ? -0.3 : 0.03, (RIVER.minZ + RIVER.maxZ) / 2);
    this.scene.add(river);
    if (isVoid) {
      // a pit: dark sides so it reads as a hole
      for (const z of [RIVER.minZ, RIVER.maxZ]) {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, 0.6), basicMat('#05020f', { side: THREE.DoubleSide }));
        side.position.set(0, -0.0, z);
        this.scene.add(side);
      }
    }
    const bridgeMat = mat('#7a5a3a');
    for (const x of BRIDGES) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, RIVER.maxZ - RIVER.minZ + 0.6), bridgeMat);
      b.position.set(x, 0.1, (RIVER.minZ + RIVER.maxZ) / 2);
      this.scene.add(b);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, RIVER.maxZ - RIVER.minZ + 0.6), mat('#5a3a1a'));
        rail.position.set(x + s * 1.45, 0.4, b.position.z);
        this.scene.add(rail);
      }
    }
    // moving platforms ferry across the middle
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, 2.8), mat('#9a9a8a', { emissive: new THREE.Color('#202020') }));
      g.add(plate);
      for (const s of [-1, 1]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(3, 0.27, 0.3), mat('#ffd23f'));
        stripe.position.z = s * 1.25;
        g.add(stripe);
      }
      g.position.set(0, 0.12, (RIVER.minZ + RIVER.maxZ) / 2);
      this.scene.add(g);
      this.platforms.push({ group: g, phase: i * Math.PI, x: 0, prevX: 0 });
    }
  }

  buildTrapdoors() {
    for (const [x, z] of [[-20, 12], [22, -12], [-6, 26]]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 2.8), mat('#3a3a3a'));
      frame.position.set(x, 0.02, z);
      this.scene.add(frame);
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), basicMat('#000000'));
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(x, 0.04, z);
      this.scene.add(hole);
      const doors = [];
      for (const s of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(x + s * 1.15, 0.07, z);
        const d = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 2.3), mat('#6a5a4a', { emissive: new THREE.Color('#000000') }));
        d.position.x = -s * 0.575;
        pivot.add(d);
        this.scene.add(pivot);
        doors.push({ pivot, s, mesh: d });
      }
      this.trapdoors.push({ x, z, doors, offset: Math.random() * 9, open: false });
    }
  }

  buildBreakables() {
    const barrelMat = mat('#c41a1a');
    const stripeMat = mat('#ffd23f');
    for (const [x, z] of [[-8, 4], [10, 10], [-18, -10], [20, 22], [6, -26], [-26, -24]]) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 8), barrelMat);
      body.position.y = 0.65;
      g.add(body);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.25, 8), stripeMat);
      stripe.position.y = 0.8;
      g.add(stripe);
      const sign = emojiSprite('☢️', 0.5);
      sign.position.y = 1.7;
      g.add(sign);
      g.position.set(x, 0, z);
      this.scene.add(g);
      this.breakables.push({ kind: 'barrel', group: g, x, z, r: 0.6, hp: 25 });
    }
    const crateTex = pixelTexture(32, (ctx, sz) => {
      ctx.fillStyle = '#9a6a3a'; ctx.fillRect(0, 0, sz, sz);
      ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3; ctx.strokeRect(1, 1, sz - 2, sz - 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sz, sz); ctx.stroke();
    });
    for (const [x, z] of [[26, 6], [-26, -6], [4, 28], [-12, -26], [16, -6], [-16, 18], [28, -28]]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), mat('#ffffff', { map: crateTex }));
      box.position.set(x, 0.65, z);
      box.rotation.y = Math.random();
      this.scene.add(box);
      this.breakables.push({ kind: 'crate', group: box, x, z, r: 0.75, hp: 18 });
    }
    // breakables block movement until destroyed
    for (const b of this.breakables) {
      b.collider = { minX: b.x - b.r, maxX: b.x + b.r, minZ: b.z - b.r, maxZ: b.z + b.r };
      this.a.colliders.push(b.collider);
    }
  }

  buildSweeper() {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 1.4, 8), mat('#5a5a6a'));
    post.position.y = 0.7;
    g.add(post);
    const arm = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 0.5), mat('#e0e0e0', { emissive: new THREE.Color('#202020') }));
    arm.add(bar);
    // brush heads on both ends
    for (const s of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 8), mat('#3a6ad8'));
      head.rotation.z = Math.PI / 2;
      head.position.x = s * 5.5;
      arm.add(head);
    }
    arm.position.y = 0.55;
    g.add(arm);
    g.position.set(0, 0, 16);
    this.scene.add(g);
    this.a.colliders.push({ minX: -0.6, maxX: 0.6, minZ: 15.4, maxZ: 16.6 });
    this.sweeper = { arm, x: 0, z: 16, len: 5.8, hitCd: 0 };
  }

  buildTeleporters() {
    const pts = [[-27, -27], [27, 27]];
    pts.forEach(([x, z], i) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.15, 5, 16), basicMat('#4ac8ff'));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.15;
      g.add(ring);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(1, 16), basicMat('#1a3a8a', { transparent: true, opacity: 0.8 }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.05;
      g.add(pad);
      g.position.set(x, 0, z);
      this.scene.add(g);
      this.teleporters.push({ group: g, x, z, other: 1 - i });
    });
    this.teleCd = 0;
  }

  buildVents() {
    const n = this.biome.river.kind === 'acid' ? 5 : 3;
    const spots = [[-10, 20], [12, -18], [24, 14], [-22, 0], [0, -14]].slice(0, n);
    for (const [x, z] of spots) {
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.3, 8), mat('#3a3a2a'));
      vent.position.set(x, 0.15, z);
      this.scene.add(vent);
      const grate = new THREE.Mesh(new THREE.CircleGeometry(0.5, 8), basicMat('#0a0a0a'));
      grate.rotation.x = -Math.PI / 2;
      grate.position.set(x, 0.31, z);
      this.scene.add(grate);
      this.vents.push({ x, z, timer: 3 + Math.random() * 6, cloud: 0 });
    }
  }

  buildCollectibles() {
    // hidden Mutationskristalle: behind the secret wall, in dark corners and on a crate stack
    for (const [x, z] of [[4, -41.5], [-30.5, 30.5], [30.5, -30.5]]) {
      const g = new THREE.Group();
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), basicMat('#7ae8ff', { transparent: true, opacity: 0.9 }));
      gem.position.y = 0.9;
      g.add(gem);
      g.position.set(x, 0, z);
      this.scene.add(g);
      this.collectibles.push({ group: g, gem, x, z });
    }
  }

  // ---------- queries ----------
  onPlatform(pos) {
    if (pos.z < RIVER.minZ || pos.z > RIVER.maxZ) return null;
    return this.platforms.find((p) => Math.abs(pos.x - p.x) < 1.6) || null;
  }

  inRiver(pos) {
    if (pos.z < RIVER.minZ || pos.z > RIVER.maxZ) return false;
    if (BRIDGES.some((bx) => Math.abs(pos.x - bx) < 1.5)) return false;
    return !this.onPlatform(pos);
  }

  // boss puddles
  addPool(pos, r, time, dps, color) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 14), mat(color, { emissive: new THREE.Color(color).multiplyScalar(0.4), transparent: true, opacity: 0.75 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, 0.05, pos.z);
    m.scale.setScalar(0.1);
    this.scene.add(m);
    this.pools.push({ mesh: m, x: pos.x, z: pos.z, r, time, max: time, dps, color });
  }

  // melee / explosions hit barrels and crates
  hit(point, range, dmg) {
    for (const b of this.breakables) {
      if (b.hp <= 0) continue;
      if (Math.hypot(point.x - b.x, point.z - b.z) < range + b.r) {
        b.hp -= dmg;
        this.a.particles.emit(new THREE.Vector3(b.x, 0.8, b.z), { count: 6, color: b.kind === 'barrel' ? ['#c41a1a', '#ffd23f'] : ['#9a6a3a', '#5a3a1a'], speed: 3, life: 0.4, size: 0.15 });
        if (b.hp <= 0) this.destroy(b);
      }
    }
  }

  destroy(b) {
    const a = this.a;
    a.colliders = a.colliders.filter((c) => c !== b.collider);
    b.group.removeFromParent();
    disposeObject(b.group);
    const pos = new THREE.Vector3(b.x, 0, b.z);
    if (b.kind === 'barrel') {
      a.audio.play('explosion');
      a.shake(0.7);
      a.particles.emit(pos.clone().setY(0.8), { count: 90, color: ['#ff4a00', '#ffd000', '#3a3a3a'], speed: 9, up: 1, life: 0.9, size: 0.3 });
      a.combat.shockwave(pos, 4.5, 60 + a.run.wave * 6, 'player', { knock: 14, color: ['#ff4a00', '#ffd000'] });
      if (a.player.pos.distanceTo(pos) < 3.5 && a.player.y < 1) a.player.takeDamage(14, a.player.pos.clone().sub(pos).setY(0).normalize().multiplyScalar(12));
      // chain reaction
      for (const o of this.breakables) if (o.hp > 0 && o.kind === 'barrel' && Math.hypot(o.x - b.x, o.z - b.z) < 5) a.later(0.25, () => { if (o.hp > 0) { o.hp = 0; this.destroy(o); } });
    } else {
      a.audio.play('hit');
      a.particles.emit(pos.clone().setY(0.6), { count: 30, color: ['#9a6a3a', '#5a3a1a'], speed: 5, up: 1, life: 0.7, size: 0.22 });
      a.spawnPickup(rollLoot(Math.random, a.player.mods.luck + 0.2), pos.clone());
      for (let i = 0; i < 3; i++) a.dropCurrency(pos.clone(), 1);
    }
  }

  // ---------- update ----------
  update(dt) {
    const a = this.a;
    const p = a.player;
    this.time += dt;
    this.riverTex.offset.x += dt * (this.biome.river.kind === 'void' ? 0.02 : 0.15);
    this.riverMat.emissiveIntensity = 0.7 + Math.sin(this.time * 2) * 0.3;

    // moving platforms carry whatever stands on them
    for (const pl of this.platforms) {
      pl.prevX = pl.x;
      pl.x = Math.sin(this.time * 0.5 + pl.phase) * 9;
      pl.group.position.x = pl.x;
    }
    const pl = this.onPlatform(p.pos);
    if (pl && p.y < 0.6) p.pos.x += pl.x - pl.prevX;

    // river
    const kind = this.biome.river.kind;
    if (!p.dead && p.y < 0.25 && this.inRiver(p.pos)) {
      if (kind === 'void') this.fall(p);
      else {
        p.hazardSlow = kind === 'sewage' ? 0.6 : 0.85;
        if (!(kind === 'sewage' && p.slimeImmune)) this.hurtTick(p, this.biome.river.dps * dt);
        if (Math.random() < dt * 10) a.particles.emit(p.pos.clone().setY(0.3), { count: 1, color: [this.biome.river.color, this.biome.river.emissive], speed: 1, gravity: -2, life: 0.5, size: 0.2 });
      }
    } else p.hazardSlow = 1;
    for (const e of a.enemies) {
      if (e.dead || e.isBoss || e.y > 0.2 || !this.inRiver(e.pos)) continue;
      if (kind === 'void') { a.particles.emit(e.pos.clone().setY(0.3), { count: 20, color: ['#8a6aff', '#ffffff'], speed: 3, life: 0.6, size: 0.2 }); a.combat.killEnemy(e, false); }
      else a.combat.tickDamage(e, this.biome.river.dps * 0.5 * dt, this.biome.river.color);
    }

    this.updateTrapdoors(dt);
    this.updateSweeper(dt);
    this.updateTeleporters(dt);
    this.updateVents(dt);
    this.updatePools(dt);
    this.updateCollectibles(dt);
    this.updateAmbient(dt);
  }

  // damage over time to the player in small chunks
  hurtTick(p, amount) {
    p.hazardAcc = (p.hazardAcc || 0) + amount;
    if (p.hazardAcc >= 4) {
      p.takeDamage(p.hazardAcc, null, null, true);
      p.hazardAcc = 0;
    }
  }

  // falling into a pit or trapdoor: lose some HP, come back elsewhere
  fall(p) {
    const a = this.a;
    a.audio.play('death');
    a.particles.emit(p.pos.clone().setY(0.3), { count: 30, color: ['#8a6aff', '#000000', '#ffffff'], speed: 4, life: 0.7, size: 0.25 });
    p.takeDamage(p.maxHp * 0.12, null, null, true);
    if (p.dead) return;
    p.pos.copy(a.randomFreePos(6));
    p.vel.set(0, 0, 0);
    p.y = 6;
    p.vy = 0;
    p.grounded = false;
    a.hud.banner('RUNTERGEFALLEN!', '-12 % Leben. Pass auf die Löcher auf!');
  }

  updateTrapdoors(dt) {
    const a = this.a;
    const p = a.player;
    for (const t of this.trapdoors) {
      const phase = (this.time + t.offset) % 9;
      const warn = phase > 5 && phase < 6.2;
      const open = phase >= 6.2 && phase < 8.2;
      for (const d of t.doors) {
        const target = open ? d.s * 1.6 : 0;
        d.pivot.rotation.z += (target - d.pivot.rotation.z) * Math.min(1, dt * (open ? 12 : 5));
        d.mesh.material.emissive.setRGB(warn && Math.floor(phase * 8) % 2 ? 0.5 : 0, warn && Math.floor(phase * 8) % 2 ? 0.25 : 0, 0);
      }
      if (open && !t.open) a.audio.play('trap');
      t.open = open;
      if (!open) continue;
      const inside = (q) => Math.abs(q.x - t.x) < 1.15 && Math.abs(q.z - t.z) < 1.15;
      if (!p.dead && p.y < 0.2 && inside(p.pos)) this.fall(p);
      for (const e of a.enemies) if (!e.dead && !e.isBoss && e.y < 0.2 && inside(e.pos)) a.combat.killEnemy(e, true);
    }
  }

  updateSweeper(dt) {
    const a = this.a;
    const sw = this.sweeper;
    sw.arm.rotation.y += dt * (1 + a.run.wave * 0.03);
    sw.hitCd -= dt;
    const ang = -sw.arm.rotation.y;
    const dir = v.set(Math.cos(ang), 0, Math.sin(ang));
    const segDist = (q) => {
      const dx = q.x - sw.x, dz = q.z - sw.z;
      const along = Math.max(-sw.len, Math.min(sw.len, dx * dir.x + dz * dir.z));
      return Math.hypot(dx - dir.x * along, dz - dir.z * along);
    };
    const p = a.player;
    if (!p.dead && p.y < 0.8 && sw.hitCd <= 0 && segDist(p.pos) < 0.45 + p.radius) {
      sw.hitCd = 0.6;
      const tangent = new THREE.Vector3(p.pos.z - sw.z, 0, -(p.pos.x - sw.x)).normalize().multiplyScalar(-14);
      p.takeDamage(10, tangent);
      a.audio.play('hit');
    }
    for (const e of a.enemies) {
      if (!e.dead && !e.isBoss && e.y < 0.8 && segDist(e.pos) < 0.45 + e.radius) {
        e.knock.set(e.pos.z - sw.z, 0, -(e.pos.x - sw.x)).normalize().multiplyScalar(-10);
        a.combat.tickDamage(e, 30 * dt, '#3a6ad8');
      }
    }
  }

  updateTeleporters(dt) {
    const a = this.a;
    const p = a.player;
    this.teleCd -= dt;
    for (const t of this.teleporters) {
      t.group.rotation.y += dt * 2;
      if (Math.random() < dt * 6) a.particles.emit(new THREE.Vector3(t.x, 0.2, t.z), { count: 1, color: ['#4ac8ff', '#ffffff'], speed: 0.5, gravity: -3, life: 0.8, size: 0.15, radius: 0.9 });
      if (this.teleCd <= 0 && !p.dead && p.y < 1 && Math.hypot(p.pos.x - t.x, p.pos.z - t.z) < 1.1) {
        const o = this.teleporters[t.other];
        this.teleCd = 2;
        a.particles.emit(p.pos.clone().setY(1), { count: 40, color: ['#4ac8ff', '#ffffff'], speed: 5, life: 0.6, size: 0.2 });
        p.pos.set(o.x + 1.6, 0, o.z + 1.6);
        a.particles.emit(p.pos.clone().setY(1), { count: 40, color: ['#4ac8ff', '#ffffff'], speed: 5, life: 0.6, size: 0.2 });
        a.audio.play('teleport');
      }
    }
  }

  updateVents(dt) {
    const a = this.a;
    const p = a.player;
    for (const vt of this.vents) {
      vt.timer -= dt;
      if (vt.timer <= 0) { vt.timer = 7 + Math.random() * 4; vt.cloud = 3.5; a.audio.play('fart', { power: 0.8 }); }
      if (vt.timer < 1 && Math.random() < 0.4) a.particles.emit(new THREE.Vector3(vt.x, 0.4, vt.z), { count: 1, color: '#9b4dd1', speed: 0.5, gravity: -2, life: 0.5, size: 0.15 });
      if (vt.cloud <= 0) continue;
      vt.cloud -= dt;
      if (Math.random() < 0.8) a.particles.emit(new THREE.Vector3(vt.x, 0.6, vt.z), { count: 3, color: ['#9b4dd1', '#6ab82a', '#c8e03a'], speed: 1.2, gravity: -0.8, life: 1.2, size: 0.45, radius: 1.8, drag: 1.5 });
      if (!p.dead && Math.hypot(p.pos.x - vt.x, p.pos.z - vt.z) < 3 && p.y < 2) this.hurtTick(p, 9 * dt);
      for (const e of a.enemies) if (!e.dead && Math.hypot(e.pos.x - vt.x, e.pos.z - vt.z) < 3) a.combat.tickDamage(e, 12 * dt, '#9b4dd1');
    }
  }

  updatePools(dt) {
    const a = this.a;
    const p = a.player;
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pl = this.pools[i];
      pl.time -= dt;
      const age = pl.max - pl.time;
      pl.mesh.scale.setScalar(Math.min(1, age * 3) * (pl.time < 1 ? Math.max(0.01, pl.time) : 1));
      if (Math.random() < dt * 6) a.particles.emit(new THREE.Vector3(pl.x, 0.2, pl.z), { count: 1, color: pl.color, speed: 0.6, gravity: -2, life: 0.6, size: 0.2, radius: pl.r });
      if (!p.dead && age > 0.4 && p.y < 0.3 && Math.hypot(p.pos.x - pl.x, p.pos.z - pl.z) < pl.r) this.hurtTick(p, pl.dps * dt);
      if (pl.time <= 0) { pl.mesh.removeFromParent(); disposeObject(pl.mesh); this.pools.splice(i, 1); }
    }
  }

  updateCollectibles(dt) {
    const a = this.a;
    const p = a.player;
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.gem.rotation.y += dt * 3;
      c.gem.position.y = 0.9 + Math.sin(this.time * 3 + i) * 0.15;
      if (Math.random() < dt * 3) a.particles.emit(new THREE.Vector3(c.x, 1, c.z), { count: 1, color: '#7ae8ff', speed: 0.6, gravity: -1, life: 0.6, size: 0.1 });
      if (!p.dead && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 1.3) {
        a.run.crystals += 1;
        a.run.secretCrystals++;
        a.run.score += 150;
        a.audio.play('crystal');
        a.audio.play('secret');
        a.hud.banner('GEHEIMER KRISTALL!', `+1 💠 Mutationskristall (${a.run.secretCrystals}/3 versteckte gefunden)`);
        a.particles.emit(new THREE.Vector3(c.x, 1, c.z), { count: 50, color: ['#7ae8ff', '#ffffff'], speed: 5, up: 1, life: 0.9, size: 0.2 });
        c.group.removeFromParent();
        disposeObject(c.group);
        this.collectibles.splice(i, 1);
      }
    }
  }

  updateAmbient() {
    const a = this.a;
    const amb = this.biome.ambient;
    if (Math.random() < 0.5) {
      const pos = a.player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, Math.random() * 3, (Math.random() - 0.5) * 30));
      a.particles.emit(pos, { count: 1, color: amb.color, speed: 0.2, gravity: amb.gravity, life: 2.5, size: 0.1 });
    }
  }
}

// Per-biome decoration along the walls (no colliders: purely atmosphere).
export function buildBiomeDecor(scene, biomeId, H) {
  const g = new THREE.Group();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const alongWalls = (n, fn) => {
    for (let i = 0; i < n; i++) {
      const side = i % 4;
      const t = rnd(-H + 2, H - 2);
      const pos = side === 0 ? [t, H - 0.8] : side === 1 ? [t, -H + 0.8] : side === 2 ? [H - 0.8, t] : [-H + 0.8, t];
      if (side === 1 && Math.abs(t) < 4) continue; // keep the cracked wall visible
      fn(pos[0], pos[1], i);
    }
  };
  if (biomeId === 'kloake') {
    const pipeMat = mat('#6a7a6a');
    alongWalls(14, (x, z) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5, 6), pipeMat);
      pipe.position.set(x, 2.5, z);
      g.add(pipe);
      const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 0.4, 5), mat('#5aff2a', { emissive: new THREE.Color('#1a6a0a') }));
      drip.position.set(x, 0.2, z);
      g.add(drip);
    });
  } else if (biomeId === 'lava') {
    const rock = mat('#2a1a14', { emissive: new THREE.Color('#3a0a00') });
    alongWalls(22, (x, z) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(rnd(0.5, 1.2), rnd(1.5, 4), 5), rock);
      c.position.set(x, 1, z);
      g.add(c);
    });
  } else if (biomeId === 'gift') {
    alongWalls(20, (x, z, i) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.4, 6), mat('#e0d8b0'));
      stem.position.set(x, 0.7, z);
      g.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(i % 2 ? '#9b4dd1' : '#b6ff00', { emissive: new THREE.Color(i % 2 ? '#2a0a4a' : '#2a4a00') }));
      cap.position.set(x, 1.3, z);
      g.add(cap);
    });
  } else if (biomeId === 'daemon') {
    const flesh = mat('#a03a4a', { emissive: new THREE.Color('#2a0008') });
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(H - 1, 0.5, 5, 24, Math.PI), flesh);
      rib.position.set(0, 0, -H + 4 + i * 11);
      rib.scale.y = 0.5;
      g.add(rib);
    }
    alongWalls(12, (x, z) => {
      const vein = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.6, 1.2), 7, 5), flesh);
      vein.position.set(x, rnd(0.5, 3), z);
      g.add(vein);
    });
  } else if (biomeId === 'galaxie') {
    for (let i = 0; i < 14; i++) {
      const ast = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.6, 2), 0), mat('#4a4a6a'));
      const a = (i / 14) * Math.PI * 2;
      ast.position.set(Math.cos(a) * (H + 6), rnd(4, 14), Math.sin(a) * (H + 6));
      g.add(ast);
    }
    const stars = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 400; i++) pts.push(rnd(-120, 120), rnd(10, 80), rnd(-120, 120));
    stars.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#ffffff', size: 0.6 })));
    const planet = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), mat('#8a4aff', { emissive: new THREE.Color('#2a0a5a') }));
    planet.position.set(-60, 40, -90);
    g.add(planet);
  }
  scene.add(g);
  return g;
}
