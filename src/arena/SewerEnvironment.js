// The sewer around the arena: vaulted brick ceiling, pipes, catwalks, side tunnels, lamps, light shafts,
// waterfalls from leaking pipes, floating trash and per-biome props. Also the living parts:
// flickering lamps, sparks, pipe bursts, steam, ceiling collapses, the floodgate switch and ambient sounds.
import * as THREE from 'three';
import { mat, basicMat, pixelTexture } from '../render/ps1.js';
import { SewerKit, mergeStatic, waterTexture } from './SewerKit.js';
import { BIOMES, BIOME_ORDER } from './ArenaBiomeDatabase.js';

const SPRING = 7; // where the vault starts above the walls
const RIVER_Z = -2.1;
const rnd = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class SewerEnvironment {
  constructor(arena, half, secret) {
    this.a = arena;
    this.H = half;
    this.secret = secret;
    this.biome = arena.biome;
    this.style = arena.biome.sewer;
    this.kit = arena.kit;
    this.vault = this.style.vault;
    this.time = 0;
    this.lights = [];
    this.beacons = [];
    this.waterfalls = [];
    this.floaters = [];
    this.shafts = [];
    this.sparkBoxes = [];
    this.bursts = [];
    this.spinners = [];
    this.pistons = [];
    this.pulseMats = [];
    this.collapseTimer = rnd(18, 26);
    this.dripTimer = 1;
    this.rumbleTimer = rnd(10, 16);
    this.floodgate = 0;
    this.switchCd = 0;
    this.static = new THREE.Group();
    this.dynamic = new THREE.Group();
    this.build();
    // static decoration becomes a handful of merged meshes
    const merged = mergeStatic(this.static);
    arena.scene.add(merged, this.dynamic);
  }

  // height of the vault above a point (camera clamp)
  ceilingAt(x, z) {
    if (z < -this.H) return 5;
    const k = Math.min(1, Math.abs(x) / (this.H + 1));
    return SPRING + this.vault * Math.sqrt(1 - k * k);
  }

  // a free floor spot outside the spawn lane (player starts at 0,8; camera sits behind it)
  floorSpot() {
    for (let i = 0; i < 20; i++) {
      const p = this.a.randomFreePos(0);
      if (Math.abs(p.x) > 4 || p.z < 5) return p;
    }
    return this.a.randomFreePos(0);
  }

  add(o, dynamic = false) {
    (dynamic ? this.dynamic : this.static).add(o);
    return o;
  }

  // ---------- build ----------
  build() {
    this.buildVault();
    this.buildWallDressing();
    this.buildCanalDressing();
    this.buildLights();
    this.buildFloorDetails();
    this.buildInteractive();
    this.buildTransitionGate();
    for (const p of this.style.props) this[`prop_${p}`]?.();
  }

  buildVault() {
    const H = this.H, k = this.kit;
    const brick = k.tex.brick.clone();
    brick.repeat.set(20, 6);
    brick.needsUpdate = true;
    const vaultMat = mat('#ffffff', { map: brick, side: THREE.DoubleSide });
    const len = 80;
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true, -Math.PI / 2, Math.PI), vaultMat);
    vault.rotation.x = -Math.PI / 2;
    vault.scale.set(H + 1, len, this.vault);
    vault.position.set(0, SPRING, -6);
    this.add(vault);
    // end caps
    for (const z of [-H - 1, H + 1]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(1, 20, 0, Math.PI), vaultMat);
      cap.scale.set(H + 1, this.vault, 1);
      cap.position.set(0, SPRING, z);
      this.add(cap);
    }
    // upper walls between collision walls (5 m) and the vault spring line
    const upper = mat('#ffffff', { map: (() => { const t = k.tex.brick.clone(); t.repeat.set(16, 0.5); t.needsUpdate = true; return t; })() });
    for (const [x, z, w, d] of [[0, H + 0.5, H * 2 + 2, 1], [0, -H - 0.5, H * 2 + 2, 1], [-H - 0.5, 0, 1, H * 2 + 2], [H + 0.5, 0, 1, H * 2 + 2]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), upper);
      m.position.set(x, 6, z);
      this.add(m);
    }
    // ceiling of the secret maintenance room
    const lid = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 12), k.mats.concrete);
    lid.position.set(0, 5.2, -37.5);
    this.add(lid);
    // brick ribs every 10 m
    const ribMat = mat(new THREE.Color(this.style.brick).multiplyScalar(0.7));
    for (let z = -H + 2; z <= H; z += 10) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * Math.PI;
        pts.push(V(Math.cos(t) * (H + 0.4), SPRING + Math.sin(t) * (this.vault - 0.3), z));
      }
      this.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.45, 4), ribMat));
    }
    // two big pipes running along the vault
    for (const x of [-9, 9]) {
      const y = this.ceilingAt(x, 0) - 1.4;
      this.add(k.pipe(V(x, y, -H), V(x, y, H), 0.7));
    }
  }

  // things that hang on the four walls
  buildWallDressing() {
    const H = this.H, k = this.kit;
    const E = V(-1, 0, 0), W = V(1, 0, 0), N = V(0, 0, 1), S = V(0, 0, -1);
    // long horizontal pipes
    for (const [x, n] of [[H - 0.55, E], [-H + 0.55, W]]) {
      this.add(k.pipe(V(x, 3.6, -H + 1), V(x, 3.6, H - 1), 0.45));
      this.add(k.pipe(V(x + n.x * 0.35, 2.3, -H + 1), V(x + n.x * 0.35, 2.3, H - 1), 0.22, k.mats.rust));
      for (const z of [-10, 10, -30, 30]) {
        this.add(k.pipe(V(x, 0, z), V(x, SPRING + 1, z), 0.35));
        this.add(k.valveWheel(V(x + n.x * 0.45, 1.4, z), n));
      }
    }
    for (const [z, n] of [[H - 0.55, S], [-H + 0.55, N]]) {
      for (const [x0, x1] of [[-H + 1, -4], [4, H - 1]]) this.add(k.pipe(V(x0, 3.8, z), V(x1, 3.8, z), 0.45));
    }
    // cracks, slime streaks and moss on all walls
    for (let i = 0; i < 26; i++) {
      const side = i % 4;
      const t = rnd(-H + 3, H - 3);
      if (side === 3 && Math.abs(t) < 5) continue;
      const [pos, n] = side === 0 ? [V(H, 0, t), E] : side === 1 ? [V(-H, 0, t), W] : side === 2 ? [V(t, 0, H), S] : [V(t, 0, -H), N];
      if (i % 2) this.add(k.decal(k.mats.crack, pos.clone().setY(rnd(1, 4.5)), n, rnd(1, 2.4)));
      else this.add(k.decal(k.mats.streak, pos.clone().setY(2.6), n, rnd(1.4, 2.6)));
    }
    // catwalks with ladders
    for (const [x, n] of [[H, E], [-H, W]]) {
      this.add(k.catwalk(V(x, 0, 18), 24, n));
      this.add(k.ladder(V(x + n.x * 0.25, 0, 7), 4.4, n));
    }
    // side tunnels: dark arched passages behind rusty bars
    for (const [x, n] of [[H, E], [-H, W]]) this.sideTunnel(V(x, 0, -26), n, this.style.lamps[1]);
    // pipe mouths over the canal and on the end walls; they leak into waterfalls
    for (const [x, n] of [[H, E], [-H, W]]) this.waterfall(V(x, 2.6, RIVER_Z), n, 0.9, 2.6);
    for (const [x, z, n] of [[-16, -H, N], [16, -H, N], [-20, H, S], [20, H, S]]) this.waterfall(V(x, 3.2, z), n, 0.7, 3.2, true);
    // electrical boxes that spark
    for (const [x, z, n] of [[-20, -H, N], [22, H, S]]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 0.5), k.mats.metal);
      box.position.set(x, 2.5, z).addScaledVector(n, 0.25);
      this.add(box);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.2, 0.52), k.mats.yellow);
      stripe.position.copy(box.position).setY(1.85);
      this.add(stripe);
      this.sparkBoxes.push({ pos: box.position.clone().addScaledVector(n, 0.3), timer: rnd(2, 6) });
    }
  }

  sideTunnel(pos, n, glow) {
    const k = this.kit;
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
    const local = (x, y, z) => V(x, y, z).applyQuaternion(q).add(pos);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), k.mats.black);
    hole.position.copy(local(0, 1.6, 0.04));
    hole.quaternion.copy(q);
    this.add(hole);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(1.6, 12, 0, Math.PI), k.mats.black);
    arch.position.copy(local(0, 3.2, 0.04));
    arch.quaternion.copy(q);
    this.add(arch);
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI; pts.push(V(Math.cos(t) * 1.75, 3.2 + Math.sin(t) * 1.75, 0.12)); }
    const frame = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.22, 4), k.mats.concrete);
    frame.quaternion.copy(q);
    frame.position.copy(pos);
    this.add(frame);
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.44, 3.2, 0.44), k.mats.concrete);
      jamb.position.copy(local(s * 1.75, 1.6, 0.12));
      jamb.quaternion.copy(q);
      this.add(jamb);
    }
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(this.kit.g('bar', () => new THREE.CylinderGeometry(0.05, 0.05, 4.6, 4)), k.mats.rust);
      bar.position.copy(local(i * 0.48, 2.3, 0.3));
      this.add(bar);
    }
    // faint glow deep inside the passage
    const g = new THREE.Mesh(new THREE.CircleGeometry(0.9, 10), basicMat(glow, { transparent: true, opacity: 0.35 }));
    g.position.copy(local(0, 1.4, 0.06));
    g.quaternion.copy(q);
    this.add(g);
  }

  // a leaking pipe mouth with a stream of dirty water falling to the floor or the canal
  waterfall(pos, n, r, height, puddle = false) {
    const k = this.kit;
    this.add(k.outlet(pos, n, r));
    const tex = pixelTexture(32, waterTexture(this.biome.river.kind === 'void' ? '#6a8aa0' : this.biome.river.color, this.biome.river.foam || '#ffffff'), 1);
    tex.repeat.set(1, 3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.3, height), basicMat('#ffffff', { map: tex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
    const mouth = pos.clone().addScaledVector(n, 1.7);
    m.position.copy(mouth).setY(height / 2);
    m.rotation.y = Math.atan2(n.x, n.z) + Math.PI / 2;
    this.add(m, true);
    if (puddle) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(1.6, 12), this.puddleMat());
      p.rotation.x = -Math.PI / 2;
      p.position.set(mouth.x, 0.03, mouth.z);
      this.add(p);
    }
    this.waterfalls.push({ tex, base: mouth.clone().setY(0.1) });
  }

  puddleMat() {
    return this._puddle || (this._puddle = new THREE.MeshPhongMaterial({ color: this.style.concrete, shininess: 120, specular: 0x888888, transparent: true, opacity: 0.7 }));
  }

  buildCanalDressing() {
    const H = this.H, k = this.kit;
    // concrete curbs along the canal
    for (const z of [-3.75, -0.45]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(H * 2, 0.22, 0.3), k.mats.concrete);
      curb.position.set(0, 0.11, z);
      this.add(curb);
    }
    // floating garbage drifting with the current
    if (this.biome.river.kind === 'void') return;
    for (let i = 0; i < 12; i++) {
      const t = k.trash(i);
      t.position.set(rnd(-H, H), 0.12, RIVER_Z + rnd(-1, 1));
      t.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      this.add(t, true);
      this.floaters.push({ mesh: t, speed: rnd(1.2, 2.2), phase: rnd(0, 6) });
    }
  }

  buildLights() {
    const H = this.H, k = this.kit;
    const lamps = this.style.lamps;
    // many cheap lamp meshes, only a few of them are real lights
    const real = new Set([2, 7, 12, 17, 21, 25]);
    let i = 0;
    const place = (pos, n) => {
      const color = lamps[i % lamps.length];
      const lamp = k.cageLamp(pos, n, color);
      const isReal = real.has(i);
      if (isReal) {
        lamp.userData.bulb.material = basicMat(color);
        const l = new THREE.PointLight(color, 26, 20, 1.4);
        l.position.copy(pos).addScaledVector(n, 0.6);
        this.add(l, true);
        this.lights.push({ light: l, bulb: lamp.userData.bulb.material, color: new THREE.Color(color), base: 26, broken: i % 3 === 0, phase: rnd(0, 10) });
        this.add(lamp, true);
      } else this.add(lamp);
      i++;
    };
    for (let t = -H + 4; t <= H - 4; t += 9) {
      place(V(H - 0.3, 3.0, t), V(-1, 0, 0));
      place(V(-H + 0.3, 3.0, t), V(1, 0, 0));
      if (Math.abs(t) > 5) place(V(t, 3.0, -H + 0.3), V(0, 0, 1));
      if (Math.abs(t) > 5) place(V(t, 3.0, H - 0.3), V(0, 0, -1));
    }
    // a hanging lamp over the middle of the canal
    const hang = new THREE.PointLight(lamps[0], 30, 24, 1.3);
    hang.position.set(0, 5.5, RIVER_Z);
    this.add(hang, true);
    this.lights.push({ light: hang, bulb: null, color: new THREE.Color(lamps[0]), base: 30, broken: false, phase: 0 });
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, this.ceilingAt(0, 0) - 5.8, 3), k.mats.cage);
    chain.position.set(0, (this.ceilingAt(0, 0) + 5.8) / 2, RIVER_Z);
    this.add(chain);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.5, 8, 1, true), mat('#3a3a3a', { side: THREE.DoubleSide }));
    shade.position.set(0, 5.9, RIVER_Z);
    this.add(shade);
    // light shafts falling through ceiling grates (manholes to the street)
    const shaftMat = basicMat('#fff6d0', { transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    for (const [x, z] of [[-10, 8], [12, -14], [18, 22]]) {
      const top = this.ceilingAt(x, z);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.4, top, 10, 1, true), shaftMat);
      cone.position.set(x, top / 2, z);
      this.add(cone);
      const grate = new THREE.Mesh(new THREE.CircleGeometry(0.95, 10), basicMat('#fff6d0'));
      grate.rotation.x = Math.PI / 2;
      grate.position.set(x, top - 0.05, z);
      this.add(grate);
      const spot = new THREE.Mesh(new THREE.CircleGeometry(2.4, 12), basicMat('#fff6d0', { transparent: true, opacity: 0.12, depthWrite: false }));
      spot.rotation.x = -Math.PI / 2;
      spot.position.set(x, 0.04, z);
      this.add(spot);
      this.shafts.push({ x, z, top });
    }
  }

  buildFloorDetails() {
    const H = this.H, k = this.kit;
    for (const [x, z] of [[-8, 12], [10, -10], [20, 4], [-16, -26], [26, 20], [-28, 4]]) this.add(k.manhole(x, z));
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      this.add(k.drainGrate(side * (H - 0.8), rnd(-H + 3, H - 3)));
    }
    for (let i = 0; i < 9; i++) {
      const p = this.a.randomFreePos(0);
      const pud = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.8, 1.8), 10), this.puddleMat());
      pud.rotation.x = -Math.PI / 2;
      pud.position.set(p.x, 0.02, p.z);
      this.add(pud);
    }
    for (const [x, z] of [[-30, -30], [30, 30], [-30, 12], [30, -6], [-14, 30], [14, -30]]) this.add(k.rubble(x, z, 6));
    for (let i = 0; i < 14; i++) {
      const p = this.floorSpot();
      const t = k.trash(i);
      t.position.set(p.x, 0.12, p.z);
      t.rotation.set(Math.PI / 2, rnd(0, 6), 0);
      this.add(t);
    }
  }

  // pipe bursts and the floodgate switch
  buildInteractive() {
    const H = this.H, k = this.kit;
    for (const [x, z, n] of [[-H, 18, V(1, 0, 0)], [H, -18, V(-1, 0, 0)]]) {
      this.add(k.outlet(V(x, 0.9, z), n, 0.55));
      const beacon = new THREE.Mesh(this.kit.g('beacon', () => new THREE.SphereGeometry(0.18, 6, 4)), basicMat('#ff2a1a'));
      beacon.position.set(x + n.x * 0.3, 2.0, z);
      this.add(beacon, true);
      this.beacons.push(beacon);
      this.bursts.push({ origin: V(x + n.x * 1.6, 0.9, z), n, timer: rnd(6, 12), state: 'idle', t: 0, beacon });
    }
    // floodgate switch: hit it to close the sluice for a while
    const sw = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.9), k.mats.metal);
    sw.add(box);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.92), k.mats.yellow);
    stripe.position.y = 0.5;
    sw.add(stripe);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), k.mats.valve);
    lever.position.set(0.3, 0.3, 0);
    lever.rotation.z = -0.6;
    sw.add(lever);
    const lamp = new THREE.Mesh(this.kit.g('beacon', () => new THREE.SphereGeometry(0.18, 6, 4)), basicMat('#ff2a1a'));
    lamp.position.set(0, 0.85, 0);
    sw.add(lamp);
    sw.position.set(-H + 0.4, 1.2, -6);
    this.add(sw, true);
    this.switch = { group: sw, lever, lamp, x: -H + 0.6, z: -6 };
    const sign = this.textSign('SCHLEUSE', '#ffd23f', '#2a2a2a');
    sign.position.set(-H + 0.05, 2.6, -6);
    sign.rotation.y = Math.PI / 2;
    this.add(sign);
  }

  textSign(text, fg, bg, w = 2.4, h = 0.6) {
    const tex = pixelTexture(128, (ctx, s) => {
      ctx.fillStyle = bg; ctx.fillRect(0, s * 0.3, s, s * 0.4);
      ctx.fillStyle = fg; ctx.font = `bold ${Math.floor(s * 0.16)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, s / 2, s / 2, s * 0.95);
    });
    tex.repeat.set(1, 0.4);
    tex.offset.set(0, 0.3);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), basicMat('#ffffff', { map: tex, transparent: true }));
  }

  // the south passage leads (visually) into the next sewer biome
  buildTransitionGate() {
    const H = this.H;
    const next = BIOMES[BIOME_ORDER[BIOME_ORDER.indexOf(this.a.biomeId) + 1]];
    const glow = next ? next.accent : '#ff2a2a';
    this.sideTunnel(V(0, 0, H), V(0, 0, -1), glow);
    const sign = this.textSign(next ? `→ ${next.name}` : '⚠ KEIN AUSGANG ⚠', next ? next.accent : '#ff2a2a', '#120c06', 5, 0.8);
    sign.position.set(0, 4.6, H - 0.06);
    sign.rotation.y = Math.PI;
    this.add(sign);
    const l = new THREE.PointLight(glow, 18, 10, 1.6);
    l.position.set(0, 1.6, H - 1);
    this.add(l, true);
  }

  // ---------- per-biome props ----------
  prop_rubble() {
    for (let i = 0; i < 8; i++) { const p = this.a.randomFreePos(0); this.add(this.kit.rubble(p.x, p.z, 4)); }
  }

  prop_trash() {
    for (let i = 0; i < 12; i++) {
      const p = this.floorSpot();
      const t = this.kit.trash(i + 1);
      t.position.set(p.x, 0.12, p.z);
      t.rotation.set(Math.PI / 2, rnd(0, 6), 0);
      this.add(t);
    }
  }

  prop_brokenBridge() {
    for (const x of [-24, 24]) {
      for (const s of [-1, 1]) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 1.8), this.kit.mats.concrete);
        slab.position.set(x, 0.3, RIVER_Z + s * 1.2);
        slab.rotation.x = s * 0.35;
        this.add(slab);
      }
      this.add(this.kit.rubble(x, RIVER_Z, 3));
    }
  }

  prop_mushrooms() {
    const spots = [[-30, -18], [30, 2], [-12, -30], [24, 30], [-26, 26], [8, -30], [30, -24], [-30, -4], [-12, 10], [12, 14]];
    for (const [x, z] of spots) for (let i = 0; i < 5; i++) this.add(this.kit.mushroom(x + rnd(-1.2, 1.2), z + rnd(-1.2, 1.2), rnd(0.6, 1.8)));
    this.pulseMats.push({ m: this.kit.mats.mushroom, base: new THREE.Color(this.style.glow).multiplyScalar(0.6), speed: 1.5 });
  }

  prop_slime() {
    const k = this.kit;
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      this.add(k.decal(k.mats.streak, V(side * this.H, rnd(1.5, 4.5), rnd(-this.H + 2, this.H - 2)), V(-side, 0, 0), rnd(1.5, 3)));
    }
    this.slimeDrips = true;
  }

  prop_toxicBarrels() {
    const m = mat('#9aff2a', { emissive: new THREE.Color('#2a6a00') });
    for (const [x, z] of [[-30.4, -12], [30.4, 18], [-18, -30.4], [16, 30.4], [-30.4, 30.4 - 6]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 8), m);
      b.position.set(x, 0.6, z);
      this.add(b);
      this.a.colliders.push({ minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 });
    }
  }

  prop_machines() {
    const k = this.kit;
    for (const [x, z, n] of [[-12, -this.H + 1.6, 1], [12, -this.H + 1.6, 1], [-12, this.H - 1.6, -1], [12, this.H - 1.6, -1]]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 2.4), k.mats.metal);
      body.position.set(x, 1.7, z);
      this.add(body);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.1), basicMat('#1a2a1a'));
      panel.position.set(x, 2.2, z + n * 1.22);
      this.add(panel);
      this.add(k.pipe(V(x - 1, 3.4, z), V(x - 1, SPRING, z), 0.3));
      this.add(k.pipe(V(x + 1, 3.4, z), V(x + 1, SPRING, z), 0.3));
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 8), mat('#c8c8d0'));
      piston.position.set(x, 3.6, z);
      this.add(piston, true);
      this.pistons.push({ mesh: piston, phase: rnd(0, 6) });
      const beacon = new THREE.Mesh(this.kit.g('beacon', () => new THREE.SphereGeometry(0.18, 6, 4)), basicMat('#ff8a1a'));
      beacon.position.set(x + 1.3, 3.6, z + n * 1);
      this.add(beacon, true);
      this.beacons.push(beacon);
      this.a.colliders.push({ minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.2, maxZ: z + 1.2 });
    }
  }

  prop_gears() {
    for (const [x, z, n] of [[-22, -this.H + 0.4, 1], [22, -this.H + 0.4, 1], [-24, this.H - 0.4, -1], [24, this.H - 0.4, -1]]) {
      const g = this.kit.gear(1.4, 12);
      g.rotation.x = Math.PI / 2;
      g.position.set(x, 4.2, z);
      this.add(g, true);
      this.spinners.push({ obj: g, axis: 'y', speed: n * 0.6 });
      const g2 = this.kit.gear(0.8, 8);
      g2.rotation.x = Math.PI / 2;
      g2.position.set(x + 2.1, 3.1, z);
      this.add(g2, true);
      this.spinners.push({ obj: g2, axis: 'y', speed: -n * 1.05 });
    }
  }

  prop_ruins() {
    const k = this.kit;
    const stone = mat(this.style.brick);
    for (const [x, z, h] of [[-18, 20, 3.4], [20, -20, 2.2], [-26, -10, 4], [26, 10, 1.6], [-8, -26, 2.8], [8, 28, 3.6]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, h, 8), stone);
      col.position.set(x, h / 2, z);
      this.add(col);
      const top = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), stone);
      top.position.set(x + 0.2, h + 0.1, z);
      this.add(top);
      this.add(k.rubble(x + 1.2, z + 0.8, 3));
      this.a.colliders.push({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.75, maxZ: z + 0.75 });
    }
    // a fallen column
    const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 4, 8), stone);
    fallen.rotation.z = Math.PI / 2;
    fallen.position.set(-4, 0.6, 20);
    this.add(fallen);
    this.a.colliders.push({ minX: -6, maxX: -2, minZ: 19.4, maxZ: 20.6 });
  }

  prop_vines() {
    for (let i = 0; i < 36; i++) {
      const x = rnd(-this.H + 1, this.H - 1), z = rnd(-this.H + 1, this.H - 1);
      this.add(this.kit.vine(V(x, this.ceilingAt(x, z), z), rnd(1.5, 4)));
    }
    for (let i = 0; i < 24; i++) {
      const side = i % 2 ? 1 : -1;
      this.add(this.kit.vine(V(side * (this.H - 0.15), 5, rnd(-this.H + 1, this.H - 1)), rnd(2, 4.5)));
    }
  }

  prop_runes() {
    const k = this.kit;
    for (let i = 0; i < 10; i++) {
      const side = i % 4;
      const t = rnd(-this.H + 4, this.H - 4);
      if (side === 3 && Math.abs(t) < 5) continue;
      const [pos, n] = side === 0 ? [V(this.H, 0, t), V(-1, 0, 0)] : side === 1 ? [V(-this.H, 0, t), V(1, 0, 0)] : side === 2 ? [V(t, 0, this.H), V(0, 0, -1)] : [V(t, 0, -this.H), V(0, 0, 1)];
      this.add(k.decal(k.mats.rune, pos.setY(rnd(2.5, 5.5)), n, rnd(1.2, 2)));
    }
    this.runePulse = true;
  }

  prop_giantPipes() {
    for (const x of [-28.5, 28.5]) {
      const top = this.ceilingAt(x, -12);
      this.add(this.kit.pipe(V(x, 0, -12), V(x, top + 1, -12), 2));
      this.a.colliders.push({ minX: x - 2, maxX: x + 2, minZ: -14, maxZ: -10 });
    }
    // two giant pipes crossing under the vault
    const y = this.ceilingAt(0, 0) - 3;
    this.add(this.kit.pipe(V(-this.H, y, 10), V(this.H, y, 10), 1.6));
    this.add(this.kit.pipe(V(-this.H, y - 1.5, -18), V(this.H, y - 1.5, -18), 1.2));
  }

  prop_waterfalls() {
    for (const [x, z, n] of [[-8, -this.H, V(0, 0, 1)], [8, -this.H, V(0, 0, 1)], [-10, this.H, V(0, 0, -1)], [10, this.H, V(0, 0, -1)]]) this.waterfall(V(x, 6, z), n, 1.2, 6, true);
  }

  // ---------- interaction ----------
  // melee hits can pull the floodgate lever
  hit(point) {
    const sw = this.switch;
    if (!sw || this.switchCd > 0) return;
    if (Math.hypot(point.x - sw.x, point.z - sw.z) > 2.6) return;
    const a = this.a;
    this.switchCd = 35;
    this.floodgate = 20;
    sw.lever.rotation.z = 0.6;
    a.audio.play('trap');
    a.audio.play('rumble');
    a.hud.banner('SCHLEUSE GESCHLOSSEN!', 'Der Kanal ist 20 Sekunden lang gesichert und die Strömung steht still.');
    a.shake(0.4);
  }

  // ---------- update ----------
  update(dt) {
    const a = this.a;
    const p = a.player;
    this.time += dt;
    const t = this.time;
    // flickering lamps; broken ones stutter
    for (const l of this.lights) {
      let f = 0.85 + Math.sin(t * 7 + l.phase) * 0.05 + Math.random() * 0.1;
      if (l.broken && Math.sin(t * 1.3 + l.phase) > 0.6) f = Math.random() < 0.5 ? 0.1 : 1;
      l.light.intensity = l.base * f * (this.floodgate > 0 ? 1.3 : 1);
      if (l.bulb) l.bulb.color.copy(l.color).multiplyScalar(0.3 + f * 0.7);
    }
    for (const b of this.beacons) b.material.color.setRGB(Math.sin(t * 8) > 0 ? 1 : 0.2, b.material.color.g, b.material.color.b);
    for (const w of this.waterfalls) {
      w.tex.offset.y -= dt * 2.2;
      if (Math.random() < dt * 10) a.particles.emit(w.base, { count: 2, color: [this.biome.river.foam || '#ffffff', '#ffffff'], speed: 1.6, up: 1.5, life: 0.5, size: 0.14 });
    }
    const flowing = this.floodgate <= 0;
    for (const f of this.floaters) {
      if (flowing) f.mesh.position.x += f.speed * dt;
      if (f.mesh.position.x > this.H) f.mesh.position.x = -this.H;
      f.mesh.position.y = (flowing ? 0.1 : -0.2) + Math.sin(t * 2 + f.phase) * 0.06;
      f.mesh.rotation.y += dt * 0.4;
    }
    // dust drifting in the light shafts
    for (const s of this.shafts) if (Math.random() < dt * 4) a.particles.emit(V(s.x + rnd(-1.5, 1.5), rnd(1, s.top - 1), s.z + rnd(-1.5, 1.5)), { count: 1, color: '#fff6d0', speed: 0.1, gravity: 0.05, life: 2.5, size: 0.06 });
    for (const sp of this.spinners) sp.obj.rotation[sp.axis === 'y' ? 'y' : 'z'] += dt * sp.speed;
    for (const ps of this.pistons) ps.mesh.position.y = 3.6 + Math.max(0, Math.sin(t * 3 + ps.phase)) * 0.9;
    for (const pm of this.pulseMats) pm.m.emissive.copy(pm.base).multiplyScalar(0.6 + Math.sin(t * pm.speed) * 0.4);
    if (this.runePulse) this.kit.mats.rune.opacity = 0.45 + Math.sin(t * 2) * 0.35;
    // bubbles in slime / poison pools
    for (const pool of a.slimePools) if (Math.random() < dt * 2) a.particles.emit(V(pool.x + rnd(-pool.r, pool.r) * 0.6, 0.1, pool.z + rnd(-pool.r, pool.r) * 0.6), { count: 1, color: a.biome.pool.color, speed: 0.3, gravity: -1.5, life: 0.6, size: 0.18 });
    if (this.slimeDrips && Math.random() < dt * 3) a.particles.emit(V(rnd(-this.H, this.H), this.ceilingAt(0, 0) - 1, rnd(-this.H, this.H)), { count: 1, color: '#7aff2a', speed: 0, gravity: 12, life: 1.2, size: 0.12 });
    this.updateSparks(dt);
    this.updateBursts(dt);
    this.updateCollapse(dt);
    this.updateSwitch(dt);
    this.updateSounds(dt);
    if (p.dead) return;
  }

  updateSparks(dt) {
    const a = this.a;
    for (const s of this.sparkBoxes) {
      s.timer -= dt;
      if (s.timer > 0) continue;
      s.timer = rnd(2.5, 7);
      a.particles.emit(s.pos, { count: 26, color: ['#fff6a0', '#ffffff', '#ffb000'], speed: 6, up: 0.5, life: 0.45, size: 0.08, gravity: 14 });
      if (a.player.pos.distanceTo(s.pos) < 14) a.audio.play('spark');
      if (a.player.pos.distanceTo(s.pos.clone().setY(0)) < 2 && a.player.y < 2) a.player.takeDamage(4);
    }
  }

  // wall pipes that suddenly blast sewage across the floor
  updateBursts(dt) {
    const a = this.a;
    const p = a.player;
    for (const b of this.bursts) {
      b.timer -= dt;
      if (b.state === 'idle' && b.timer <= 1.4) {
        b.state = 'warn';
        if (p.pos.distanceTo(b.origin) < 20) a.audio.play('gurgle');
      }
      if (b.state === 'warn') {
        b.beacon.scale.setScalar(1 + Math.sin(this.time * 30) * 0.4);
        if (Math.random() < 0.4) a.particles.emit(b.origin, { count: 1, color: this.biome.river.foam || '#c8c8a0', speed: 1, life: 0.4, size: 0.12, gravity: 8 });
        if (b.timer <= 0) { b.state = 'blast'; b.t = 1.6; a.audio.play('geyser'); a.shake(0.25); }
      }
      if (b.state === 'blast') {
        b.t -= dt;
        const jetColor = this.biome.river.kind === 'void' ? '#8ab0c0' : this.biome.river.color;
        a.particles.emit(b.origin, { count: 5, color: [jetColor, this.biome.river.foam || '#ffffff'], speed: 0.6, vx: b.n.x * 16, vz: b.n.z * 16, vy: 1.5, life: 0.6, size: 0.3, gravity: 6, drag: 0.4 });
        const inJet = (q, y) => {
          const along = (q.x - b.origin.x) * b.n.x + (q.z - b.origin.z) * b.n.z;
          const side = Math.abs((q.x - b.origin.x) * b.n.z - (q.z - b.origin.z) * b.n.x);
          return along > 0 && along < 10 && side < 1.1 && y < 1.8;
        };
        if (!p.dead && inJet(p.pos, p.y)) {
          p.external.addScaledVector(b.n, 30 * dt);
          a.hazards.hurtTick(p, 10 * dt);
        }
        for (const e of a.enemies) if (!e.dead && !e.isBoss && inJet(e.pos, e.y)) { e.knock.addScaledVector(b.n, 20 * dt); a.combat.tickDamage(e, 15 * dt, jetColor); }
        if (b.t <= 0) { b.state = 'idle'; b.timer = rnd(9, 15); b.beacon.scale.setScalar(1); }
      }
    }
  }

  // bricks fall from the vault now and then
  updateCollapse(dt) {
    const a = this.a;
    this.collapseTimer -= dt;
    if (this.collapseTimer > 0 || a.player.dead) return;
    this.collapseTimer = rnd(20, 32);
    const target = Math.random() < 0.5 ? a.player.pos.clone().add(V(rnd(-4, 4), 0, rnd(-4, 4))) : a.randomFreePos(0);
    target.y = 0;
    a.addWarning(target, 2.8, 1.6);
    a.audio.play('rumble');
    a.shake(0.3);
    a.particles.emit(V(target.x, this.ceilingAt(target.x, target.z) - 0.5, target.z), { count: 20, color: ['#8a7a6a', '#5a4a3a'], speed: 0.6, gravity: 6, life: 1.4, size: 0.12 });
    a.later(1.6, () => {
      for (let i = 0; i < 6; i++) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), mat(this.style.brick)); // own geometry/material: addTemp disposes them
        chunk.position.set(target.x + rnd(-1.8, 1.8), 0.2, target.z + rnd(-1.8, 1.8));
        chunk.scale.setScalar(rnd(0.8, 1.8));
        chunk.rotation.set(rnd(0, 3), rnd(0, 3), 0);
        a.addTemp(chunk, 14);
      }
      a.particles.emit(target.clone().setY(0.6), { count: 60, color: ['#8a7a6a', '#5a4a3a', '#3a3a3a'], speed: 6, up: 1, life: 1, size: 0.3 });
      a.combat.shockwave(target, 2.8, 16 + a.run.wave, 'enemy', { color: ['#8a7a6a'] });
      a.combat.shockwave(target, 2.8, 40, 'player', { knock: 6, color: ['#8a7a6a'] });
      a.audio.play('explosion');
      a.shake(0.6);
    });
  }

  updateSwitch(dt) {
    this.switchCd = Math.max(0, this.switchCd - dt);
    const was = this.floodgate > 0;
    this.floodgate = Math.max(0, this.floodgate - dt);
    const sw = this.switch;
    sw.lamp.material.color.set(this.floodgate > 0 ? '#3aff3a' : this.switchCd > 0 ? '#ffb000' : '#ff2a1a');
    if (was && this.floodgate <= 0) {
      sw.lever.rotation.z = -0.6;
      this.a.hud.banner('SCHLEUSE OFFEN', 'Der Kanal fließt wieder. Vorsicht!');
      this.a.audio.play('flush');
    }
  }

  updateSounds(dt) {
    const a = this.a;
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) { this.dripTimer = rnd(0.8, 2.6); a.audio.play('drip'); }
    this.rumbleTimer -= dt;
    if (this.rumbleTimer <= 0) { this.rumbleTimer = rnd(14, 24); a.audio.play('rumble'); }
  }
}
