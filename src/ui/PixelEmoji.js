// Turns every emoji in the HTML interface into a small pixel sprite (16×16, few colours, hard edges,
// dark outline) so icons match the PS1/pixel look instead of smooth system emojis. One observer on the
// UI root handles all panels, toasts and windows; <select>/<input> cannot hold images and keep the emoji.
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?|[\u{1F3FB}-\u{1F3FF}])*/gu;
const SKIP = new Set(['SELECT', 'OPTION', 'TEXTAREA', 'INPUT', 'SCRIPT', 'STYLE', 'CANVAS']);
const N = 16;
const cache = new Map();

export function pixelEmoji(ch) {
  if (cache.has(ch)) return cache.get(ch);
  const big = document.createElement('canvas');
  big.width = big.height = 64;
  const b = big.getContext('2d');
  b.font = '52px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.fillText(ch, 32, 36);
  // shrink to 16×16 (averaging), then hard alpha + posterized colours
  const c = document.createElement('canvas');
  c.width = c.height = N + 2;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(big, 0, 0, 64, 64, 1, 1, N, N);
  const img = ctx.getImageData(0, 0, N + 2, N + 2);
  const d = img.data;
  const solid = new Uint8Array((N + 2) * (N + 2));
  for (let i = 0; i < solid.length; i++) {
    const a = d[i * 4 + 3];
    if (a < 110) { d[i * 4 + 3] = 0; continue; }
    solid[i] = 1;
    for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, Math.round((d[i * 4 + k] * 255) / a / 36) * 36);
    d[i * 4 + 3] = 255;
  }
  // 1-pixel dark outline around the shape
  const W = N + 2;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (solid[i]) continue;
    const near = (x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y > 0 && solid[i - W]) || (y < W - 1 && solid[i + W]);
    if (near) { d[i * 4] = 20; d[i * 4 + 1] = 12; d[i * 4 + 2] = 4; d[i * 4 + 3] = 255; }
  }
  ctx.putImageData(img, 0, 0);
  const url = solid.some(Boolean) ? c.toDataURL() : null; // no emoji font: keep the character
  cache.set(ch, url);
  return url;
}

function convertText(node) {
  const text = node.nodeValue;
  EMOJI.lastIndex = 0;
  if (!EMOJI.test(text)) return;
  const frag = document.createDocumentFragment();
  let last = 0;
  for (const m of text.matchAll(EMOJI)) {
    const url = pixelEmoji(m[0]);
    if (!url) continue;
    if (m.index > last) frag.append(text.slice(last, m.index));
    const im = document.createElement('img');
    im.className = 'pxe';
    im.src = url;
    im.alt = m[0];
    im.draggable = false;
    frag.append(im);
    last = m.index + m[0].length;
  }
  if (!last) return;
  if (last < text.length) frag.append(text.slice(last));
  node.replaceWith(frag);
}

export function pixelizeTree(root) {
  if (root.nodeType === 3) { if (!SKIP.has(root.parentNode?.nodeName)) convertText(root); return; }
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentNode.closest('select, textarea, script, style') ? 2 : 1) });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) convertText(n);
}

export function watchPixelEmoji(root) {
  pixelizeTree(root);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') pixelizeTree(m.target);
      else for (const n of m.addedNodes) pixelizeTree(n);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true });
}
