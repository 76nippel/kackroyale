// Permanent registry of discovered species.
import { SPECIES_LIST, getSpecies } from './CreatureDatabase.js';

export function isDiscovered(save, speciesId) {
  return !!save.kackdex.discovered[speciesId];
}

// Registers a sighting. Returns true if this is a new discovery.
export function registerCreature(save, creature) {
  const dex = save.kackdex;
  const entry = dex.discovered[creature.speciesId];
  for (const m of creature.mutations) if (!dex.mutationsSeen.includes(m)) dex.mutationsSeen.push(m);
  if (entry) {
    entry.count++;
    entry.bestLevel = Math.max(entry.bestLevel, creature.level);
    return false;
  }
  if (!getSpecies(creature.speciesId)) return false;
  dex.discovered[creature.speciesId] = { first: Date.now(), count: 1, bestLevel: creature.level };
  return true;
}

export function updateBestLevel(save, creature) {
  const entry = save.kackdex.discovered[creature.speciesId];
  if (entry) entry.bestLevel = Math.max(entry.bestLevel, creature.level);
}

export function dexProgress(save) {
  const found = SPECIES_LIST.filter((s) => isDiscovered(save, s.id)).length;
  return { found, total: SPECIES_LIST.length, percent: Math.round((found / SPECIES_LIST.length) * 1000) / 10 };
}
