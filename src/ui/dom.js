// Tiny DOM helpers shared by UI modules.
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function statBar(label, value, max, color = '#8ac83a') {
  const pct = Math.max(2, Math.min(100, (value / max) * 100));
  return `<div class="stat"><span>${label}</span><div class="sbar"><i style="width:${pct}%;background:${color}"></i></div><b>${value}</b></div>`;
}

export function diff(a, b) {
  const d = Math.round((b - a) * 100) / 100;
  if (!d) return '<span class="neutral">±0</span>';
  return d > 0 ? `<span class="up">+${d}</span>` : `<span class="down">${d}</span>`;
}
