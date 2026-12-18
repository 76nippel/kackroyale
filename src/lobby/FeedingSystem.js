// Turns a list of eaten foods into a new Kackwurst (pure logic).
import { getItem } from '../inventory/FoodDatabase.js';
import { ELEMENT_BASE, getSpecies } from '../creatures/CreatureDatabase.js';
import { MUTATION_KEYS, MAX_MUTATIONS, findCombo } from '../creatures/MutationSystem.js';
import { TRAIT_KEYS } from '../creatures/Creature.js';

export const BASE_SLOTS = 3;

// Deterministic part of a production: elements, base species, stat bonuses, mutation chances.
export function forecast(foodIds) {
  const foods = foodIds.map(getItem).filter((f) => f && f.category === 'food');
  const elements = {};
  const bonus = { hp: 0, atk: 0, spd: 0, size: 0 };
  const hints = {};
  const mutChance = {};
  for (const f of foods) {
    for (const [el, w] of Object.entries(f.element)) elements[el] = (elements[el] || 0) + w;
    for (const k of Object.keys(bonus)) bonus[k] += f.props[k] || 0;
    if (f.species) hints[f.species] = (hints[f.species] || 0) + 1;
    // independent chances stack: 1 - prod(1 - p)
    for (const [m, p] of Object.entries(f.mutation)) mutChance[m] = 1 - (1 - (mutChance[m] || 0)) * (1 - p);
  }
  // species: a food hint eaten twice wins, otherwise the dominant element
  let speciesId = null;
  const hint = Object.entries(hints).sort((a, b) => b[1] - a[1])[0];
  if (hint && hint[1] >= 2) speciesId = hint[0];
  if (!speciesId) {
    const ranked = Object.entries(elements).sort((a, b) => b[1] - a[1]);
    for (const [el, w] of ranked) {
      const base = ELEMENT_BASE[el];
      if (base && w >= base.min) { speciesId = base.species; break; }
    }
  }
  return { speciesId: speciesId || 'mini_kack', elements, bonus, mutChance, foods };
}

export function computeProduction(foodIds, rng = Math.random) {
  const f = forecast(foodIds);
  let speciesId = f.speciesId;
  const bonus = { ...f.bonus };

  // mutations
  const mutations = [];
  for (const m of MUTATION_KEYS) {
    if (mutations.length >= MAX_MUTATIONS) break;
    if (f.mutChance[m] && rng() < f.mutChance[m]) mutations.push(m);
  }
  // rare spontaneous mutation (random properties)
  if (mutations.length < MAX_MUTATIONS && rng() < 0.04) {
    const m = MUTATION_KEYS[Math.floor(rng() * MUTATION_KEYS.length)];
    if (!mutations.includes(m)) mutations.push(m);
  }
  // mutation combos produce special forms
  const combo = findCombo(mutations);
  if (combo) speciesId = combo.species;

  // random traits: 1 guaranteed, 35% chance of a second
  const traits = [];
  const pick = () => TRAIT_KEYS[Math.floor(rng() * TRAIT_KEYS.length)];
  traits.push(pick());
  if (rng() < 0.35) {
    const t = pick();
    if (!traits.includes(t)) traits.push(t);
  }

  // random variance on stat bonuses (+-15%)
  const vary = (v) => +(v * (0.85 + rng() * 0.3)).toFixed(2);
  for (const k of Object.keys(bonus)) bonus[k] = vary(bonus[k]);
  bonus.size = Math.min(1.2, bonus.size);

  return { speciesId, mutations, traits, bonus, fed: { ...f.elements }, combo: combo ? combo.species : null, species: getSpecies(speciesId) };
}
