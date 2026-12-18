// PS1-style rendering helpers: wobbly vertex snapping, flat shading, pixel textures.
import * as THREE from 'three';

const SNAP_RES = 'vec2(320.0, 240.0)';

function snapVertices(shader) {
  shader.vertexShader = shader.vertexShader.replace(
    '#include project_vertex',
    `#include project_vertex
    {
      vec2 snapRes = ${SNAP_RES};
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapRes + 0.5) / snapRes * gl_Position.w;
    }`,
  );
}

export function mat(color, opts = {}) {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
  m.onBeforeCompile = snapVertices;
  return m;
}

export function shinyMat(color, opts = {}) {
  const m = new THREE.MeshPhongMaterial({ color, flatShading: true, shininess: 80, specular: 0x666655, ...opts });
  m.onBeforeCompile = snapVertices;
  return m;
}

export function basicMat(color, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ color, ...opts });
  m.onBeforeCompile = snapVertices;
  return m;
}

export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (m.map && !m.map.userData?.shared) m.map.dispose();
        m.dispose();
      }
    }
  });
}

export function pixelTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Noisy tiles, e.g. bathroom floor
export function tileTexture(a, b, size = 64, tiles = 4, noise = 18) {
  return (ctx, s) => {
    const step = s / tiles;
    for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) {
      ctx.fillStyle = (x + y) % 2 ? a : b;
      ctx.fillRect(x * step, y * step, step, step);
    }
    const img = ctx.getImageData(0, 0, s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * noise;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    for (let i = 0; i <= tiles; i++) {
      ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(s, i * step); ctx.stroke();
    }
  };
}

export function grimeTexture(base, spots, size = 64) {
  return (ctx, s) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = spots[i % spots.length];
      ctx.globalAlpha = 0.25 + Math.random() * 0.4;
      const r = 1 + Math.random() * 5;
      ctx.fillRect(Math.random() * s, Math.random() * s, r, r);
    }
    ctx.globalAlpha = 1;
  };
}

const emojiCache = new Map();
// Sprite texture showing an emoji (used for food icons in 3D)
export function emojiTexture(emoji, size = 64) {
  if (emojiCache.has(emoji)) return emojiCache.get(emoji);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.font = `${Math.floor(size * 0.8)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, size / 2, size / 2 + size * 0.05);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  emojiCache.set(emoji, t);
  return t;
}

export function emojiSprite(emoji, scale = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(emoji), transparent: true, depthWrite: false }));
  s.scale.setScalar(scale);
  return s;
}

export const rand = (a, b) => a + Math.random() * (b - a);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
