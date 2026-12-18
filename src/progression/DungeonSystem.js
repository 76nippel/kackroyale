// Dungeon mode rules: difficulties, random room plans, chest loot, payout rules, daily/weekly challenges, records.
import { rollLoot, ITEMS } from '../inventory/FoodDatabase.js';
import { BIOMES, BIOME_ORDER } from '../arena/ArenaBiomeDatabase.js';
import { dayIndex, weekIndex } from './DailyQuestSystem.js';

export const DUNGEON_DIFFS = {
  leicht:   { name: 'Leicht',   icon: '🟢', rooms: 5,  hp: 1.0, dmg: 1.0, loot: 1.0 },
  normal:   { name: 'Normal',   icon: '🟡', rooms: 6,  hp: 1.5, dmg: 1.3, loot: 1.6 },
  schwer:   { name: 'Schwer',   icon: '🔴', rooms: 8,  hp: 2.2, dmg: 1.7, loot: 2.4 },
  albtraum: { name: 'Albtraum', icon: '💀', rooms: 10, hp: 3.2, dmg: 2.3, loot: 3.5 },
};
export const DIFF_ORDER = Object.keys(DUNGEON_DIFFS);

export const ROOM_TYPES = {
  kampf:  { name: 'Kampfraum',    icon: '⚔️', desc: 'Eine Horde Kanalbewohner.' },
  falle:  { name: 'Fallenraum',   icon: '⚠️', desc: 'Gefahrenzone und Fallen, weniger Gegner.' },
  elite:  { name: 'Elite-Wache',  icon: '💀', desc: 'Wenige, aber starke Elite-Gegner.' },
  schatz: { name: 'Schatzkammer', icon: '💰', desc: 'Kleine Wache, doppelte Truhe.' },
  event:  { name: 'Ereignisraum', icon: '🎲', desc: 'Ein zufälliges Arena-Ereignis bricht los.' },
  boss:   { name: 'Boss-Kammer',  icon: '👑', desc: 'Der Wächter des Dungeons.' },
};
const ROOM_WEIGHTS = [['kampf', 4], ['falle', 2], ['elite', 2], ['schatz', 1], ['event', 2]];

// the visible rule for defeat, shown before entering
export const DEATH_RULE = 'Wer im Dungeon fällt, behält nur die Hälfte der Kackcoins und Gegenstände aus den Truhen. Eier, Kristalle und Entwicklungs-Kerne aus Truhen gehen verloren. Beute, die du nach einem Raum sicherst, ist sicher.';

export function planRooms(diff, rng = Math.random) {
  const n = DUNGEON_DIFFS[diff].rooms;
  const total = ROOM_WEIGHTS.reduce((a, [, w]) => a + w, 0);
  const rooms = ['kampf'];
  while (rooms.length < n - 1) {
    let r = rng() * total;
    let pick = 'kampf';
    for (const [k, w] of ROOM_WEIGHTS) { r -= w; if (r <= 0) { pick = k; break; } }
    if (pick === 'schatz' && rooms.includes('schatz')) pick = 'kampf';
    rooms.push(pick);
  }
  rooms.push('boss');
  return rooms;
}

// enemies get tougher with depth (room = 0-based index)
export function enemyScale(diff, room, boss = false) {
  const D = DUNGEON_DIFFS[diff];
  return { hp: D.hp * (1 + room * 0.12) * (boss ? 1.6 : 1), dmg: D.dmg * (1 + room * 0.06) };
}

export function dungeonBoss(biomeId, diff) {
  const b = BIOMES[biomeId] || BIOMES.kloake;
  return diff === 'leicht' ? b.extraBosses[0] : b.boss;
}

export function roomEnemyCount(type, room, diff) {
  const base = 5 + room * 2 + DIFF_ORDER.indexOf(diff);
  return { kampf: base, falle: Math.ceil(base * 0.6), elite: 2 + Math.floor(room / 3), schatz: 3, event: base, boss: 2 }[type];
}

const MUTAGENS = Object.keys(ITEMS).filter((id) => id.startsWith('mutagen_'));
const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

// loot of one chest; same shape as grantReward
export function rollChest(diff, room, rng = Math.random, { boss = false, double = false } = {}) {
  const D = DUNGEON_DIFFS[diff];
  const di = DIFF_ORDER.indexOf(diff);
  const loot = { coins: Math.round((40 + room * 25) * D.loot * (0.8 + rng() * 0.4) * (double ? 2 : 1) * (boss ? 3 : 1)), items: {}, eggs: {}, crystals: 0 };
  const minR = room >= 6 ? 'rare' : room >= 3 ? 'uncommon' : 'common';
  const nItems = 1 + (double ? 1 : 0) + (boss ? 2 : 0) + (rng() < 0.4 ? 1 : 0);
  for (let i = 0; i < nItems; i++) add(loot.items, rollLoot(rng, 0.2 + room * 0.05 + di * 0.15, minR));
  if (rng() < 0.2 + di * 0.08 || boss) add(loot.items, MUTAGENS[Math.floor(rng() * MUTAGENS.length)]);
  if (rng() < 0.06 + di * 0.04 || (boss && di >= 2)) add(loot.items, 'entwicklungskern');
  if (boss) {
    add(loot.eggs, ['selten', 'episch', 'episch', 'mythisch'][di]);
    loot.crystals = [1, 2, 4, 6][di];
  } else if (rng() < 0.12 + room * 0.03 + (double ? 0.2 : 0)) {
    add(loot.eggs, room >= 5 && di >= 2 ? 'episch' : room >= 3 || di >= 1 ? 'selten' : 'normal');
  }
  return loot;
}

export function mergeLoot(a, b) {
  const out = { coins: (a.coins || 0) + (b.coins || 0), crystals: (a.crystals || 0) + (b.crystals || 0), items: { ...a.items }, eggs: { ...a.eggs } };
  for (const [k, n] of Object.entries(b.items || {})) add(out.items, k, n);
  for (const [k, n] of Object.entries(b.eggs || {})) add(out.eggs, k, n);
  return out;
}

// what the player keeps: everything when secured/cleared, the death rule otherwise
export function payout(loot, died) {
  if (!died) return loot;
  const items = {};
  for (const [k, n] of Object.entries(loot.items || {})) if (k !== 'entwicklungskern' && Math.floor(n / 2) > 0) items[k] = Math.floor(n / 2);
  return { coins: Math.floor((loot.coins || 0) / 2), crystals: 0, items, eggs: {} };
}

const MODIFIERS = [
  { id: 'horde', name: 'Horde', desc: '+60 % Gegner pro Raum', count: 1.6 },
  { id: 'elite', name: 'Elite-Nest', desc: 'Viel mehr Elite-Gegner', elite: 0.25 },
  { id: 'glas', name: 'Glaskanone', desc: 'Gegner teilen +40 % Schaden aus, haben aber −25 % Leben', hp: 0.75, dmg: 1.4 },
];
export const getModifier = (id) => MODIFIERS.find((m) => m.id === id) || null;

export function dailyChallenge(now = Date.now()) {
  const d = dayIndex(now);
  return { kind: 'daily', key: d, biome: BIOME_ORDER[d % BIOME_ORDER.length], diff: 'normal', mod: MODIFIERS[d % MODIFIERS.length].id, reward: { crystals: 3, eggs: { selten: 1 } } };
}
export function weeklyChallenge(now = Date.now()) {
  const w = weekIndex(now);
  return { kind: 'weekly', key: w, biome: BIOME_ORDER[(w * 3) % BIOME_ORDER.length], diff: 'schwer', mod: MODIFIERS[(w + 1) % MODIFIERS.length].id, reward: { crystals: 6, eggs: { episch: 1 }, items: { entwicklungskern: 1 } } };
}

// stores the run; returns the challenge reward to grant (or null) and whether a difficulty was unlocked
export function recordDungeon(save, { diff, biome, rooms, cleared, died, chests, challenge }) {
  const d = save.dungeon;
  d.runs++;
  d.rooms += rooms;
  d.chests += chests;
  if (died) d.deaths++;
  d.best[diff] = Math.max(d.best[diff] || 0, rooms);
  let unlocked = null;
  let reward = null;
  if (cleared) {
    d.clears[diff] = (d.clears[diff] || 0) + 1;
    d.clears[biome] = (d.clears[biome] || 0) + 1;
    const next = DIFF_ORDER[DIFF_ORDER.indexOf(diff) + 1];
    if (next && !d.unlocked.includes(next)) { d.unlocked.push(next); unlocked = next; }
    if (challenge?.kind === 'daily' && d.dailyDone !== challenge.key) { d.dailyDone = challenge.key; reward = challenge.reward; }
    if (challenge?.kind === 'weekly' && d.weeklyDone !== challenge.key) { d.weeklyDone = challenge.key; reward = challenge.reward; }
  }
  save.stats.dungeonClears = (save.stats.dungeonClears || 0) + (cleared ? 1 : 0);
  return { unlocked, reward };
}
