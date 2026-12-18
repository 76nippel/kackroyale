// Owned creature instances: creation, stats, XP and levels.
import { getSpecies } from './CreatureDatabase.js';
import { mutationStatMultiplier } from './MutationSystem.js';

export const MAX_LEVEL = 50;

export const TRAITS = {
  stinkig:     { name: 'Stinkig',      desc: '+15% Flächenschaden', mod: { area: 1.15 } },
  flink:       { name: 'Flink',        desc: '+10% Tempo', mod: { spd: 1.1 } },
  zaeh:        { name: 'Zäh',          desc: '+15% Lebenspunkte', mod: { hp: 1.15 } },
  wuetend:     { name: 'Wütend',       desc: '+12% Angriff', mod: { atk: 1.12 } },
  glibberig:   { name: 'Glibberig',    desc: 'Immun gegen Schleimpfützen', mod: { slimeImmune: 1 } },
  glueckspilz: { name: 'Glückspilz',   desc: 'Bessere Beute', mod: { luck: 0.25 } },
  furzkoenig:  { name: 'Furzkönig',    desc: '+25% Furz-Sprungkraft', mod: { jump: 1.25 } },
  magnetisch:  { name: 'Magnetisch',   desc: '+60% Sammelradius', mod: { magnet: 1.6 } },
  dickhaeutig: { name: 'Dickhäutig',   desc: '-10% erlittener Schaden', mod: { armor: 0.9 } },
  kritisch:    { name: 'Kritisch',     desc: '+8% Kritchance', mod: { crit: 0.08 } },
};
export const TRAIT_KEYS = Object.keys(TRAITS);

export function xpForLevel(level) {
  return Math.round(40 * Math.pow(level, 1.45));
}

export function createCreature(uid, speciesId, opts = {}) {
  return {
    uid,
    speciesId,
    nickname: opts.nickname || null,
    level: opts.level || 1,
    xp: 0,
    mutations: [...(opts.mutations || [])],
    traits: [...(opts.traits || [])],
    bonus: { hp: 0, atk: 0, spd: 0, size: 0, ...(opts.bonus || {}) },
    fed: { ...(opts.fed || {}) },
    kills: 0,
    born: Date.now(),
  };
}

export function displayName(c) {
  const s = getSpecies(c.speciesId);
  return c.nickname || (s ? s.name : '???');
}

export function traitMod(c, key, fallback = 1) {
  let v = fallback;
  for (const t of c.traits) {
    const m = TRAITS[t]?.mod?.[key];
    if (m === undefined) continue;
    v = fallback === 0 ? v + m : v * m;
  }
  return v;
}

// Final stats of a creature (without arena upgrades).
export function computeStats(c) {
  const s = getSpecies(c.speciesId);
  if (!s) return { hp: 50, atk: 8, spd: 6, size: 1 };
  const lvl = 1 + 0.075 * (c.level - 1);
  const hp = (s.base.hp * lvl + c.bonus.hp) * mutationStatMultiplier(c.mutations, 'hp') * traitMod(c, 'hp');
  const atk = (s.base.atk * lvl + c.bonus.atk) * mutationStatMultiplier(c.mutations, 'atk') * traitMod(c, 'atk');
  const spd = (s.base.spd + c.bonus.spd * 0.25) * mutationStatMultiplier(c.mutations, 'spd') * traitMod(c, 'spd');
  const size = Math.min(2.6, s.base.size + c.bonus.size + (c.level - 1) * 0.006);
  return { hp: Math.round(hp), atk: Math.round(atk), spd: +Math.min(13, spd).toFixed(2), size: +size.toFixed(2) };
}

// Adds XP, returns number of level-ups.
export function addXp(c, amount) {
  let ups = 0;
  if (c.level >= MAX_LEVEL) return 0;
  c.xp += Math.max(0, Math.round(amount));
  while (c.level < MAX_LEVEL && c.xp >= xpForLevel(c.level)) {
    c.xp -= xpForLevel(c.level);
    c.level++;
    ups++;
  }
  if (c.level >= MAX_LEVEL) c.xp = 0;
  return ups;
}
