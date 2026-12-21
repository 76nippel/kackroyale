// The arena mode: biome world, waves, bosses, loot, traps, hazards, events, secret room and run results.
import * as THREE from 'three';
import { mat, basicMat, pixelTexture, tileTexture, emojiSprite, disposeObject } from '../render/ps1.js';
import { Particles } from '../render/Particles.js';
import { ThirdPersonCamera } from './Camera.js';
import { Player } from './Player.js';
import { displayName } from '../creatures/Creature.js';
import { teamSynergies } from '../creatures/ElementSystem.js';
import { Enemy, ENEMY_TYPES, BOSS_TYPES, BOSS_ORDER } from './Enemy.js';
import { CombatSystem, comboMult } from './CombatSystem.js';
import { GUIDE_STEPS, guideIndex } from './FirstFightGuide.js';
import { ITEMS, RARITIES, rollLoot } from '../inventory/FoodDatabase.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { buildToilet } from '../lobby/Lobby.js';
import { getBiome, bossForWave } from '../arena/ArenaBiomeDatabase.js';
import { ArenaHazards } from '../arena/ArenaHazards.js';
import { SewerKit } from '../arena/SewerKit.js';
import { SewerEnvironment } from '../arena/SewerEnvironment.js';
import { ArenaEvents } from '../arena/ArenaEvents.js';
import { buildPlatforms } from '../arena/ArenaPlatforms.js';

const HALF = 32;
const WALL_H = 5;
const SECRET = { minX: -6, maxX: 6, minZ: -43, maxZ: -HALF };
const MAX_ALIVE = 32;

export class Arena {
  constructor(game, creature, biomeId = 'kloake', teamCreatures = [creature], mode = null) {
    this.mode = mode; // DungeonMode / RaidMode or null for the normal wave arena
    this.game = game;
    this.save = game.save;
    this.audio = game.audio;
    this.input = game.input;
    this.creature = creature;
    this.scene = new THREE.Scene();
    this.biomeId = biomeId;
    this.biome = getBiome(biomeId);
    this.gravity = this.biome.gravity;
    // a bit lighter than the raw biome sky so the arenas aren't pitch black
    this.scene.background = new THREE.Color(this.biome.sky).lerp(new THREE.Color('#3a3a30'), 0.35);
    this.scene.fog = new THREE.Fog(this.scene.background, this.biome.fog[0] * 1.5, this.biome.fog[1] * 1.4);
    this.time = 0;
    this.paused = false;
    this.over = false;
    this.enemies = [];
    this.pickups = [];
    this.temps = [];
    this.timers = [];
    this.warnings = [];
    this.floats = [];
    this.colliders = [];
    this.slimePools = [];
    this.traps = [];
    this.geysers = [];
    this.portal = null;
    this.bounds = { minX: -HALF, maxX: HALF, minZ: SECRET.minZ, maxZ: HALF };
    this.particles = new Particles(this.scene, 4000);
    this.combat = new CombatSystem(this);
    this.buildWorld();
    this.hazards = new ArenaHazards(this, HALF);
    this.env = new SewerEnvironment(this, HALF, SECRET);
    // everything already placed on the floor keeps a free radius around it
    const reserved = this.scene.children.filter((o) => Math.abs(o.position.x) < HALF && o.position.z > SECRET.minZ && (o.position.x || o.position.z)).map((o) => [o.position.x, o.position.z]);
    buildPlatforms(this, reserved);
    this.events = new ArenaEvents(this);
    this.hitStop = 0;
    this.chain = { n: 0, t: 0 }; // hit combo
    this.player = new Player(this, creature, this.save);
    // arena team: up to three own creatures, switch with 1/2/3; each keeps its own HP, a fallen one stays down
    this.team = teamCreatures.map((c) => ({ c, hp: null, dead: false, used: false }));
    this.team[0].used = true;
    this.teamIdx = 0;
    this.switchCd = 0;
    this.synergy = teamSynergies(teamCreatures);
    this.applyTeamBonus(this.player);
    this.cam = new ThirdPersonCamera(game.aspect, this.bounds);
    this.cam.ceiling = (x, z) => this.env.ceilingAt(x, z) - 0.8;
    this.cam.target.set(0, 0, 8);
    // big (rare) creatures: camera further back so they never fill the screen
    this.cam.dist = (7.5 + Math.max(0, this.player.size - 1) * 2.6) * (this.save.settings.camDist || 1);
    this.camera = this.cam.camera;
    this.applyShadows(game.gfx?.shadowSize || 0);
    this.run = { kills: 0, bossKills: 0, items: {}, itemCount: 0, currency: 0, score: 0, xp: 0, wave: 0, secretFound: false, chestOpened: false, startTime: 0, crystals: 0, eliteKills: 0, events: 0, mult: 1, mainBossKilled: false, secretCrystals: 0 };
    this.waveState = 'break';
    this.waveTimer = 3;
    this.queue = [];
    this.spawnTimer = 0;
    this.foodTimer = 5;
    this.hud = game.ui.hud;
    this.hud.show(this);
    this.hud.banner(this.biome.name, this.biome.desc);
    this.wasLocked = false;
    this.audio.music(this.biome.music);
    this.mode?.init(this);
    this.guide = !mode && !this.save.stats.runs && !this.save.tutorial?.guideDone ? { moved: 0, rolled: false, damage: 0, combo: 0, specials: 0, wave: 0, shown: -1 } : null;
    // rare NPC: Opa Ratte shows up in some normal runs from wave 2 and asks for help
    this.opa = !mode && !this.save.secrets.opa && Math.random() < 0.12 ? { pending: true } : null;
  }

  spawnOpa() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mat('#8a8a7a'));
    body.scale.set(1, 1.2, 0.9);
    body.position.y = 0.7;
    g.add(body);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 6), mat('#3a2a5a'));
    hat.position.y = 1.65;
    g.add(hat);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 4), mat('#7a5a2a'));
    stick.position.set(0.55, 0.7, 0.2);
    g.add(stick);
    const mark = emojiSprite('❓', 0.7);
    mark.position.y = 2.4;
    g.add(mark);
    g.position.copy(this.randomFreePos(8));
    this.scene.add(g);
    Object.assign(this.opa, { pending: false, group: g, mark });
    this.hud.banner('👴 Ein alter Kauz sitzt hier…', 'Geh zu ihm hin.');
  }

  updateOpa() {
    const o = this.opa;
    if (!o || o.pending || o.done) return;
    o.group.rotation.y = Math.atan2(this.player.pos.x - o.group.position.x, this.player.pos.z - o.group.position.z);
    if (!o.goal && this.player.pos.distanceTo(o.group.position) < 2.6) {
      o.goal = this.run.kills + 25;
      this.audio.play('discover');
      this.hud.banner('👴 OPA RATTE', '„Jungchen! Besieg 25 Viecher für mich, die nerven beim Mittagsschlaf.“');
    }
    if (o.goal) this.hud.hint(`👴 Opa Rattes Wunsch: ${Math.max(0, o.goal - this.run.kills)} Gegner übrig`);
    if (o.goal && this.run.kills >= o.goal) {
      o.done = true;
      this.hud.hint(null);
      this.audio.play('secret');
      this.hud.banner('👴 OPA RATTE', '„Danke dir! Am Ende der Runde bekommst du was Feines.“');
      o.group.remove(o.mark);
      const heart = emojiSprite('❤️', 0.7);
      heart.position.y = 2.4;
      o.group.add(heart);
      this.particles.emit(o.group.position.clone().setY(1.5), { count: 40, color: ['#ff6a9a', '#ffd23f'], speed: 4, up: 1, life: 1, size: 0.2 });
    }
  }

  get aliveCount() {
    return this.enemies.filter((e) => !e.dead).length;
  }

  // ---------- world ----------
  addBox(x, y, z, w, h, d, material, collide = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    this.scene.add(m);
    if (collide) {
      const c = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, mesh: m };
      this.colliders.push(c);
      return c;
    }
    return m;
  }

  buildWorld() {
    const s = this.scene;
    const B = this.biome;
    s.add(new THREE.HemisphereLight(B.hemi[0], B.hemi[1], B.hemi[2] * 1.7));
    const moon = new THREE.DirectionalLight(B.sun, B.sunI * 2.4);
    moon.position.set(10, 30, 15);
    s.add(moon);
    s.add(moon.target);
    this.moon = moon;
    // lamps, vault, pipes and props come from the SewerEnvironment; walls and floor share its textures
    this.kit = new SewerKit(B.sewer);
    const repeatTex = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
    const floorTex = repeatTex(this.kit.tex.floor, HALF / 2, HALF / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), mat('#ffffff', { map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    s.add(floor);
    const secretFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 11), mat('#8a7a3a', { map: pixelTexture(64, tileTexture('#a89a4a', '#8a7a3a', 64, 4, 20), 3) }));
    secretFloor.rotation.x = -Math.PI / 2;
    secretFloor.position.set(0, 0.002, -37.5);
    s.add(secretFloor);

    const wallMat = mat('#ffffff', { map: repeatTex(this.kit.tex.brick, 16, 1.25) });
    const y = WALL_H / 2;
    // outer walls (north wall has a cracked gap into the secret room)
    this.addBox(0, y, HALF + 0.5, HALF * 2 + 2, WALL_H, 1, wallMat);
    this.addBox(-HALF - 0.5, y, 0, 1, WALL_H, HALF * 2 + 2, wallMat);
    this.addBox(HALF + 0.5, y, 0, 1, WALL_H, HALF * 2 + 2, wallMat);
    // pieces span from the outer corner (±(HALF+1)) to the gap edge (±2.5)
    const pieceW = HALF + 1 - 2.5;
    this.addBox(-(2.5 + pieceW / 2), y, -HALF - 0.5, pieceW, WALL_H, 1, wallMat);
    this.addBox(2.5 + pieceW / 2, y, -HALF - 0.5, pieceW, WALL_H, 1, wallMat);
    // secret room walls
    this.addBox(SECRET.minX - 0.5, y, -37.5, 1, WALL_H, 12, wallMat);
    this.addBox(SECRET.maxX + 0.5, y, -37.5, 1, WALL_H, 12, wallMat);
    this.addBox(0, y, SECRET.minZ - 0.5, 14, WALL_H, 1, wallMat);
    // breakable cracked wall
    const crackTex = pixelTexture(32, (ctx, sz) => {
      ctx.fillStyle = B.sewer.brick; ctx.fillRect(0, 0, sz, sz);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(14, 12); ctx.lineTo(10, 20); ctx.lineTo(20, 30); ctx.moveTo(14, 12); ctx.lineTo(28, 8); ctx.stroke();
      ctx.fillStyle = '#7a4a21'; ctx.fillRect(18, 18, 6, 6);
    });
    this.crackWall = this.addBox(0, y, -HALF - 0.5, 5, WALL_H, 1, mat('#ffffff', { map: crackTex }));
    this.crackWall.hp = 70;
    this.crackWall.breakable = true;
    // graffiti arrow hint
    const hint = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), basicMat('#ffd23f', { transparent: true, opacity: 0.8, map: pixelTexture(16, (ctx) => { ctx.fillStyle = '#fff'; ctx.fillRect(6, 2, 4, 8); ctx.beginPath(); ctx.moveTo(3, 9); ctx.lineTo(13, 9); ctx.lineTo(8, 14); ctx.fill(); }) }));
    hint.position.set(-4, 3.2, -HALF + 0.01);
    hint.rotation.z = 0.4;
    s.add(hint);

    // pillars
    const pillarMat = mat('#ffffff', { map: repeatTex(this.kit.tex.brick, 1, 1) });
    // only four pillars, pushed to the edges: the middle stays open for fights and bosses
    for (const [px, pz] of [[-25, -16], [25, -16], [-25, 16], [25, 16]]) {
      this.addBox(px, 2, pz, 2.4, 4, 2.4, pillarMat);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3, 0.4, 3), this.kit.mats.metal);
      cap.position.set(px, 4.2, pz);
      s.add(cap);
    }

    // slime pools
    const slimeMat = mat(B.pool.color, { emissive: new THREE.Color(B.pool.emissive), transparent: true, opacity: 0.85 });
    for (const [x, z, r] of [[18, 14, 3], [-20, -18, 3.2], [24, -22, 2.7], [-24, 22, 2.9]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 12), slimeMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.02, z);
      s.add(pool);
      this.slimePools.push({ x, z, r, kind: B.pool.kind });
    }

    // spike traps
    const plateMat = () => mat('#5a5a5a', { emissive: new THREE.Color('#000000') });
    [[14, -10], [-14, 8]].forEach(([x, z], i) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 3), plateMat());
      plate.position.set(x, 0.05, z);
      s.add(plate);
      const spikes = new THREE.Group();
      const sm = mat('#c8c8d0');
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1, 4), sm);
        c.position.set(-1 + a, 0.5, -1 + b);
        spikes.add(c);
      }
      spikes.position.set(x, -1.1, z);
      s.add(spikes);
      this.traps.push({ x, z, plate, spikes, offset: i * 1.1, up: false });
    });

    // toilet geysers
    [[18, -24], [-24, 8]].forEach(([x, z], i) => {
      const t = buildToilet();
      t.scale.setScalar(1.6);
      t.position.set(x, 0, z);
      s.add(t);
      this.colliders.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 1.1, maxZ: z + 0.6 });
      this.geysers.push({ x, z: z + 0.9, timer: 4 + i * 3 });
    });

    // secret room contents
    const chest = new THREE.Group();
    const cb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1), mat('#8a5a2a'));
    cb.position.y = 0.45;
    chest.add(cb);
    const lid = new THREE.Group();
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 1.05), mat('#a86a2a'));
    lidMesh.position.set(0, 0.17, 0.5);
    lid.add(lidMesh);
    lid.position.set(0, 0.9, -0.5);
    chest.add(lid);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.1), mat('#ffd23f', { emissive: new THREE.Color('#5a4000') }));
    lock.position.set(0, 0.8, 0.53);
    chest.add(lock);
    chest.position.set(0, 0, -39);
    s.add(chest);
    this.chest = { group: chest, lid, opened: false };
    const goldThrone = buildToilet();
    goldThrone.traverse((o) => { if (o.material) o.material = mat('#ffd23f', { emissive: new THREE.Color('#4a3000') }); });
    goldThrone.position.set(-4, 0, -41.5);
    goldThrone.scale.setScalar(1.3);
    s.add(goldThrone);
  }

  // ---------- physics helpers ----------
  resolveCollision(pos, r, y = 0) {
    for (const c of this.colliders) {
      if (c.top != null && y >= c.top - 0.05) continue; // standing on top of it

      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (r - d);
          pos.z += (dz / d) * (r - d);
        } else {
          // centre inside the box: push out along the smallest axis
          const pushes = [[c.minX - r - pos.x, 0], [c.maxX + r - pos.x, 0], [0, c.minZ - r - pos.z], [0, c.maxZ + r - pos.z]];
          pushes.sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]));
          pos.x += pushes[0][0];
          pos.z += pushes[0][1];
        }
      }
    }
    const b = this.bounds;
    pos.x = Math.max(b.minX + r, Math.min(b.maxX - r, pos.x));
    pos.z = Math.max(b.minZ + r, Math.min(b.maxZ - r, pos.z));
  }

  // height of the walkable surface under pos (0 = floor, else the top of a platform)
  groundAt(pos, y = Infinity) {
    let g = 0;
    for (const c of this.colliders) {
      if (c.top != null && c.top > g && c.top <= y + 0.35 && pos.x > c.minX - 0.2 && pos.x < c.maxX + 0.2 && pos.z > c.minZ - 0.2 && pos.z < c.maxZ + 0.2) g = c.top;
    }
    return g;
  }

  hitsWall(pos) {
    if (pos.y > WALL_H) return false;
    if (pos.x < this.bounds.minX || pos.x > this.bounds.maxX || pos.z < this.bounds.minZ || pos.z > this.bounds.maxZ) return true;
    return this.colliders.some((c) => pos.x > c.minX && pos.x < c.maxX && pos.z > c.minZ && pos.z < c.maxZ);
  }

  inSlime(pos) {
    return this.slimePools.some((p) => (p.kind === 'slime' || p.kind === 'poison') && (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 < p.r * p.r);
  }

  // lava / blood / poison pools hurt
  poolAt(pos) {
    return this.slimePools.find((p) => p.kind !== 'slime' && (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 < p.r * p.r) || null;
  }

  randomFreePos(minDistFromPlayer = 0) {
    for (let i = 0; i < 40; i++) {
      const p = new THREE.Vector3((Math.random() * 2 - 1) * (HALF - 3), 0, (Math.random() * 2 - 1) * (HALF - 3));
      if (this.hitsWall(p) || this.inSlime(p) || this.poolAt(p) || this.hazards?.inRiver(p)) continue;
      if (minDistFromPlayer && p.distanceTo(this.player.pos) < minDistFromPlayer) continue;
      return p;
    }
    return new THREE.Vector3(0, 0, 0);
  }

  // ---------- effects / utilities ----------
  shake(n) {
    this.cam.shakeAmt = Math.max(this.cam.shakeAmt, n);
  }

  flashScreen(color) {
    this.game.ui.flash(color, 0.25);
  }

  mutationColor(k) {
    return MUTATIONS[k]?.color || '#ffffff';
  }

  later(sec, fn) {
    this.timers.push({ t: sec, fn });
  }

  addTemp(obj, life) {
    this.scene.add(obj);
    this.temps.push({ obj, life });
  }

  addWarning(pos, radius, duration) {
    const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.92, radius, 24), basicMat('#ff2a2a', { transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, 0.06, pos.z);
    this.scene.add(m);
    this.warnings.push({ mesh: m, t: duration, max: duration });
  }

  floatText(pos, text, cls, color) {
    const el = this.hud.floatText(text, cls, color);
    this.floats.push({ el, pos: pos.clone(), life: 0.9, vy: 1.6 });
    if (this.floats.length > 45) {
      const f = this.floats.shift();
      f.el.remove();
    }
  }

  // ---------- enemies ----------
  spawnEnemy(type, pos, boss = false, elite = false) {
    const p = pos || this.spawnPoint();
    const e = new Enemy(this, type, p, Math.max(1, this.run.wave), boss, elite);
    if (this.mode) {
      const sc = this.mode.scale(this, e);
      e.maxHp = e.hp = Math.round(e.maxHp * sc.hp);
      e.dmg *= sc.dmg;
    }
    if (elite) this.particles.ring(p.clone().setY(0.4), { count: 30, color: ['#ffd23f', '#ffffff'], speed: 6, life: 0.5, size: 0.25 });
    this.enemies.push(e);
    // group enemies bring their swarm along
    if (!boss && e.def.group && !this.spawningGroup) {
      this.spawningGroup = true;
      for (let i = 1; i < e.def.group; i++) this.spawnEnemy(type, p.clone().add(new THREE.Vector3(Math.cos(i * 2) * 1.5, 0, Math.sin(i * 2) * 1.5)));
      this.spawningGroup = false;
    }
    this.particles.emit(p.clone().setY(0.5), { count: boss ? 80 : 14, color: ['#3a3a2a', '#5a5a3a', '#8ac83a'], speed: boss ? 8 : 3, up: 1, life: 0.8, size: boss ? 0.4 : 0.2 });
    if (boss) {
      this.boss = e;
      this.audio.play('bossRoar');
      this.audio.music('boss');
      this.hud.banner(e.def.name, 'BOSS-KAMPF!');
      this.shake(1);
    }
    return e;
  }

  // weighted random enemy from this biome's pool
  randomEnemyType(wave = this.run.wave) {
    const types = Object.entries(this.biome.enemies).filter(([k]) => ENEMY_TYPES[k] && ENEMY_TYPES[k].minWave <= Math.max(1, wave));
    let x = Math.random() * types.reduce((s, [, w]) => s + w, 0);
    for (const [k, w] of types) { x -= w; if (x <= 0) return k; }
    return types[0]?.[0] || 'ratte';
  }

  spawnPoint() {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * (HALF - 3), 0, Math.sin(a) * (HALF - 3));
      p.x = Math.max(-HALF + 2, Math.min(HALF - 2, p.x));
      p.z = Math.max(-HALF + 2, Math.min(HALF - 2, p.z));
      if (p.distanceTo(this.player.pos) > 12 && !this.hitsWall(p)) return p;
    }
    return this.randomFreePos(10);
  }

  // called by the combat system when an enemy dies
  removeEnemy(e, byPlayer) {
    if (!byPlayer) return;
    const r = this.run;
    r.kills++;
    r.xp += e.def.xp;
    r.score += Math.round((e.def.score + this.run.wave * 2) * r.mult * (e.elite ? 3 : 1) * comboMult(this.chain.n));
    this.creature.kills++;
    const luck = this.player.mods.luck;
    if (e.elite) {
      r.eliteKills++;
      // special modes are repeatable: crystals from elites only sometimes there
      if (!this.mode || Math.random() < 0.25) this.dropCrystal(e.pos.clone());
      for (let i = 0; i < 3; i++) this.dropCurrency(e.pos.clone(), 2);
    }
    if (e.isBoss) {
      r.bossKills++;
      r.score += 300 * this.run.wave / 5;
      if (e.type === this.biome.boss) r.mainBossKilled = true;
      this.boss = null;
      this.hud.bossBar(null);
      this.closeBossPortal();
      if (!this.mode) this.hud.banner(`${e.def.name} BESIEGT!`, 'Das Abfluss-Portal ist offen: Betreten beendet die Runde mit +50 % Kackcoins');
      else this.hud.banner(`${e.def.name} BESIEGT!`, '');
      this.audio.play('bossDefeated');
      this.audio.music(this.biome.music);
      const nCrystals = this.mode ? 0 : e.type === this.biome.boss ? 3 : 1; // modes pay crystals through their own capped rewards
      for (let i = 0; i < nCrystals; i++) this.dropCrystal(e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)));
      for (let i = 0; i < 4; i++) this.spawnPickup(rollLoot(Math.random, luck + 0.5, i === 0 ? 'epic' : 'rare'), e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)));
      for (let i = 0; i < 8; i++) this.dropCurrency(e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5)), 3);
      if (this.mode) this.mode.onBossKilled(this, e); else this.openPortal();
      return;
    }
    if (Math.random() < 0.3 + luck * 0.1) this.spawnPickup(rollLoot(Math.random, luck + this.run.wave * 0.02), e.pos.clone());
    if (Math.random() < 0.55) this.dropCurrency(e.pos.clone(), 1 + (Math.random() < 0.3 ? 1 : 0));
    if (Math.random() < 0.004 + luck * 0.002) this.dropCrystal(e.pos.clone());
  }

  // ---------- loot ----------
  spawnPickup(itemId, pos, fromSky = false) {
    const it = ITEMS[itemId];
    if (!it) return;
    const sprite = emojiSprite(it.icon, 0.9);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 10), basicMat(RARITIES[it.rarity].color, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    ring.rotation.x = -Math.PI / 2;
    const g = new THREE.Group();
    g.add(sprite, ring);
    this.scene.add(g);
    const p = pos.clone();
    this.pickups.push({ kind: 'item', id: itemId, item: it, group: g, sprite, ring, pos: p, y: fromSky ? 14 : 0.5, vy: fromSky ? 0 : 6, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, age: 0 });
  }

  dropCurrency(pos, amount, fromSky = false) {
    const sprite = emojiSprite('🪙', 0.6);
    this.scene.add(sprite);
    this.pickups.push({ kind: 'currency', amount, group: sprite, sprite, pos: pos.clone(), y: fromSky ? 12 : 0.5, vy: fromSky ? 0 : 5, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, age: 0 });
  }

  dropCrystal(pos, still = false) {
    const sprite = emojiSprite('💠', 0.8);
    this.scene.add(sprite);
    this.pickups.push({ kind: 'crystal', amount: 1, group: sprite, sprite, pos: pos.clone(), y: still ? 0.6 : 0.5, vy: still ? 0 : 7, vx: still ? 0 : (Math.random() - 0.5) * 3, vz: still ? 0 : (Math.random() - 0.5) * 3, age: 0 });
  }

  collect(pk) {
    const r = this.run;
    if (pk.kind === 'currency') {
      r.currency += pk.amount * r.mult;
      this.audio.play('coin', { gap: 0.03 });
    } else if (pk.kind === 'crystal') {
      r.crystals += pk.amount;
      r.score += 100;
      this.audio.play('crystal');
      this.floatText(pk.pos.clone().setY(1.5), '+1 💠', 'crit', '#7ae8ff');
      this.particles.emit(pk.pos.clone().setY(0.8), { count: 24, color: ['#7ae8ff', '#ffffff'], speed: 4, up: 1, life: 0.7, size: 0.15 });
    } else {
      r.items[pk.id] = (r.items[pk.id] || 0) + 1;
      r.itemCount++;
      r.score += 5 * (RARITIES[pk.item.rarity].order + 1);
      this.audio.play(RARITIES[pk.item.rarity].order >= 2 ? 'rarePickup' : 'pickup');
      this.hud.loot(pk.item);
      this.particles.emit(pk.pos.clone().setY(0.8), { count: 14, color: RARITIES[pk.item.rarity].color, speed: 3, up: 1, life: 0.6, size: 0.12 });
    }
  }

  updatePickups(dt) {
    const p = this.player;
    const magnet = 2.4 * p.mods.magnet;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      // pop/fall physics
      if (pk.y > 0.5 || pk.vy !== 0) {
        pk.vy -= 20 * dt;
        pk.y += pk.vy * dt;
        pk.pos.x += pk.vx * dt;
        pk.pos.z += pk.vz * dt;
        if (pk.y <= 0.5) { pk.y = 0.5; pk.vy = 0; }
        this.resolveCollision(pk.pos, 0.3);
      }
      const d = Math.hypot(p.pos.x - pk.pos.x, p.pos.z - pk.pos.z);
      if (!p.dead && pk.age > 0.35 && d < magnet) {
        const k = Math.min(1, dt * (14 - d * 2));
        pk.pos.x += (p.pos.x - pk.pos.x) * k;
        pk.pos.z += (p.pos.z - pk.pos.z) * k;
      }
      const bob = pk.vy === 0 ? Math.sin(this.time * 4 + i) * 0.15 : 0;
      pk.group.position.set(pk.pos.x, pk.kind === 'item' ? 0 : pk.y + bob, pk.pos.z);
      if (pk.kind === 'item') {
        pk.sprite.position.y = pk.y + bob + 0.2;
        pk.ring.position.y = 0.05;
        pk.ring.rotation.z += dt * 2;
      }
      const lifetime = pk.kind === 'currency' ? 30 : 50;
      if (pk.age > lifetime - 5) pk.group.visible = Math.floor(pk.age * 8) % 2 === 0;
      const collected = !p.dead && pk.age > 0.35 && d < 0.9 + p.radius && Math.abs(p.y - (pk.y - 0.5)) < 2;
      if (collected) this.collect(pk);
      if (collected || pk.age > lifetime) {
        pk.group.removeFromParent();
        if (pk.ring) { pk.ring.geometry.dispose(); pk.ring.material.dispose(); }
        pk.sprite.material.dispose();
        this.pickups.splice(i, 1);
      }
    }
    // random food falls from the sky
    this.foodTimer -= dt;
    if (this.foodTimer <= 0) {
      this.foodTimer = 6 + Math.random() * 4;
      if (this.pickups.filter((q) => q.kind === 'item').length < 10) {
        const pos = this.randomFreePos(4);
        this.spawnPickup(rollLoot(Math.random, p.mods.luck), pos, true);
        this.addWarning(pos, 0.8, 1.2);
      }
    }
  }

  // ---------- secret room / breakables ----------
  hitBreakables(point, range, dmg) {
    this.hazards.hit(point, range, dmg);
    this.env?.hit(point);
    const w = this.crackWall;
    if (w && w.hp > 0) {
      const cx = Math.max(w.minX, Math.min(point.x, w.maxX));
      const cz = Math.max(w.minZ, Math.min(point.z, w.maxZ));
      if (Math.hypot(point.x - cx, point.z - cz) < range) {
        w.hp -= dmg;
        this.particles.emit(new THREE.Vector3(cx, 1.5, cz), { count: 10, color: ['#4a5a4a', '#2a3a2a'], speed: 4, life: 0.6, size: 0.2 });
        this.audio.play('hit');
        w.mesh.position.x = (Math.random() - 0.5) * 0.15;
        if (w.hp <= 0) this.breakSecretWall();
      }
    }
  }

  breakSecretWall() {
    const w = this.crackWall;
    this.colliders = this.colliders.filter((c) => c !== w);
    w.mesh.removeFromParent();
    disposeObject(w.mesh);
    this.particles.emit(new THREE.Vector3(0, 2, -HALF), { count: 120, color: ['#4a5a4a', '#2a3a2a', '#7a4a21'], speed: 8, life: 1.2, size: 0.35 });
    this.audio.play('explosion');
    this.audio.play('secret');
    this.shake(0.6);
    this.run.secretFound = true;
    this.hud.banner('GEHEIMRAUM ENTDECKT!', 'Hinter der Wand wartet eine Schatztruhe…');
  }

  updateChest() {
    const c = this.chest;
    if (c.opened) {
      c.lid.rotation.x = Math.max(-1.9, c.lid.rotation.x - 0.08);
      return;
    }
    const d = this.player.pos.distanceTo(c.group.position);
    if (d < 2.2) {
      c.opened = true;
      this.run.chestOpened = true;
      this.audio.play('rarePickup');
      this.audio.play('secret');
      const luck = this.player.mods.luck;
      for (let i = 0; i < 4; i++) this.spawnPickup(rollLoot(Math.random, luck + 0.6, i === 0 ? 'epic' : 'rare'), c.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, 1.5)));
      for (let i = 0; i < 10; i++) this.dropCurrency(c.group.position.clone().add(new THREE.Vector3(0, 0, 1.5)), 4);
      this.particles.emit(c.group.position.clone().setY(1), { count: 80, color: ['#ffd23f', '#ffffff'], speed: 6, up: 1.5, life: 1.4, size: 0.2 });
      this.dropCrystal(c.group.position.clone().add(new THREE.Vector3(0, 0, 1.5)));
      this.hud.banner('SCHATZ!', 'Seltene Zutaten, ein Haufen Kackcoins und ein Mutationskristall');
    }
  }

  // ---------- traps ----------
  updateTraps(dt) {
    const p = this.player;
    for (const t of this.traps) {
      const phase = (this.time + t.offset) % 4.5;
      const warn = phase > 1.8 && phase < 2.6;
      const up = phase >= 2.6 && phase < 3.5;
      t.plate.material.emissive.setRGB(warn && Math.floor(phase * 10) % 2 ? 0.6 : 0, 0, 0);
      const targetY = up ? 0 : -1.1;
      t.spikes.position.y += (targetY - t.spikes.position.y) * Math.min(1, dt * (up ? 30 : 6));
      if (up && !t.up) this.audio.play('trap');
      t.up = up;
      if (!up) continue;
      const inside = (q) => Math.abs(q.x - t.x) < 1.6 && Math.abs(q.z - t.z) < 1.6;
      if (inside(p.pos) && p.y < 0.6) p.takeDamage(12, new THREE.Vector3(0, 0, 0));
      for (const e of this.enemies) if (!e.dead && inside(e.pos)) this.combat.tickDamage(e, 40 * dt, '#c8c8d0');
    }
    for (const g of this.geysers) {
      g.timer -= dt;
      const pos = new THREE.Vector3(g.x, 0, g.z);
      if (g.timer < 1 && g.timer > 0 && Math.random() < 0.5) this.particles.emit(pos.clone().setY(1), { count: 2, color: '#a0d8ff', speed: 1.5, up: 1, life: 0.5, size: 0.15 });
      if (g.timer <= 0) {
        g.timer = 7 + Math.random() * 3;
        g.erupt = 0.9;
        this.audio.play('geyser');
      }
      if (g.erupt > 0) {
        g.erupt -= dt;
        this.particles.emit(pos.clone().setY(1.2), { count: 6, color: ['#a0d8ff', '#ffffff', '#5a7a3a'], speed: 2, vy: 14, life: 0.9, size: 0.3, gravity: 10, radius: 0.6 });
        if (p.pos.distanceTo(pos) < 2 && p.y < 1) { p.launch = 17; p.takeDamage(5); }
        for (const e of this.enemies) {
          if (!e.dead && !e.isBoss && e.pos.distanceTo(pos) < 2.4 && e.y < 0.5) { e.vy = 12; this.combat.damageEnemy(e, 25, { silent: true }); }
        }
      }
    }
  }

  // ---------- waves ----------
  startWave() {
    if (this.mode) { this.mode.startWave(this); return; }
    if (this.opa?.pending && this.run.wave >= 1) this.spawnOpa();
    const r = this.run;
    r.wave++;
    const w = r.wave;
    const isBoss = w % 5 === 0;
    this.queue = [];
    const total = Math.min(46, isBoss ? 4 + w : 5 + Math.round(w * 2.2));
    for (let i = 0; i < total; i++) this.queue.push(this.randomEnemyType(w));
    if (isBoss) {
      const bossType = bossForWave(this.biomeId, w);
      this.openBossPortal(bossType);
      this.hud.banner(`WELLE ${w}`, `BOSS-PORTAL ÖFFNET SICH: ${BOSS_TYPES[bossType].name}`);
      this.spawnTimer = 3;
    } else {
      this.hud.banner(`WELLE ${w}`, `${total} Gegner im Anmarsch`);
      this.audio.play('wave');
    }
    this.waveState = 'fight';
    if (!isBoss) this.spawnTimer = 0.5;
  }

  // ---------- boss portal ----------
  openBossPortal(bossType) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3, 0.35, 6, 24), mat('#ff2a2a', { emissive: new THREE.Color('#8a0000') }));
    ring.position.y = 3.4;
    g.add(ring);
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(2.8, 20), basicMat('#2a0010', { transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    swirl.position.y = 3.4;
    g.add(swirl);
    g.position.set(0, 0, -20);
    this.scene.add(g);
    this.bossPortal = { group: g, ring, swirl, t: 0 };
    this.audio.play('bossRoar');
    this.shake(0.6);
    this.later(2.2, () => {
      if (this.over) return;
      this.particles.emit(new THREE.Vector3(0, 3, -20), { count: 120, color: ['#ff2a2a', '#000000', '#ffffff'], speed: 10, up: 0.5, life: 1, size: 0.35 });
      this.spawnEnemy(bossType, new THREE.Vector3(0, 0, -18), true);
    });
  }

  closeBossPortal() {
    const bp = this.bossPortal;
    if (!bp) return;
    bp.group.removeFromParent();
    disposeObject(bp.group);
    this.bossPortal = null;
  }

  updateBossPortal(dt) {
    const bp = this.bossPortal;
    if (!bp) return;
    bp.t += dt;
    bp.ring.rotation.z += dt * 3;
    bp.swirl.rotation.z -= dt * 5;
    bp.group.scale.setScalar(Math.min(1, bp.t * 1.5));
    if (Math.random() < 0.7) this.particles.emit(new THREE.Vector3((Math.random() - 0.5) * 5, 3.4 + (Math.random() - 0.5) * 5, -20), { count: 1, color: ['#ff2a2a', '#5a0000'], speed: 1, gravity: 0, life: 0.6, size: 0.25 });
  }

  updateWaves(dt) {
    if (this.player.dead) return;
    if (this.waveState === 'done') return;
    if (this.waveState === 'break') {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.startWave();
      return;
    }
    this.spawnTimer -= dt;
    if (this.queue.length && this.spawnTimer <= 0 && this.aliveCount < MAX_ALIVE) {
      const eliteChance = (this.mode?.forceElite ? 1 : this.mode?.eliteChance || 0) + (this.run.wave >= 3 ? 0.03 + this.run.wave * 0.004 : 0) * (this.save.boosters.elite > 0 ? 3 : 1) + (this.save.boosters.elite > 0 ? 0.04 : 0);
      this.spawnEnemy(this.queue.shift(), null, false, Math.random() < eliteChance);
      this.spawnTimer = Math.max(0.22, 1.0 - this.run.wave * 0.04);
    }
    if (!this.queue.length && this.aliveCount === 0 && !this.bossPortal && this.mode) {
      this.waveState = 'done';
      this.mode.onClear(this);
      return;
    }
    if (!this.queue.length && this.aliveCount === 0 && !this.bossPortal) {
      this.waveState = 'break';
      this.waveTimer = 5;
      this.run.score += this.run.wave * 100;
      this.player.heal(this.player.maxHp * 0.15);
      this.hud.banner('WELLE GESCHAFFT!', `+${this.run.wave * 100} Punkte · nächste Welle in 5 s`);
      this.audio.play('levelup');
    }
  }

  // ---------- portal ----------
  openPortal() {
    if (this.portal) return;
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.25, 6, 16), mat('#5aff3a', { emissive: new THREE.Color('#2a8a1a') }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    g.add(ring);
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), basicMat('#1a4a0a', { transparent: true, opacity: 0.85 }));
    swirl.rotation.x = -Math.PI / 2;
    swirl.position.y = 0.1;
    g.add(swirl);
    g.position.set(0, 0, 0);
    this.scene.add(g);
    this.portal = { group: g, time: 30 };
  }

  updatePortal(dt) {
    const pt = this.portal;
    if (!pt) return;
    pt.time -= dt;
    pt.group.rotation.y += dt * 2;
    if (Math.random() < 0.6) this.particles.emit(new THREE.Vector3(Math.cos(this.time * 5) * 1.5, 0.3, Math.sin(this.time * 5) * 1.5), { count: 2, color: ['#5aff3a', '#7a4a21'], speed: 0.5, gravity: -3, life: 0.8, size: 0.15 });
    this.hud.hint(`Abfluss-Portal (Mitte): noch ${Math.ceil(pt.time)} s · +50 % Kackcoins`);
    if (this.player.pos.distanceTo(pt.group.position) < 1.8 && this.player.y < 1) {
      this.audio.play('flush');
      this.endRun('portal');
      return;
    }
    if (pt.time <= 0) {
      pt.group.removeFromParent();
      disposeObject(pt.group);
      this.portal = null;
      this.hud.hint(null);
    }
  }

  // ---------- main loop ----------
  setPaused(p) {
    if (this.over) return;
    this.paused = p;
    this.hud.showPause(p);
    if (p) this.input.releaseLock();
    this.input.reset();
  }

  applyTeamBonus(p) {
    const b = this.synergy.bonus;
    p.maxHp = Math.round(p.maxHp * b.hp);
    p.hp = p.maxHp;
    p.baseAtk *= b.atk;
    p.atk = p.baseAtk;
    p.speed *= b.spd;
    p.mods.armor *= b.armor;
  }

  // swap the creature on the field; forced = the current one just fell
  switchTo(i, forced = false) {
    const next = this.team[i];
    if (!next || i === this.teamIdx || next.dead) return false;
    if (!forced && (this.switchCd > 0 || this.player.dead)) return false;
    const old = this.player;
    this.team[this.teamIdx].hp = old.dead ? 0 : old.hp;
    this.team[this.teamIdx].hpMax = old.maxHp;
    const p = new Player(this, next.c, this.save);
    this.applyTeamBonus(p);
    if (next.hp != null) p.hp = Math.max(1, Math.min(p.maxHp, next.hp));
    if (next.lastStandUsed) p.lastStand = false;
    p.pos.copy(old.pos);
    p.facing = old.facing;
    p.invuln = 1.2;
    old.dispose();
    this.player = p;
    this.teamIdx = i;
    next.used = true;
    this.switchCd = 8;
    this.save.stats.teamSwitches = (this.save.stats.teamSwitches || 0) + 1;
    this.cam.dist = 7.5 + Math.max(0, p.size - 1) * 2.6;
    this.particles.emit(p.pos.clone().setY(1), { count: 50, color: ['#ffffff', '#ffd23f', '#8ac83a'], speed: 6, up: 1, life: 0.8, size: 0.2 });
    this.audio.play('teleport');
    this.hud.show(this);
    if (this.guide) this.guide.shown = -1;
    this.hud.banner(forced ? 'EINGEWECHSELT!' : 'WECHSEL!', `${displayName(next.c)} übernimmt.`);
    return true;
  }

  onPlayerDeath() {
    this.team[this.teamIdx].dead = true;
    this.team[this.teamIdx].hp = 0;
    const alive = this.team.findIndex((m) => !m.dead);
    if (alive >= 0) {
      this.hud.banner('KREATUR GEPLATZT!', 'Das nächste Teammitglied springt ein…');
      this.later(1.2, () => this.switchTo(alive, true));
      return;
    }
    this.hud.banner('KALLE IST GEPLATZT!', 'Deine Beute bleibt dir erhalten.');
    this.later(2.2, () => this.endRun('death'));
  }

  // shadow quality from the settings (0 = off). The light follows the player, so a small map is enough.
  applyShadows(size) {
    const m = this.moon;
    if (!m) return;
    m.castShadow = size > 0;
    if (size > 0) {
      m.shadow.mapSize.set(size, size);
      const c = m.shadow.camera;
      c.left = c.bottom = -22; c.right = c.top = 22; c.near = 1; c.far = 80;
      c.updateProjectionMatrix();
      m.shadow.bias = -0.0015;
      m.shadow.map?.dispose();
      m.shadow.map = null;
    }
    this.shadowSize = size;
    this.shadowScan = 0;
  }

  // new meshes (enemies, pickups) get shadow flags; runs once a second, only with shadows on
  updateShadows(dt) {
    if (!this.shadowSize) return;
    const p = this.player.pos;
    this.moon.position.set(p.x + 10, 30, p.z + 15);
    this.moon.target.position.set(p.x, 0, p.z);
    this.shadowScan -= dt;
    if (this.shadowScan > 0) return;
    this.shadowScan = 1;
    this.scene.traverse((o) => {
      if (o.isMesh && !o.userData.shadowSet) {
        o.userData.shadowSet = true;
        o.receiveShadow = true;
        o.castShadow = !o.material?.transparent;
      }
    });
  }

  // first arena run ever: step-by-step hints that wait for the real action
  updateGuide(dt) {
    const g = this.guide;
    const p = this.player;
    g.moved += Math.hypot(p.vel.x, p.vel.z) * dt;
    if (p.rolling > 0) g.rolled = true;
    g.damage = this.run.damage || 0;
    g.combo = Math.max(g.combo, this.chain.n);
    g.specials = this.run.specials || 0;
    g.wave = this.run.wave;
    const i = guideIndex(g);
    if (i >= GUIDE_STEPS.length) {
      this.guide = null;
      this.save.tutorial.guideDone = true;
      this.hud.guide(null);
      this.hud.banner('Gut gemacht!', 'Jetzt weißt du alles für den Kampf.');
      this.audio.play('rarePickup');
      return;
    }
    if (i !== g.shown) { g.shown = i; this.hud.guide(GUIDE_STEPS[i].text, i + 1, GUIDE_STEPS.length); if (i) this.audio.play('pickup'); }
  }

  update(dt) {
    const input = this.input;
    // losing pointer lock (Esc) pauses the game
    const locked = input.locked;
    if (this.wasLocked && !locked && !this.paused && !this.over) this.setPaused(true);
    this.wasLocked = locked;
    if (!this.paused && (input.pressed('Escape') || input.pressed('KeyP'))) this.setPaused(true);
    this.hud.lockHint(!locked && !this.paused && !this.over);
    if (this.paused || this.over) {
      input.endFrame();
      return;
    }
    // hit stop: the world freezes for a few frames on strong hits (input stays queued)
    if (this.hitStop > 0) { this.hitStop -= dt; return; }
    this.chain.t -= dt;
    if (this.chain.t <= 0 && this.chain.n) this.chain.n = 0;
    this.time += dt;
    this.run.startTime += dt;

    this.switchCd = Math.max(0, this.switchCd - dt);
    if (this.team.length > 1) ['Digit1', 'Digit2', 'Digit3'].forEach((k, i) => { if (input.pressed(k)) this.switchTo(i); });
    this.player.update(dt, input, this.cam);
    if (this.guide) this.updateGuide(dt);
    this.updateShadows(dt);
    this.cam.update(dt, new THREE.Vector3(this.player.pos.x, this.player.y * 0.6 + Math.max(0, this.player.size - 1) * 0.6, this.player.pos.z), input, this.save.settings);
    for (const e of [...this.enemies]) {
      if (!e.dead) {
        e.update(dt);
        if (e.model.userData.update) e.model.userData.update(this.time, dt);
      }
    }
    // remove dead enemies after the frame
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].dead) {
        this.enemies[i].dispose();
        this.enemies.splice(i, 1);
      }
    }
    if (this.boss) this.hud.bossBar(this.boss.def.name, this.boss.hp / this.boss.maxHp);

    this.combat.updateProjectiles(dt);
    this.combat.updateZones(dt);
    this.updatePickups(dt);
    this.updateTraps(dt);
    this.updateChest();
    this.updateWaves(dt);
    this.updatePortal(dt);
    this.updateBossPortal(dt);
    this.hazards.update(dt);
    this.env.update(dt);
    this.events.update(dt);
    this.mode?.update?.(this, dt);
    this.updateOpa();
    const pool = !this.player.dead && this.player.y < 0.2 ? this.poolAt(this.player.pos) : null;
    if (pool) this.hazards.hurtTick(this.player, (pool.kind === 'poison' ? 6 : 12) * dt);

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= dt;
      if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); }
    }
    for (let i = this.temps.length - 1; i >= 0; i--) {
      const t = this.temps[i];
      t.life -= dt;
      if (t.life <= 0) { t.obj.removeFromParent(); disposeObject(t.obj); this.temps.splice(i, 1); }
    }
    for (let i = this.warnings.length - 1; i >= 0; i--) {
      const w = this.warnings[i];
      w.t -= dt;
      w.mesh.material.opacity = 0.35 + Math.abs(Math.sin(this.time * 12)) * 0.5;
      w.mesh.scale.setScalar(1 - (w.t / w.max) * 0.3);
      if (w.t <= 0) { w.mesh.removeFromParent(); disposeObject(w.mesh); this.warnings.splice(i, 1); }
    }
    this.particles.update(dt);
    this.updateFloats(dt);
    this.hud.update(this);
    input.endFrame();
  }

  updateFloats(dt) {
    const w = this.game.width, h = this.game.height;
    const v = new THREE.Vector3();
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.pos.y += f.vy * dt;
      if (f.life <= 0) { f.el.remove(); this.floats.splice(i, 1); continue; }
      v.copy(f.pos).project(this.camera);
      if (v.z > 1) { f.el.style.display = 'none'; continue; }
      f.el.style.display = '';
      f.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%) scale(${0.8 + f.life * 0.4})`;
      f.el.style.opacity = Math.min(1, f.life * 2.5);
    }
  }

  endRun(reason) {
    if (this.over) return;
    this.over = true;
    this.input.releaseLock();
    const r = this.run;
    const currency = Math.round(r.currency * (reason === 'portal' ? 1.5 : 1));
    const result = {
      reason,
      wave: r.wave,
      kills: r.kills,
      bossKills: r.bossKills,
      items: r.items,
      itemCount: r.itemCount,
      currency,
      xp: r.xp + r.wave * 12,
      score: r.score,
      secretFound: r.secretFound,
      crystals: r.crystals,
      eliteKills: r.eliteKills,
      events: r.events,
      biome: this.biomeId,
      mainBossKilled: r.mainBossKilled,
      time: Math.round(r.startTime),
      creatureUid: this.creature.uid,
      teamUids: this.team.filter((m) => m.used).map((m) => m.c.uid),
      mode: this.mode?.result(this, reason) || null,
      damage: Math.round(r.damage || 0),
      opaDone: !!this.opa?.done,
    };
    // the game picks this up after the frame, so nothing is disposed mid-update
    this.result = result;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    for (const f of this.floats) f.el.remove();
    this.floats = [];
    this.combat.dispose();
    for (const e of this.enemies) e.dispose();
    this.player.dispose();
    this.particles.dispose();
    disposeObject(this.scene);
    this.hud.hide();
  }
}
