// Graphics settings → the values the renderer actually uses. Performance mode overrides the heavy ones.
export const QUALITY = {
  niedrig: { name: 'Niedrig', ratio: 0.5, pixelRatio: 0.35 },
  mittel: { name: 'Mittel', ratio: 0.8, pixelRatio: 0.5 },
  hoch: { name: 'Hoch', ratio: 2, pixelRatio: 0.7 },
};
export const SHADOWS = { aus: { name: 'Aus', size: 0 }, niedrig: { name: 'Niedrig', size: 512 }, hoch: { name: 'Hoch', size: 2048 } };
export const FPS_LIMITS = [0, 30, 60, 120];

export function effectiveGfx(st, dpr = 1) {
  const perf = !!st.perfMode;
  const quality = perf ? 'niedrig' : QUALITY[st.quality] ? st.quality : 'mittel';
  const Q = QUALITY[quality];
  return {
    quality,
    pixelRatio: st.pixel ? Q.pixelRatio : Math.min(Q.ratio, Math.max(1, dpr)),
    particles: Math.max(0, Math.min(1, perf ? Math.min(0.35, st.particles ?? 1) : st.particles ?? 1)),
    shadowSize: perf ? 0 : SHADOWS[st.shadows]?.size ?? 0,
    fpsLimit: perf ? 30 : st.fpsLimit || 0,
  };
}
