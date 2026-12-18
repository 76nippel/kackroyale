// Renders creature models into small cached images for UI lists and the Kackdex.
import * as THREE from 'three';
import { buildCreatureModel } from '../creatures/CreatureModel.js';
import { disposeObject } from '../render/ps1.js';

export class Thumbnailer {
  constructor(size = 128) {
    this.size = size;
    this.cache = new Map();
    this.queue = [];
    this.renderer = null;
  }

  init() {
    if (this.renderer) return true;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    } catch {
      return false;
    }
    this.renderer.setSize(this.size, this.size, false);
    this.renderer.setPixelRatio(1);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight('#fff8e0', '#4a3a2a', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 1.4);
    d.position.set(2, 3, 4);
    this.scene.add(d);
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    return true;
  }

  key(speciesId, mutations, silhouette, cos = '') {
    return `${speciesId}|${[...mutations].sort().join(',')}|${silhouette ? 1 : 0}|${cos}`;
  }

  // synchronous render (fast enough for single images). cos = "skin,accessory,variant"
  get(speciesId, mutations = [], silhouette = false, cos = '') {
    const k = this.key(speciesId, mutations, silhouette, cos);
    if (this.cache.has(k)) return this.cache.get(k);
    if (!this.init()) return '';
    const [skin, accessory, variant] = cos.split(',');
    const model = buildCreatureModel(speciesId, { mutations, silhouette, skin: skin || null, accessory: accessory || null, variant: +variant || 0, noAura: true });
    model.userData.update(0.5, 0);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const r = Math.max(size.x, size.y, size.z);
    this.camera.position.set(center.x + r * 0.9, center.y + r * 0.45, center.z + r * 2.1);
    this.camera.lookAt(center);
    model.rotation.y = 0.35;
    this.scene.add(model);
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL('image/png');
    this.scene.remove(model);
    disposeObject(model);
    this.cache.set(k, url);
    return url;
  }

  // fills <img data-thumb="..."> lazily without blocking the UI
  fill(root) {
    const imgs = [...root.querySelectorAll('img[data-thumb]')];
    let i = 0;
    const step = () => {
      const start = performance.now();
      while (i < imgs.length && performance.now() - start < 12) {
        const img = imgs[i++];
        if (!img.isConnected) continue;
        const [sp, muts, sil, cos] = img.dataset.thumb.split('|');
        img.src = this.get(sp, muts ? muts.split(',') : [], sil === '1', cos || '');
        img.removeAttribute('data-thumb');
      }
      if (i < imgs.length) requestAnimationFrame(step);
    };
    step();
  }
}

export function thumbAttr(speciesId, mutations = [], silhouette = false) {
  return `${speciesId}|${mutations.join(',')}|${silhouette ? 1 : 0}|`;
}

// thumbnail of an owned creature including skin, accessory and variant
export function creatureThumb(c) {
  return `${c.speciesId}|${c.mutations.join(',')}|0|${c.skin || ''},${c.accessory || ''},${c.variant || 0}`;
}
