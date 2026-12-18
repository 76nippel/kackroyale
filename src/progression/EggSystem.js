// Eggs and the hatchery. Eggs come from login rewards, the lucky wheel, the shop and later dungeons/raids.
// An egg sits in storage until it is put into one of the incubators; hatching runs in real time.
import { SPECIES_LIST, rarityTier } from '../creatures/CreatureDatabase.js';
import { createCreature } from '../creatures/Creature.js';
import { registerCreature } from '../creatures/Kackdex.js';
import { RECIPES } from '../fusion/FusionDatabase.js';

// weights per rarity tier of the creature inside
export const EGG_TIERS = {
  normal:   { name: 'Kanal-Ei', icon: '🥚', color: '#c8b890', secs: 120, weights: { common: 60, uncommon: 32, rare: 8 } },
  selten:   { name: 'Seltenes Ei', icon: '🪺', color: '#4aa8ff', secs: 300, weights: { uncommon: 40, rare: 45, epic: 15 } },
  episch:   { name: 'Episches Ei', icon: '🔮', color: '#c46bff', secs: 900, weights: { rare: 30, epic: 50, legendary: 20 } },
  mythisch: { name: 'Mythisches Ei', icon: '🌟', color: '#ff4f6d', secs: 1800, weights: { epic: 35, legendary: 45, mythical: 17, divine: 3 } },
};
export const INCUBATORS = 2;
// the hatchery annex in the creature base adds one more
export const incubatorCount = (save) => INCUBATORS + (save.base?.buildings?.includes('brut') ? 1 : 0);
export const MAX_EGGS = 20;

// secret species and fusion-recipe results never hatch from eggs: they stay special
const recipeOnly = new Set(RECIPES.map((r) => r.result));
export function hatchPool(tierWeights) {
  return SPECIES_LIST.filter((sp) => !sp.secret && !recipeOnly.has(sp.id) && tierWeights[rarityTier(sp)]);
}

export function addEgg(save, tier, n = 1) {
  let added = 0;
  for (let i = 0; i < n && save.eggs.length < MAX_EGGS && EGG_TIERS[tier]; i++, added++) {
    save.eggs.push({ id: save.nextEggId++, tier, start: 0, end: 0, slot: null });
  }
  return added;
}

export const incubating = (save) => save.eggs.filter((e) => e.slot != null);

export function incubate(save, eggId, now = Date.now()) {
  const egg = save.eggs.find((e) => e.id === eggId);
  if (!egg || egg.slot != null) return 'Ei nicht gefunden';
  const used = new Set(incubating(save).map((e) => e.slot));
  const slot = [...Array(incubatorCount(save)).keys()].find((s) => !used.has(s));
  if (slot === undefined) return 'Alle Brutkästen belegt';
  egg.slot = slot;
  egg.start = now;
  egg.end = now + EGG_TIERS[egg.tier].secs * 1000;
  return null;
}

export const eggProgress = (egg, now = Date.now()) => (egg.slot == null ? 0 : Math.max(0, Math.min(1, (now - egg.start) / Math.max(1, egg.end - egg.start))));

// hatches a ready egg: creature of a weighted random tier joins the collection
export function hatch(save, eggId, now = Date.now(), rng = Math.random) {
  const egg = save.eggs.find((e) => e.id === eggId);
  if (!egg || egg.slot == null || now < egg.end) return null;
  const w = EGG_TIERS[egg.tier].weights;
  const pool = hatchPool(w);
  // pick the tier first, then a species of that tier
  const tiers = Object.keys(w).filter((t) => pool.some((sp) => rarityTier(sp) === t));
  let r = rng() * tiers.reduce((a, t) => a + w[t], 0);
  let tier = tiers[tiers.length - 1];
  for (const t of tiers) { r -= w[t]; if (r <= 0) { tier = t; break; } }
  const options = pool.filter((sp) => rarityTier(sp) === tier);
  const sp = options[Math.floor(rng() * options.length)];
  save.eggs = save.eggs.filter((e) => e !== egg);
  const c = createCreature(save.nextUid++, sp.id, { level: 1 + Math.floor(rng() * 3) });
  save.creatures.push(c);
  const isNew = registerCreature(save, c);
  if (save.activeCreature == null) save.activeCreature = c.uid;
  save.stats.eggsHatched = (save.stats.eggsHatched || 0) + 1;
  return { c, isNew };
}
