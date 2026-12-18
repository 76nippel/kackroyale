// Shared builders for species entries and evolution edges.
const STAGE_MULT = { 1: 1, 2: 1.55, 3: 2.25, 4: 3.2 };
const RARITY_MULT = { common: 1, uncommon: 1.08, rare: 1.16, epic: 1.26, legendary: 1.38, mythical: 1.55 };

// S(id, name, element, rarity, stage, shape, abilities, description, evolutions, extra)
// extra: hpMod, atkMod, spdMod, sizeMod, special (combo form), secret (fusion-only), dual ([specialA, specialB])
export function S(id, name, element, rarity, stage, shape, abilities, description, evolutions = [], extra = {}) {
  const m = STAGE_MULT[stage] * RARITY_MULT[rarity];
  const base = {
    hp: Math.round(70 * m * (extra.hpMod || 1)),
    atk: Math.round(11 * m * (extra.atkMod || 1)),
    spd: +(6.2 * (extra.spdMod || 1) * (1 + (stage - 1) * 0.05)).toFixed(2),
    size: +(0.85 + stage * 0.15 + (extra.sizeMod || 0)).toFixed(2),
  };
  return {
    id, name, element, rarity, stage, shape, abilities, description, evolutions, base,
    special: !!extra.special, secret: !!extra.secret, dual: extra.dual || null, specialKey: extra.specialKey || null,
  };
}

// e(to, level, items, extra) builds an evolution edge.
// extra: mutation, fed {el,count}, fusions (fusion history count), minTier (fusion tier of the creature)
export const e = (to, level, items = {}, extra = {}) => ({
  to, level, items, mutation: extra.mutation || null, fed: extra.fed || null, fusions: extra.fusions || 0, minTier: extra.minTier || null,
});
