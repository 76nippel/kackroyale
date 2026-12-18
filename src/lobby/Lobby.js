// The 3D lobby: bathroom-lab hybrid with the player's human, a toilet, a fridge and the evolution lab.
import * as THREE from 'three';
import { mat, basicMat, pixelTexture, tileTexture, grimeTexture, disposeObject, lerp, easeInOut, easeOutBack } from '../render/ps1.js';
import { Particles } from '../render/Particles.js';
import { Tweens } from '../render/Tween.js';
import { buildHuman } from './HumanModel.js';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { computeStats, modelOpts } from '../creatures/Creature.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { getSpecies, rarityTier, RARITY_TIERS } from '../creatures/CreatureDatabase.js';
import { ProductionAnimation } from './ProductionAnimation.js';
import { FusionAnimation } from '../fusion/FusionAnimation.js';
import { CreatureBase } from './CreatureBase.js';

export const LAB_POS = new THREE.Vector3(8, 0, -1);
export const PREVIEW_POS = new THREE.Vector3(10.6, 0, -1);
export const FUSION_CENTER = new THREE.Vector3(9.3, 0, -1);
const ACTIVE_POS = new THREE.Vector3(1.9, 0, 0.9);

const PRESETS = {
  human: { target: new THREE.Vector3(0, 1.25, 0), dist: 5.2, yaw: 0.25, pitch: 0.12 },
  feed: { target: new THREE.Vector3(-0.6, 1.4, 0), dist: 4.2, yaw: 0.05, pitch: 0.08 },
  overview: { target: new THREE.Vector3(1.5, 1.2, -1), dist: 12, yaw: 0.2, pitch: 0.32 },
  lab: { target: new THREE.Vector3(11.9, 1.2, -1), dist: 6.6, yaw: 0.0, pitch: 0.16 },
  collection: { target: new THREE.Vector3(1.4, 0.9, 0.5), dist: 5.5, yaw: 0.35, pitch: 0.18 },
  dex: { target: new THREE.Vector3(9.55, 1.1, -1), dist: 5.4, yaw: 0.0, pitch: 0.14 }, // Kackdex: lab pedestal left of the panel
  menu: { target: new THREE.Vector3(1, 1.3, -1), dist: 9, yaw: 0.6, pitch: 0.2 },
  shop: { target: new THREE.Vector3(3.6, 1.6, -6.2), dist: 5.2, yaw: -0.1, pitch: 0.1 },
  fusion: { target: new THREE.Vector3(11.6, 1.5, -1), dist: 7.4, yaw: 0.0, pitch: 0.2 },
  base: { target: new THREE.Vector3(-39, 0.5, 1), dist: 23, yaw: 0.3, pitch: 0.62 }, // shifted so the side panel doesn't cover the base
};

export function buildToilet() {
  const g = new THREE.Group();
  const white = mat('#f2f0e6');
  const bowlPts = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    bowlPts.push(new THREE.Vector2(0.22 + Math.sin(t * Math.PI * 0.5) * 0.2, t * 0.5));
  }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 10), white);
  g.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.06, 4, 12), mat('#e8dcc0'));
  seat.rotation.x = Math.PI / 2;
  seat.position.y = 0.52;
  seat.scale.set(1, 1.2, 1);
  g.add(seat);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.3, 10), basicMat('#5a7a3a'));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.42;
  g.add(water);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.25), white);
  tank.position.set(0, 0.85, -0.42);
  g.add(tank);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.3), white);
  lid.position.set(0, 1.14, -0.42);
  g.add(lid);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), mat('#c8c8c8'));
  handle.position.set(0.25, 1.0, -0.28);
  g.add(handle);
  g.userData.water = water;
  return g;
}

export class Lobby {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1a140c');
    this.scene.fog = new THREE.Fog('#1a140c', 14, 32);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
    this.tweens = new Tweens();
    this.particles = new Particles(this.scene, 2500);
    this.time = 0;
    this.cam = { ...PRESETS.human, target: PRESETS.human.target.clone() };
    this.camGoal = { ...PRESETS.human, target: PRESETS.human.target.clone() };
    this.autoOrbit = false;
    this.busy = false; // during sequences
    this.buildRoom();
    this.base = new CreatureBase(this);
    this.setHuman(game.save.human);
    this.setupInput(game.renderer.domElement);
  }

  buildRoom() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#c8b890', '#2a3a10', 0.9));
    const spot = new THREE.SpotLight('#ffe8b0', 60, 20, 0.6, 0.5, 1.5);
    spot.position.set(0, 7, 2);
    spot.target.position.set(0, 0, 0);
    s.add(spot, spot.target);
    this.labLight = new THREE.PointLight('#5aff3a', 14, 10, 1.6);
    this.labLight.position.set(9, 3, 0);
    s.add(this.labLight);
    const warm = new THREE.PointLight('#ff8a3a', 12, 12, 1.5);
    warm.position.set(-5, 3, 2);
    s.add(warm);

    // floor & walls
    const floorTex = pixelTexture(64, tileTexture('#d8d0b0', '#b8a888', 64, 4, 24), 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), mat('#ffffff', { map: floorTex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(2, 0, -2);
    s.add(floor);
    const wallTex = pixelTexture(64, tileTexture('#8aa890', '#7a9880', 64, 8, 16), 6);
    const wallMat = mat('#ffffff', { map: wallTex });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), wallMat);
    back.position.set(2, 4, -8);
    s.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), wallMat);
    left.rotation.y = Math.PI / 2;
    left.position.set(-9, 4, -2);
    s.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), wallMat);
    right.rotation.y = -Math.PI / 2;
    right.position.set(14, 4, -2);
    s.add(right);
    // grime stains on the floor
    const stainTex = pixelTexture(32, grimeTexture('rgba(0,0,0,0)', ['#4a3a10', '#3a5a10'], 32));
    for (let i = 0; i < 8; i++) {
      const st = new THREE.Mesh(new THREE.CircleGeometry(0.4 + Math.random() * 0.8, 7), mat('#5a4a1a', { transparent: true, opacity: 0.45, depthWrite: false, map: stainTex }));
      st.rotation.x = -Math.PI / 2;
      st.position.set(-7 + Math.random() * 18, 0.01 + i * 0.001, -6 + Math.random() * 9);
      s.add(st);
    }

    // podium where the human stands
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.25, 10), mat('#6a4a2a'));
    podium.position.y = 0.125;
    s.add(podium);
    this.floorY = 0.25;

    // toilet that rises from the floor during production
    this.toilet = buildToilet();
    this.toilet.position.set(0, -1.5, -0.15);
    this.toilet.visible = false;
    s.add(this.toilet);
    // decorative throne in the corner
    const deco = buildToilet();
    deco.position.set(-6.5, 0, -6.6);
    s.add(deco);

    // fridge
    const fridge = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3, 1.2), mat('#d8d8c8'));
    fBody.position.y = 1.5;
    fridge.add(fBody);
    const line = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 1.22), mat('#5a5a5a'));
    line.position.y = 2.0;
    fridge.add(line);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), mat('#8a8a8a'));
    handle.position.set(0.6, 2.4, 0.64);
    fridge.add(handle);
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), mat('#e84a2a'));
    sticker.position.set(-0.3, 1.2, 0.61);
    fridge.add(sticker);
    fridge.position.set(-6.5, 0, -2.5);
    fridge.rotation.y = 0.6;
    s.add(fridge);
    this.clickables = [[fridge, 'kuehlschrank']];
    this.fridgePos = new THREE.Vector3(-6, 2.2, -1.8);

    // lab: pedestals, tubes, monitor
    const labFloor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 12), mat('#ffffff', { map: pixelTexture(32, tileTexture('#5a6a5a', '#4a5a4a', 32, 4, 14), 3) }));
    labFloor.rotation.x = -Math.PI / 2;
    labFloor.position.set(9.3, 0.012, -1);
    s.add(labFloor);
    for (const p of [LAB_POS, PREVIEW_POS]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.4, 8), mat('#5a5a6a'));
      ped.position.set(p.x, 0.2, p.z);
      s.add(ped);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 4, 16), basicMat(p === LAB_POS ? '#7cff4f' : '#c46bff'));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 0.42, p.z);
      s.add(ring);
    }
    this.tubes = [];
    for (let i = 0; i < 4; i++) {
      const tube = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.6, 8, 1, true), mat('#aaffcc', { transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
      glass.position.y = 1.5;
      tube.add(glass);
      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.8, 8), mat('#3aff5a', { emissive: new THREE.Color('#1a8a1a'), transparent: true, opacity: 0.7 }));
      liquid.position.y = 1.1;
      tube.add(liquid);
      const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 8), mat('#3a3a3a'));
      capB.position.y = 0.1;
      tube.add(capB);
      const capT = capB.clone();
      capT.position.y = 2.85;
      tube.add(capT);
      tube.position.set(6.2 + i * 2.1, 0, -5.4 + (i % 2) * 0.4);
      s.add(tube);
      this.tubes.push(tube);
    }
    // a pickled creature in one tube for flavor
    const pickled = buildCreatureModel('schleimhydra', { silhouette: true });
    pickled.scale.setScalar(0.5);
    pickled.position.set(8.3, 0.7, -5.4);
    s.add(pickled);

    // posters
    const posterTex = pixelTexture(64, (ctx, sz) => {
      ctx.fillStyle = '#e8d8a0'; ctx.fillRect(0, 0, sz, sz);
      ctx.fillStyle = '#5a3a10'; ctx.font = 'bold 13px monospace'; ctx.fillText('KACK', 6, 18); ctx.fillText('ROYALE', 6, 34);
      ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(46, 48, 12, 0, 7); ctx.fill();
    });
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), mat('#ffffff', { map: posterTex }));
    poster.position.set(-2.5, 4, -7.95);
    s.add(poster);
    this.clickables.push([poster, 'poster']);
    this.buildShopCorner();
    this.buildReactor();
  }

  // KACKROYALE MARKET: two vending machines and a neon sign at the back wall
  buildShopCorner() {
    const s = this.scene;
    const machine = (x, body, glow, label) => {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3, 1), mat(body));
      box.position.y = 1.5;
      g.add(box);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.7), mat('#ffffff', { emissive: new THREE.Color(glow), transparent: true, opacity: 0.85 }));
      glass.position.set(-0.12, 1.9, 0.51);
      g.add(glass);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const it = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), mat(['#7a4a21', '#ff5a1f', '#7cff4f', '#ffd23f'][(r + c) % 4]));
        it.position.set(-0.44 + c * 0.32, 1.35 + r * 0.5, 0.48);
        g.add(it);
      }
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.1), mat('#1a1a1a'));
      slot.position.set(-0.12, 0.55, 0.51);
      g.add(slot);
      const tex = pixelTexture(64, (ctx, sz) => {
        ctx.fillStyle = '#111'; ctx.fillRect(0, 0, sz, sz / 2);
        ctx.fillStyle = glow; ctx.font = 'bold 12px monospace'; ctx.fillText(label, 4, 20);
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), basicMat('#ffffff', { map: tex }));
      sign.position.set(0, 3.25, 0.51);
      g.add(sign);
      g.position.set(x, 0, -7.2);
      s.add(g);
      return glass;
    };
    this.shopGlass = [machine(2.6, '#c83a2a', '#ffd23f', 'KACK-O-MAT'), machine(4.5, '#3a2a8a', '#6ad8ff', 'KRISTALLE')];
    const neonTex = pixelTexture(128, (ctx, sz) => {
      ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.clearRect(0, 0, sz, sz);
      ctx.fillStyle = '#ff3ab8'; ctx.font = 'bold 16px monospace'; ctx.fillText('KACKROYALE', 10, 40); ctx.fillText('MARKET', 30, 62);
    });
    this.neon = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), basicMat('#ffffff', { map: neonTex, transparent: true }));
    this.neon.position.set(3.55, 4.6, -7.9);
    s.add(this.neon);
    const shopLight = new THREE.PointLight('#ff3ab8', 8, 7, 1.6);
    shopLight.position.set(3.5, 3.5, -5.5);
    s.add(shopLight);
  }

  // the fusion reactor floats between the two lab pedestals
  buildReactor() {
    const g = new THREE.Group();
    const ringMat = mat('#c46bff', { emissive: new THREE.Color('#4a1a8a') });
    this.reactorRings = [];
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.75 - i * 0.2, 0.06, 4, 18), ringMat);
      r.rotation.x = Math.PI / 2;
      g.add(r);
      this.reactorRings.push(r);
    }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), basicMat('#ff9aff'));
    g.add(core);
    this.reactorCore = core;
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.2, 6), mat('#4a4a5a'));
      pylon.position.set(side * 1.3, -1.0, -1.3);
      g.add(pylon);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 4), basicMat('#c46bff'));
      tip.position.set(side * 1.3, 0.65, -1.3);
      g.add(tip);
    }
    g.position.set(FUSION_CENTER.x, 2.6, FUSION_CENTER.z);
    this.scene.add(g);
    this.reactor = g;
    this.reactorSpeed = 1;
  }

  setHuman(cfg) {
    if (this.human) {
      this.scene.remove(this.human);
      disposeObject(this.human);
    }
    this.human = buildHuman(cfg);
    this.human.position.set(0, this.floorY, 0);
    this.scene.add(this.human);
  }

  // shows the active creature next to the human
  setActiveCreature(creature) {
    if (this.activeModel) {
      this.scene.remove(this.activeModel);
      disposeObject(this.activeModel);
      this.activeModel = null;
    }
    if (!creature) return;
    const m = buildCreatureModel(creature.speciesId, modelOpts(creature));
    m.scale.setScalar(0.55 * computeStats(creature).size);
    m.position.copy(ACTIVE_POS);
    this.scene.add(m);
    this.activeModel = m;
  }

  setLabCreature(creature) {
    if (this.labModel) {
      this.scene.remove(this.labModel);
      disposeObject(this.labModel);
      this.labModel = null;
    }
    this.labCreature = creature;
    if (!creature) return;
    const m = buildCreatureModel(creature.speciesId, modelOpts(creature));
    m.scale.setScalar(0.75 * computeStats(creature).size);
    m.position.set(LAB_POS.x, 0.4, LAB_POS.z);
    this.scene.add(m);
    this.labModel = m;
  }

  // ghostly preview of a possible evolution / fusion result
  setPreview(speciesId, mutations = [], label = true) {
    if (this.previewModel) {
      this.scene.remove(this.previewModel);
      disposeObject(this.previewModel);
      this.previewModel = null;
    }
    if (!speciesId) return;
    const m = buildCreatureModel(speciesId, { mutations });
    m.traverse((o) => {
      if (o.material) {
        o.material.transparent = true;
        o.material.opacity = 0.6;
      }
    });
    const sp = getSpecies(speciesId);
    m.scale.setScalar(0.75 * RARITY_TIERS[rarityTier(sp)].scale);
    m.position.set(PREVIEW_POS.x, 0.4, PREVIEW_POS.z);
    m.userData.previewLabel = label;
    this.scene.add(m);
    this.previewModel = m;
  }

  // a real (solid) creature on the second pedestal: fusion slot B
  setPreviewCreature(creature) {
    this.setPreview(null);
    if (!creature) return;
    const m = buildCreatureModel(creature.speciesId, modelOpts(creature));
    m.scale.setScalar(0.75 * computeStats(creature).size);
    m.position.set(PREVIEW_POS.x, 0.4, PREVIEW_POS.z);
    this.scene.add(m);
    this.previewModel = m;
  }

  clearFusionModel() {
    if (this.fusionModel) {
      this.scene.remove(this.fusionModel);
      disposeObject(this.fusionModel);
      this.fusionModel = null;
    }
  }

  async playFusion(a, b, result, tier) {
    this.busy = true;
    try {
      await new FusionAnimation(this, a, b, result, tier).play();
    } finally {
      this.busy = false;
    }
  }

  setPreset(name, instant = false) {
    const p = PRESETS[name] || PRESETS.human;
    this.presetName = name;
    // the base lies far away: open up the fog there, keep the cosy room fog elsewhere
    this.scene.fog.near = name === 'base' ? 30 : 14;
    this.scene.fog.far = name === 'base' ? 70 : 32;
    if (name === 'base') instant = true;
    this.camGoal = { ...p, target: p.target.clone() };
    this.autoOrbit = name === 'menu';
    if (instant) this.cam = { ...p, target: p.target.clone() };
  }

  setupInput(el) {
    let dragging = false;
    let lx = 0, ly = 0;
    let sx = 0, sy = 0;
    const ray = new THREE.Raycaster();
    el.addEventListener('pointerdown', (e) => {
      if (this.game.mode !== 'lobby' || this.busy) return;
      dragging = true;
      lx = sx = e.clientX; ly = sy = e.clientY;
    });
    window.addEventListener('pointerup', (e) => {
      // a click (not a drag) on a clickable object in the room
      if (dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < 5 && this.clickables) {
        const r = el.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
        const hit = this.clickables.find(([o]) => ray.intersectObject(o, true).length);
        if (hit) this.game.onLobbyClick?.(hit[1]);
      }
      dragging = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      this.camGoal.yaw -= (e.clientX - lx) * 0.006;
      this.camGoal.pitch = Math.max(-0.1, Math.min(1.1, this.camGoal.pitch + (e.clientY - ly) * 0.004));
      lx = e.clientX; ly = e.clientY;
    });
    el.addEventListener('wheel', (e) => {
      if (this.game.mode !== 'lobby' || this.busy) return;
      this.camGoal.dist = Math.max(2.5, Math.min(16, this.camGoal.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
    }, { passive: true });
  }

  updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 4);
    if (this.autoOrbit) this.camGoal.yaw += dt * 0.12;
    this.cam.yaw = lerp(this.cam.yaw, this.camGoal.yaw, k);
    this.cam.pitch = lerp(this.cam.pitch, this.camGoal.pitch, k);
    this.cam.dist = lerp(this.cam.dist, this.camGoal.dist, k);
    this.cam.target.lerp(this.camGoal.target, k);
    const c = this.cam;
    this.camera.position.set(
      c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist,
      c.target.y + Math.sin(c.pitch) * c.dist,
      c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist,
    );
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2);
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.4;
    }
    this.camera.lookAt(c.target);
  }

  async playProduction(foodIds, creature) {
    this.busy = true;
    try {
      const anim = new ProductionAnimation(this, foodIds, creature);
      await anim.play();
    } finally {
      this.busy = false;
    }
  }

  async playEvolution(creature, fromSpeciesId) {
    this.busy = true;
    const audio = this.game.audio;
    try {
      this.setPreview(null);
      this.setPreset('lab');
      this.camGoal.dist = 4;
      this.camGoal.target = new THREE.Vector3(LAB_POS.x, 1.2, LAB_POS.z);
      // show the old form first
      this.setLabCreature({ ...creature, speciesId: fromSpeciesId });
      const m = this.labModel;
      audio.play('evolve');
      const beams = new THREE.Group();
      const beamMat = basicMat('#fffbe0', { transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 8), beamMat);
        b.position.y = 4;
        b.rotation.y = (i / 6) * Math.PI;
        beams.add(b);
      }
      beams.position.copy(LAB_POS);
      beams.scale.set(0.01, 1, 0.01);
      this.scene.add(beams);
      await this.tweens.add(2.4, (t, dt) => {
        m.rotation.y += dt * (2 + t * 25);
        m.position.y = 0.4 + Math.sin(t * Math.PI) * 1.2;
        beams.scale.set(t * 1.5, 1, t * 1.5);
        beams.rotation.y += dt * 3;
        for (const mm of m.userData.materials) if (mm.emissive) mm.emissive.setRGB(t, t, t * 0.8);
        if (Math.random() < 0.6) this.particles.emit(new THREE.Vector3(LAB_POS.x, 0.6 + t * 1.5, LAB_POS.z), { count: 3, color: ['#fffbe0', '#7cff4f', '#ffd23f'], speed: 4, up: 1, life: 0.8, size: 0.12, gravity: -2, radius: 1.2 });
        this.shake = t * 0.4;
      });
      this.game.ui.flash('#ffffff');
      audio.play('evolveDone');
      audio.play('fart', { power: 1.5 });
      this.setLabCreature(creature);
      const nm = this.labModel;
      const target = nm.scale.x;
      nm.position.y = 1.2;
      this.particles.emit(new THREE.Vector3(LAB_POS.x, 1.2, LAB_POS.z), { count: 120, color: ['#ffd23f', '#ffffff', '#7cff4f', '#c46bff'], speed: 9, up: 0.3, life: 1.4, size: 0.18, gravity: 4 });
      await this.tweens.add(1.0, (t) => {
        nm.scale.setScalar(target * easeOutBack(t));
        nm.position.y = 1.2 - 0.8 * easeInOut(t);
        beams.scale.set((1 - t) * 1.5, 1, (1 - t) * 1.5);
      });
      this.scene.remove(beams);
      disposeObject(beams);
      nm.userData.squash = 1;
    } finally {
      this.busy = false;
    }
  }

  // small celebratory burst on the lab creature (feeding/mutation)
  labBurst(colors) {
    if (!this.labModel) return;
    this.labModel.userData.squash = 1;
    this.particles.emit(new THREE.Vector3(LAB_POS.x, 1, LAB_POS.z), { count: 40, color: colors, speed: 5, up: 0.8, life: 1, size: 0.15 });
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    this.tweens.update(dt);
    this.updateCamera(dt);
    if (this.human) this.human.userData.update(t, dt);
    for (const m of [this.activeModel, this.labModel, this.previewModel, this.producedModel, this.fusionModel]) {
      if (m) m.userData.update(t, dt);
    }
    if (this.activeModel) this.activeModel.rotation.y = 0.3 + Math.sin(t * 0.7) * 0.35;
    if (this.labModel && !this.busy) this.labModel.rotation.y += dt * (this.trainingAnim === 'run' ? 3 : 0.6);
    if (this.labModel && !this.busy) this.animateTraining(t);
    if (this.previewModel && !this.busy) this.previewModel.rotation.y -= dt * 0.6;
    if (this.fusionModel && !this.busy) this.fusionModel.rotation.y += dt * 0.8;
    if (this.reactor) {
      this.reactorRings[0].rotation.z += dt * this.reactorSpeed;
      this.reactorRings[1].rotation.z -= dt * this.reactorSpeed * 1.6;
      this.reactorRings[1].rotation.y = Math.sin(t * 0.8) * 0.4;
      this.reactorCore.rotation.y += dt * 2 * this.reactorSpeed;
      this.reactor.position.y = 2.6 + Math.sin(t * 1.5) * 0.08;
    }
    if (this.shopGlass) for (const [i, g] of this.shopGlass.entries()) g.material.emissiveIntensity = 0.8 + Math.sin(t * 3 + i) * 0.2;
    if (this.neon) this.neon.material.opacity = Math.random() < 0.015 ? 0.3 : 1;
    this.labLight.intensity = 13 + Math.sin(t * 7) * 2 + (Math.random() < 0.02 ? -9 : 0);
    // bubbles in tubes + mutation auras
    if (Math.random() < 0.3) {
      const tube = this.tubes[Math.floor(Math.random() * this.tubes.length)];
      this.particles.emit(new THREE.Vector3(tube.position.x, 0.4, tube.position.z), { count: 1, color: '#aaffaa', speed: 0.3, gravity: -1.5, life: 1.4, size: 0.1, radius: 0.3, drag: 0 });
    }
    if (this.labCreature && this.labModel && Math.random() < 0.5) {
      for (const k of this.labCreature.mutations) {
        this.particles.emit(new THREE.Vector3(LAB_POS.x, 0.8, LAB_POS.z), { count: 1, color: MUTATIONS[k].color, speed: 0.8, gravity: -1, life: 1.2, size: 0.12, radius: 0.8 });
      }
    }
    if (this.presetName === 'base') this.base.update(dt, t);
    this.particles.update(dt);
  }

  // workout loop for the training centre (resets to the rest pose when no station is active)
  animateTraining(t) {
    const m = this.labModel;
    const base = m.userData.trainBase ??= m.scale.x;
    const a = this.trainingAnim;
    let sx = 1, sy = 1, y = 0.4, x = LAB_POS.x;
    if (a === 'lift') { const k = Math.max(0, Math.sin(t * 4)); sy = 1 - k * 0.18; sx = 1 + k * 0.1; y += (1 - k) * 0.25; }
    else if (a === 'run') y += Math.abs(Math.sin(t * 9)) * 0.3;
    else if (a === 'pulse') sx = sy = 1 + Math.sin(t * 6) * 0.08;
    else if (a === 'block') x += Math.sin(t * 40) * 0.04 * (Math.sin(t * 2) > 0.3 ? 1 : 0);
    m.scale.set(base * sx, base * sy, base * sx);
    m.position.set(x, y, LAB_POS.z);
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
