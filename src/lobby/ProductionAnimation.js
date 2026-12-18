// Cartoon production sequence: eat → bloat → toilet → PLOPP → new Kackwurst.
import * as THREE from 'three';
import { emojiSprite, easeInOut, easeOutBack, lerp } from '../render/ps1.js';
import { getItem } from '../inventory/FoodDatabase.js';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { computeStats } from '../creatures/Creature.js';

const GREEN = new THREE.Color('#8ac83a');
const RED = new THREE.Color('#e83a2a');

export class ProductionAnimation {
  constructor(lobby, foodIds, creature) {
    this.lobby = lobby;
    this.foodIds = foodIds;
    this.creature = creature;
  }

  async play() {
    const L = this.lobby;
    const tw = L.tweens;
    const audio = L.game.audio;
    const ui = L.game.ui;
    const human = L.human;
    const ud = human.userData;
    const baseY = L.floorY;
    const bellyStart = ud.bellyBase.clone();
    ud.lockArms = true;
    L.setPreset('feed');
    if (L.producedModel) {
      L.scene.remove(L.producedModel);
      L.producedModel = null;
    }

    // 1) eating
    ui.caption('Mampf-Phase');
    const mouthWorld = new THREE.Vector3();
    const n = this.foodIds.length;
    for (let i = 0; i < n; i++) {
      const item = getItem(this.foodIds[i]);
      const sprite = emojiSprite(item ? item.icon : '🍽️', 0.55);
      L.scene.add(sprite);
      const from = L.fridgePos.clone();
      const arm = ud.arms[1];
      await tw.add(Math.max(0.3, 0.6 - i * 0.03), (t) => {
        ud.mouth.getWorldPosition(mouthWorld);
        sprite.position.lerpVectors(from, mouthWorld, t);
        sprite.position.y += Math.sin(t * Math.PI) * 1.5;
        sprite.material.rotation = t * 8;
        arm.rotation.x = -2.4 * t;
        ud.mouth.scale.set(1, 1 + t * 1.6, 1);
      }, easeInOut);
      L.scene.remove(sprite);
      sprite.material.dispose();
      audio.play('chomp', { gap: 0 });
      L.particles.emit(mouthWorld, { count: 10, color: ['#c8a050', '#8a6a2a', '#e8d890'], speed: 2.5, life: 0.6, size: 0.08 });
      const grow = 1 + 0.5 / n + 0.08;
      const before = ud.bellyBase.clone();
      await tw.add(0.22, (t) => {
        ud.mouth.scale.set(1, 2.6 - t * 1.6, 1);
        arm.rotation.x = -2.4 * (1 - t);
        ud.bellyBase.copy(before).multiplyScalar(lerp(1, grow, easeOutBack(t)));
      });
    }

    // 2) digestion: turns green, wobbles, gurgles
    ui.caption('Verdauung läuft…');
    audio.play('gurgle');
    const skinBase = ud.baseSkin.clone();
    await tw.add(1.8, (t, dt) => {
      ud.skin.color.copy(skinBase).lerp(GREEN, t * 0.8);
      human.position.x = Math.sin(L.time * 40) * 0.03 * t;
      human.rotation.z = Math.sin(L.time * 9) * 0.06 * t;
      ud.bellyBase.multiplyScalar(1 + Math.sin(L.time * 20) * 0.004);
      for (const e of ud.eyes) e.scale.setScalar(1 + t * 0.5);
      if (Math.random() < dt * 6) L.particles.emit(ud.head.getWorldPosition(new THREE.Vector3()), { count: 2, color: '#8ad8ff', speed: 2, life: 0.6, size: 0.08 });
      if (Math.random() < dt * 1.5) audio.play('gurgle', { gap: 0.6 });
    });

    // 3) toilet rises, human hops on it
    ui.caption('Es ist so weit!');
    const toilet = L.toilet;
    toilet.visible = true;
    toilet.position.y = -1.5;
    audio.play('flush');
    const sitY = baseY + 0.55 - (ud.legs[0].position.y);
    await tw.add(0.9, (t) => {
      toilet.position.y = lerp(-1.5, baseY, easeOutBack(t));
      human.position.y = baseY + Math.sin(t * Math.PI) * 1.4 + (sitY - baseY) * t;
      for (const leg of ud.legs) leg.rotation.x = -1.45 * t;
      human.rotation.z = 0;
      human.position.x = 0;
    });

    // 4) pressing
    ui.caption('NNNNGGGHHH!!!');
    await tw.add(1.6, (t, dt) => {
      ud.skin.color.copy(skinBase).lerp(GREEN, 0.8 * (1 - t)).lerp(RED, t);
      human.position.x = (Math.random() - 0.5) * 0.08 * (0.3 + t);
      ud.head.scale.setScalar(1 + t * 0.15);
      L.shake = 0.3 + t * 0.7;
      if (Math.random() < dt * 4) audio.play('fart', { power: 0.4 + t * 0.4, gap: 0.2 });
      if (Math.random() < dt * 10) L.particles.emit(ud.head.getWorldPosition(new THREE.Vector3()), { count: 2, color: '#8ad8ff', speed: 3, life: 0.6, size: 0.1 });
    });

    // 5) PLOPP
    ui.flash('#f0e0a0');
    ui.bigText('PLOPP!!!');
    audio.play('plop');
    audio.play('fart', { power: 2 });
    L.shake = 1.4;
    const bowl = toilet.position.clone().add(new THREE.Vector3(0, 0.5, 0));
    L.particles.emit(bowl, { count: 140, color: ['#7a4a21', '#5a3a10', '#8ac83a', '#c8b050'], speed: 7, up: 1.2, life: 1.6, size: 0.22, gravity: 5 });
    ud.skin.color.copy(skinBase);
    ud.head.scale.setScalar(1);
    for (const e of ud.eyes) e.scale.setScalar(1);
    human.position.x = 0;

    // 6) creature pops out of the toilet
    const c = this.creature;
    const model = buildCreatureModel(c.speciesId, { mutations: c.mutations });
    const finalScale = 0.6 * computeStats(c).size;
    L.scene.add(model);
    L.producedModel = model;
    const landing = new THREE.Vector3(0, baseY, 1.9);
    const bellyFrom = ud.bellyBase.clone();
    await tw.add(1.1, (t) => {
      model.position.lerpVectors(bowl, landing, t);
      model.position.y += Math.sin(t * Math.PI) * 3.2;
      model.rotation.y = t * Math.PI * 4;
      model.scale.setScalar(finalScale * Math.min(1, 0.2 + t * 1.2));
      ud.bellyBase.lerpVectors(bellyFrom, bellyStart, easeInOut(t));
    });
    model.rotation.y = 0;
    model.userData.squash = 1;
    audio.play('squish');
    L.particles.emit(landing, { count: 60, color: ['#ffd23f', '#ff4fa0', '#4fd0ff', '#7cff4f'], speed: 6, up: 1.5, life: 1.5, size: 0.14, gravity: 7 });
    ui.caption('');

    // 7) human stands up, toilet sinks
    await tw.add(0.8, (t) => {
      human.position.y = lerp(sitY, baseY, easeInOut(t));
      for (const leg of ud.legs) leg.rotation.x = -1.45 * (1 - t);
      toilet.position.y = lerp(baseY, -1.5, t);
      L.camGoal.target.lerp(new THREE.Vector3(0, 1, 1.4), 0.05);
    });
    toilet.visible = false;
    ud.lockArms = false;
    L.camGoal.dist = 4.6;
  }
}
