// Pooled GPU point particles (chunky square pixels, PS1 look).
import * as THREE from 'three';

const VERT = `
uniform float uViewH;
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * projectionMatrix[1][1] * uViewH * 0.5 / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying float vAlpha;
varying vec3 vColor;
void main() {
  if (vAlpha <= 0.01) discard;
  gl_FragColor = vec4(vColor, vAlpha);
}`;

const tmpColor = new THREE.Color();

export class Particles {
  constructor(scene, max = 3000) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geometry = g;
    this.tmpSize = new THREE.Vector2();
    this.points = new THREE.Points(g, null);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.material = new THREE.ShaderMaterial({ uniforms: { uViewH: { value: 400 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
    // drawing-buffer height is set right before rendering so points keep their world size
    this.points.material = this.material;
    this.points.onBeforeRender = (renderer) => { this.material.uniforms.uViewH.value = renderer.getDrawingBufferSize(this.tmpSize).y; };
  }

  // opts: count, color (or array), speed, spread(0..1 upward bias), life, size, gravity, drag, offset
  emit(position, opts = {}) {
    // density setting: fractional counts round randomly, so single sparks also thin out
    const n = opts.exact ? 1 : Math.floor((opts.count ?? 10) * Particles.density + Math.random());
    const colors = Array.isArray(opts.color) ? opts.color : [opts.color ?? '#7a4a21'];
    const speed = opts.speed ?? 3;
    const up = opts.up ?? 0.5;
    const life = opts.life ?? 0.8;
    const size = opts.size ?? 0.25;
    const radius = opts.radius ?? 0.1;
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      this.pos[i * 3] = position.x + Math.cos(a) * r;
      this.pos[i * 3 + 1] = position.y + (Math.random() - 0.5) * radius;
      this.pos[i * 3 + 2] = position.z + Math.sin(a) * r;
      // random direction biased upward
      const dx = Math.random() * 2 - 1, dz = Math.random() * 2 - 1;
      const dy = Math.random() * 2 - 1 + up * 2;
      const len = Math.hypot(dx, dy, dz) || 1;
      const sp = speed * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = (dx / len) * sp + (opts.vx || 0);
      this.vel[i * 3 + 1] = (dy / len) * sp + (opts.vy || 0);
      this.vel[i * 3 + 2] = (dz / len) * sp + (opts.vz || 0);
      tmpColor.set(colors[Math.floor(Math.random() * colors.length)]);
      this.col[i * 3] = tmpColor.r; this.col[i * 3 + 1] = tmpColor.g; this.col[i * 3 + 2] = tmpColor.b;
      this.size[i] = size * (0.6 + Math.random() * 0.8);
      this.life[i] = this.maxLife[i] = life * (0.6 + Math.random() * 0.6);
      this.grav[i] = opts.gravity ?? 6;
      this.drag[i] = opts.drag ?? 1.5;
      this.alpha[i] = 1;
    }
  }

  // ring of particles flying outward in the XZ plane
  ring(position, opts = {}) {
    const n = Math.round((opts.count ?? 30) * Particles.density);
    const speed = opts.speed ?? 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      this.emit(position, { ...opts, count: 1, exact: true, speed: 0.01, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy: opts.vy ?? 0.5, gravity: opts.gravity ?? 0 });
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.02 && this.grav[i] > 0) { this.pos[i * 3 + 1] = 0.02; this.vel[i * 3 + 1] *= -0.3; }
      this.alpha[i] = Math.min(1, (this.life[i] / this.maxLife[i]) * 2);
    }
    const a = this.geometry.attributes;
    a.position.needsUpdate = a.aColor.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  }

  dispose() {
    this.points.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
Particles.density = 1; // set from the settings (0..1)
