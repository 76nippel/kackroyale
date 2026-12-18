// The spectacular 3D fusion sequence in the lobby lab:
// pedestals -> lights change -> energy -> both float -> merge -> flash -> new creature appears.
import * as THREE from 'three';
import { basicMat, disposeObject, easeInOut, easeOutBack } from '../render/ps1.js';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { computeStats, modelOpts } from '../creatures/Creature.js';
import { LAB_POS, PREVIEW_POS, FUSION_CENTER } from '../lobby/Lobby.js';

export class FusionAnimation {
  constructor(lobby, a, b, result, tier) {
    this.L = lobby;
    this.a = a;
    this.b = b;
    this.result = result;
    this.tier = tier;
  }

  async play() {
    const L = this.L;
    const tw = L.tweens;
    const audio = L.game.audio;
    const ui = L.game.ui;
    const legendary = this.tier.id === 'legendaer' || this.tier.id === 'episch';
    const color = new THREE.Color(this.tier.color);
    L.clearFusionModel();
    L.setPreset('fusion');
    L.camGoal.dist = 6;
    L.camGoal.target = new THREE.Vector3(FUSION_CENTER.x, 1.6, FUSION_CENTER.z);

    // 1) both creatures on their pedestals
    L.setLabCreature(this.a);
    L.setPreviewCreature(this.b);
    const ma = L.labModel;
    const mb = L.previewModel;
    ui.caption('Fusion wird vorbereitet…');
    audio.play('fusionStart');

    // 2) lighting changes
    const lab = L.labLight;
    const labColor = lab.color.clone();
    const hemi = L.scene.children.find((o) => o.isHemisphereLight);
    const hemiBase = hemi ? hemi.intensity : 1;
    await tw.add(0.8, (t) => {
      lab.color.copy(labColor).lerp(new THREE.Color('#c46bff'), t);
      if (hemi) hemi.intensity = hemiBase * (1 - t * 0.6);
      L.reactorSpeed = 1 + t * 4;
    });

    // 3) energy particles + 4) both float up
    ui.caption('Energie wird gebündelt…');
    const startA = ma.position.clone();
    const startB = mb.position.clone();
    const center = new THREE.Vector3(FUSION_CENTER.x, 2.0, FUSION_CENTER.z);
    await tw.add(1.6, (t, dt) => {
      ma.position.y = startA.y + easeInOut(t) * 1.6;
      mb.position.y = startB.y + easeInOut(t) * 1.6;
      ma.rotation.y += dt * (2 + t * 8);
      mb.rotation.y -= dt * (2 + t * 8);
      L.reactorSpeed = 5 + t * 8;
      if (Math.random() < 0.8) {
        for (const p of [LAB_POS, PREVIEW_POS]) {
          L.particles.emit(new THREE.Vector3(p.x, 0.5, p.z), { count: 2, color: ['#c46bff', '#7cff4f', '#ffffff'], speed: 1.5, gravity: -6, life: 0.8, size: 0.12, radius: 0.8 });
        }
      }
      L.shake = t * 0.15;
    });

    // 5) they spiral towards each other
    ui.caption('VERSCHMELZUNG!');
    const fromA = ma.position.clone();
    const fromB = mb.position.clone();
    const beamMat = basicMat('#ffffff', { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true), beamMat);
    L.scene.add(beam);
    await tw.add(1.4, (t, dt) => {
      const k = easeInOut(t);
      const ang = k * Math.PI * 3;
      const r = (1 - k) * 1.3;
      ma.position.lerpVectors(fromA, center, k).add(new THREE.Vector3(0, 0, Math.sin(ang) * r * 0.4));
      mb.position.lerpVectors(fromB, center, k).add(new THREE.Vector3(0, 0, -Math.sin(ang) * r * 0.4));
      const sc = 1 - k * 0.6;
      ma.scale.setScalar(ma.userData.baseScale ??= ma.scale.x).multiplyScalar(sc);
      mb.scale.setScalar(mb.userData.baseScale ??= mb.scale.x).multiplyScalar(sc);
      ma.rotation.y += dt * 14;
      mb.rotation.y -= dt * 14;
      for (const m of [ma, mb]) for (const mm of m.userData.materials) if (mm.emissive) mm.emissive.setRGB(k, k * 0.6, k);
      // energy beam between them
      const mid = ma.position.clone().add(mb.position).multiplyScalar(0.5);
      beam.position.copy(mid);
      beam.scale.set(1 + k * 4, Math.max(0.01, ma.position.distanceTo(mb.position)), 1 + k * 4);
      beam.lookAt(mb.position);
      beam.rotateX(Math.PI / 2);
      L.particles.emit(mid, { count: 3, color: ['#ffffff', this.tier.color, '#c46bff'], speed: 4, life: 0.5, size: 0.15 });
      L.shake = 0.2 + k * 0.6;
    });

    // 6) big energy flash, 7) white screen flash
    L.scene.remove(beam);
    disposeObject(beam);
    ma.visible = mb.visible = false;
    L.setLabCreature(null);
    L.setPreview(null);
    ui.flash('#ffffff', 1);
    audio.play(legendary ? 'fusionLegendary' : 'fusionSuccess');
    audio.play('explosion');
    L.shake = 1.4;
    L.particles.ring(center.clone(), { count: 80, color: ['#ffffff', this.tier.color, '#c46bff'], speed: 12, life: 0.9, size: 0.3 });
    L.particles.emit(center.clone(), { count: 160, color: ['#ffffff', this.tier.color, '#ffd23f', '#7cff4f'], speed: 10, up: 0.5, life: 1.5, size: 0.22, gravity: 3 });

    // 8) the new creature appears
    const m = buildCreatureModel(this.result.speciesId, modelOpts(this.result));
    const target = 0.85 * computeStats(this.result).size;
    m.position.copy(center);
    m.scale.setScalar(0.01);
    L.scene.add(m);
    L.fusionModel = m;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), basicMat(color, { transparent: true, opacity: 0.5, depthWrite: false }));
    glow.position.copy(center);
    L.scene.add(glow);
    await tw.add(1.1, (t, dt) => {
      m.scale.setScalar(target * easeOutBack(t));
      m.rotation.y += dt * (10 * (1 - t) + 1);
      glow.scale.setScalar(1 + t * 1.5);
      glow.material.opacity = 0.5 * (1 - t);
      if (legendary && Math.random() < 0.7) L.particles.emit(center.clone(), { count: 3, color: ['#ffd23f', '#ffffff'], speed: 6, up: 1, life: 1, size: 0.2 });
    });
    L.scene.remove(glow);
    disposeObject(glow);
    // gently down onto the lab floor
    await tw.add(0.9, (t) => {
      m.position.y = center.y - (center.y - 0.15) * easeInOut(t);
      lab.color.copy(new THREE.Color('#c46bff')).lerp(labColor, t);
      if (hemi) hemi.intensity = hemiBase * (0.4 + 0.6 * t);
      L.reactorSpeed = 13 - t * 12;
    });
    m.userData.squash = 1;
    audio.play('plop');
    ui.caption('');
    L.camGoal.dist = 4.6;
    L.camGoal.target = new THREE.Vector3(FUSION_CENTER.x + 1.2, 1.1, FUSION_CENTER.z);
  }
}
