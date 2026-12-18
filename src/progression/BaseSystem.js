// The creature base: levels (more space, more creatures shown), buildings with real effects,
// decorations, floors, the production machine and the daily mutation lab.
import { getSpecies, rarityTier } from '../creatures/CreatureDatabase.js';
import { ITEMS } from '../inventory/FoodDatabase.js';
import { Inventory } from '../inventory/Inventory.js';
import { dayIndex } from './DailyQuestSystem.js';

export const BASE_LEVELS = [
  { cap: 6, size: 14, cost: 0 },
  { cap: 10, size: 17, cost: 800 },
  { cap: 15, size: 20, cost: 2000 },
  { cap: 22, size: 23, cost: 4500 },
  { cap: 30, size: 26, cost: 9000 },
];
export const BUILDINGS = {
  maschine: { name: 'Produktionsmaschine', icon: '⚙️', desc: 'Erzeugt Kackcoins: 6 pro Stunde je Kreatur in der Basis, bis zu 12 Stunden Vorrat.', cost: { coins: 600 }, minLevel: 1 },
  prunk: { name: 'Prunk-Gehege', icon: '🏛️', desc: 'Eigener Bereich für epische und legendäre Kreaturen. Maschine +10 %.', cost: { coins: 1200 }, minLevel: 2 },
  brut: { name: 'Brutstation-Anbau', icon: '🥚', desc: '+1 Brutkasten in der Brutstation.', cost: { coins: 1500 }, minLevel: 2 },
  heiligtum: { name: 'Heiligtum', icon: '⛩️', desc: 'Leuchtender Bereich für mythische, göttliche und geheime Kreaturen. Maschine +15 %.', cost: { coins: 2500, crystals: 5 }, minLevel: 3 },
  labor: { name: 'Mutationslabor', icon: '🧪', desc: 'Einmal am Tag ein zufälliges Mutagen abholen.', cost: { coins: 1800, crystals: 3 }, minLevel: 3 },
  training: { name: 'Trainingsplatz', icon: '🏋️', desc: '+1 Platz im Trainingszentrum.', cost: { coins: 2000 }, minLevel: 4 },
};
export const DECOR = {
  laterne: { name: 'Kanal-Laterne', icon: '🏮', cost: 120 },
  palme: { name: 'Plastikpalme', icon: '🌴', cost: 150 },
  fass: { name: 'Giftfass', icon: '🛢️', cost: 180 },
  pilze: { name: 'Leuchtpilze', icon: '🍄', cost: 200 },
  fahne: { name: 'Kackroyale-Fahne', icon: '🚩', cost: 250 },
  brunnen: { name: 'Abwasserbrunnen', icon: '⛲', cost: 300 },
  thron: { name: 'Kloschüssel-Thron', icon: '🚽', cost: 500 },
  statue: { name: 'Goldene Wurst-Statue', icon: '🗿', cost: 900 },
};
export const FLOORS = {
  fliesen: { name: 'Kanal-Fliesen', cost: 0, a: '#5a5a4a', b: '#4a4a3a' },
  beton: { name: 'Beton', cost: 300, a: '#6a6a6a', b: '#5a5a5a' },
  schleim: { name: 'Schleimboden', cost: 800, a: '#3a6a2a', b: '#2a5a1a' },
  gold: { name: 'Goldfliesen', cost: 3000, a: '#c8a030', b: '#a88020' },
};
export const decorSlots = (save) => 2 + save.base.level * 2;
export const baseLevel = (save) => BASE_LEVELS[save.base.level - 1];
export const has = (save, id) => save.base.buildings.includes(id);

// where a creature lives: special areas for rare ones once the building exists
export function zoneFor(save, c) {
  const t = rarityTier(getSpecies(c.speciesId) || getSpecies('mini_kack'));
  if (['mythical', 'divine', 'secret'].includes(t) && has(save, 'heiligtum')) return 'heiligtum';
  if (['epic', 'legendary', 'mythical', 'divine', 'secret'].includes(t) && has(save, 'prunk')) return 'prunk';
  return 'gehege';
}
// creatures shown in the base: the rarest and strongest first, up to the level's capacity
const TIER_RANK = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythical', 'divine', 'secret'];
export function baseCreatures(save) {
  const rank = (c) => TIER_RANK.indexOf(rarityTier(getSpecies(c.speciesId) || getSpecies('mini_kack')));
  return [...save.creatures].sort((a, b) => rank(b) - rank(a) || b.level - a.level).slice(0, baseLevel(save).cap);
}

function pay(save, cost) {
  if (save.currency < (cost.coins || 0) || save.crystals < (cost.crystals || 0)) return false;
  save.currency -= cost.coins || 0;
  save.crystals -= cost.crystals || 0;
  return true;
}

export function upgradeBase(save) {
  const next = BASE_LEVELS[save.base.level];
  if (!next) return 'Die Basis ist schon auf der höchsten Stufe.';
  if (!pay(save, { coins: next.cost })) return `Du brauchst ${next.cost} Kackcoins.`;
  save.base.level++;
  return null;
}
export function build(save, id) {
  const B = BUILDINGS[id];
  if (!B) return 'Unbekanntes Gebäude';
  if (has(save, id)) return 'Schon gebaut';
  if (save.base.level < B.minLevel) return `Ab Basis-Stufe ${B.minLevel}`;
  if (!pay(save, B.cost)) return 'Nicht genug Währung';
  save.base.buildings.push(id);
  if (id === 'maschine') save.base.machineAt = Date.now();
  return null;
}
export function placeDecor(save, slot, id) {
  if (slot < 0 || slot >= decorSlots(save)) return 'Ungültiger Platz';
  if (!id) { save.base.decor[slot] = null; return null; }
  const D = DECOR[id];
  if (!D) return 'Unbekannte Deko';
  if (!pay(save, { coins: D.cost })) return `Du brauchst ${D.cost} Kackcoins.`;
  save.base.decor[slot] = id;
  return null;
}
export function setFloor(save, id) {
  const F = FLOORS[id];
  if (!F) return 'Unbekannter Boden';
  if (!save.base.floors.includes(id)) {
    if (!pay(save, { coins: F.cost })) return `Du brauchst ${F.cost} Kackcoins.`;
    save.base.floors.push(id);
  }
  save.base.floor = id;
  return null;
}

// ---------- production machine ----------
const MAX_HOURS = 12;
export function machineRate(save) {
  if (!has(save, 'maschine')) return 0;
  const n = Math.min(baseLevel(save).cap, save.creatures.length);
  return 6 * n * (1 + (has(save, 'prunk') ? 0.1 : 0) + (has(save, 'heiligtum') ? 0.15 : 0));
}
export function machineStored(save, now = Date.now()) {
  if (!has(save, 'maschine')) return 0;
  const hours = Math.max(0, Math.min(MAX_HOURS, (now - save.base.machineAt) / 3600000)); // clock set back = 0
  return Math.floor(machineRate(save) * hours);
}
export function collectMachine(save, now = Date.now()) {
  const n = machineStored(save, now);
  save.base.machineAt = now;
  save.currency += n;
  save.stats.coinsEarned += n;
  save.stats.baseCoins = (save.stats.baseCoins || 0) + n;
  return n;
}

// ---------- mutation lab: one mutagen per day ----------
const MUTAGENS = Object.keys(ITEMS).filter((id) => id.startsWith('mutagen_'));
export const labReady = (save, now = Date.now()) => has(save, 'labor') && save.base.labDay !== dayIndex(now);
export function claimLab(save, now = Date.now(), rng = Math.random) {
  if (!labReady(save, now)) return null;
  save.base.labDay = dayIndex(now);
  const id = MUTAGENS[Math.floor(rng() * MUTAGENS.length)];
  new Inventory(save).add(id, 1);
  return id;
}
