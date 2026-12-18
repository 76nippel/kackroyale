// Daily and weekly quests. Progress = growth of a stat since the quest was handed out.
import { grantReward } from '../systems/ProgressionSystem.js';

const DAY = 86400000;
export const dayIndex = (now = Date.now()) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / DAY);
export const weekIndex = (now = Date.now()) => Math.floor((dayIndex(now) + 3) / 7); // weeks start on Monday

export const DAILY_POOL = [
  { id: 'd_kills', stat: 'kills', target: 40, text: 'Besiege 40 Gegner', reward: { coins: 80 } },
  { id: 'd_kills2', stat: 'kills', target: 90, text: 'Besiege 90 Gegner', reward: { coins: 140, crystals: 1 } },
  { id: 'd_boss', stat: 'bossKills', target: 1, text: 'Besiege einen Boss', reward: { coins: 120, crystals: 1 } },
  { id: 'd_runs', stat: 'runs', target: 2, text: 'Spiele 2 Arena-Runden', reward: { coins: 70 } },
  { id: 'd_produce', stat: 'produced', target: 2, text: 'Produziere 2 Kackwürste', reward: { coins: 60, items: { normales_essen: 3 } } },
  { id: 'd_fuse', stat: 'fusions', target: 1, text: 'Führe eine Fusion durch', reward: { coins: 90, items: { fusionskern: 1 } } },
  { id: 'd_evolve', stat: 'evolutions', target: 1, text: 'Entwickle eine Kreatur', reward: { coins: 90, items: { darmflora: 2 } } },
  { id: 'd_shop', stat: 'shopBuys', target: 2, text: 'Kaufe 2 Angebote im Shop', reward: { coins: 50 } },
  { id: 'd_items', stat: 'itemsCollected', target: 25, text: 'Sammle 25 Gegenstände in der Arena', reward: { coins: 80 } },
  { id: 'd_elite', stat: 'eliteKills', target: 2, text: 'Besiege 2 Elite-Gegner', reward: { crystals: 2 } },
  { id: 'd_coins', stat: 'coinsEarned', target: 200, text: 'Verdiene 200 Kackcoins', reward: { crystals: 1 } },
];

export const WEEKLY_POOL = [
  { id: 'w_kills', stat: 'kills', target: 400, text: 'Besiege 400 Gegner', reward: { coins: 500, crystals: 3 } },
  { id: 'w_boss', stat: 'bossKills', target: 5, text: 'Besiege 5 Bosse', reward: { crystals: 5, items: { evolutionsstein: 1 } } },
  { id: 'w_fuse', stat: 'fusions', target: 6, text: 'Führe 6 Fusionen durch', reward: { crystals: 4, items: { kosmischer_kristall: 1 } } },
  { id: 'w_runs', stat: 'runs', target: 12, text: 'Spiele 12 Arena-Runden', reward: { coins: 400, crystals: 2 } },
  { id: 'w_produce', stat: 'produced', target: 8, text: 'Produziere 8 Kackwürste', reward: { coins: 300, items: { rohes_huhn: 2 } } },
  { id: 'w_elite', stat: 'eliteKills', target: 12, text: 'Besiege 12 Elite-Gegner', reward: { crystals: 6 } },
  { id: 'w_events', stat: 'eventsSeen', target: 10, text: 'Erlebe 10 Arena-Events', reward: { coins: 350, items: { goldener_schleim: 1 } } },
];

// deterministic shuffle by seed
function seededPick(pool, n, seed) {
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, n);
}

// Hands out new quests when a new day / week started. Returns true if anything changed.
export function refreshQuests(save, now = Date.now()) {
  const q = save.quests;
  const d = dayIndex(now);
  const w = weekIndex(now);
  let changed = false;
  const make = (def) => ({ id: def.id, base: save.stats[def.stat] || 0, claimed: false });
  if (q.day !== d) {
    q.day = d;
    q.daily = seededPick(DAILY_POOL, 3, d).map(make);
    changed = true;
  }
  if (q.week !== w) {
    q.week = w;
    q.weekly = seededPick(WEEKLY_POOL, 2, w + 1000).map(make);
    changed = true;
  }
  return changed;
}

export function questDef(id) {
  return DAILY_POOL.find((q) => q.id === id) || WEEKLY_POOL.find((q) => q.id === id) || null;
}

export function questProgress(save, q) {
  const def = questDef(q.id);
  if (!def) return { def: null, value: 0, done: false };
  const value = Math.max(0, Math.min(def.target, (save.stats[def.stat] || 0) - q.base));
  return { def, value, done: value >= def.target };
}

export function claimQuest(save, id) {
  const q = [...save.quests.daily, ...save.quests.weekly].find((x) => x.id === id);
  if (!q) return { ok: false, reason: 'Aufgabe nicht gefunden.' };
  if (q.claimed) return { ok: false, reason: 'Schon abgeholt.' };
  const p = questProgress(save, q);
  if (!p.done) return { ok: false, reason: 'Noch nicht erledigt.' };
  q.claimed = true;
  save.stats.questsDone++;
  return { ok: true, text: grantReward(save, p.def.reward) };
}

export const claimableCount = (save) => [...save.quests.daily, ...save.quests.weekly].filter((q) => !q.claimed && questProgress(save, q).done).length;
