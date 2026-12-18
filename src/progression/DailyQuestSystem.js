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
  { id: 'd_produce5', stat: 'produced', target: 5, text: 'Produziere 5 Kreaturen', reward: { coins: 120, items: { dosenbohnen: 3 } } },
  { id: 'd_wins', stat: 'arenaWins', target: 3, text: 'Gewinne 3 Arenakämpfe', reward: { coins: 130, crystals: 1 } },
  { id: 'd_hatch', stat: 'eggsHatched', target: 1, text: 'Brüte ein Ei aus', reward: { coins: 90, items: { kack_protein: 1 } } },
  { id: 'd_mutate', stat: 'mutationsApplied', target: 1, text: 'Gib einer Kreatur eine Mutation', reward: { coins: 100, crystals: 1 } },
  { id: 'd_train', stat: 'trainings', target: 1, text: 'Trainiere eine Kreatur', reward: { coins: 80, items: { kack_protein: 1 } } },
  { id: 'd_dungeon', stat: 'dungeonClears', target: 1, text: 'Gewinne einen Dungeon', reward: { coins: 150, items: { entwicklungskern: 1 } } },
];

export const WEEKLY_POOL = [
  { id: 'w_kills', stat: 'kills', target: 400, text: 'Besiege 400 Gegner', reward: { coins: 500, crystals: 3 } },
  { id: 'w_boss', stat: 'bossKills', target: 5, text: 'Besiege 5 Bosse', reward: { crystals: 5, items: { evolutionsstein: 1 } } },
  { id: 'w_fuse', stat: 'fusions', target: 6, text: 'Führe 6 Fusionen durch', reward: { crystals: 4, items: { kosmischer_kristall: 1 } } },
  { id: 'w_runs', stat: 'runs', target: 12, text: 'Spiele 12 Arena-Runden', reward: { coins: 400, crystals: 2 } },
  { id: 'w_produce', stat: 'produced', target: 8, text: 'Produziere 8 Kackwürste', reward: { coins: 300, items: { rohes_huhn: 2 } } },
  { id: 'w_elite', stat: 'eliteKills', target: 12, text: 'Besiege 12 Elite-Gegner', reward: { crystals: 6 } },
  { id: 'w_events', stat: 'eventsSeen', target: 10, text: 'Erlebe 10 Arena-Events', reward: { coins: 350, items: { goldener_schleim: 1 } } },
  { id: 'w_raid', stat: 'raidWins', target: 2, text: 'Besiege 2 Raid-Bosse', reward: { crystals: 6, items: { entwicklungskern: 1 } } },
  { id: 'w_dungeon', stat: 'dungeonClears', target: 3, text: 'Gewinne 3 Dungeons', reward: { coins: 450, eggs: { selten: 1 } } },
  { id: 'w_hatch', stat: 'eggsHatched', target: 3, text: 'Brüte 3 Eier aus', reward: { crystals: 4, items: { turbo_pflaume: 1 } } },
  { id: 'w_train', stat: 'trainings', target: 5, text: 'Trainiere 5-mal', reward: { coins: 300, items: { kack_protein: 2 } } },
];

// rewards for finishing a whole set (all daily / all weekly quests)
export const SET_BONUS = {
  daily: { text: 'Alle Tagesaufgaben erledigt', reward: { coins: 150, crystals: 2 } },
  weekly: { text: 'Alle Wochenaufgaben erledigt', reward: { crystals: 6, eggs: { selten: 1 } } },
};

// special events rotate every 14 days; each has 3 quests and a set reward
export const EVENT_DAYS = 14;
const EQ = (id, stat, target, text, reward) => ({ id, stat, target, text, reward });
export const EVENTS = [
  { id: 'festival', name: 'Kanal-Festival', icon: '🎉', bonus: { eggs: { episch: 1 }, crystals: 5 }, quests: [
    EQ('e_fest_prod', 'produced', 6, 'Produziere 6 Kreaturen', { coins: 200 }),
    EQ('e_fest_win', 'arenaWins', 4, 'Gewinne 4 Arenakämpfe', { crystals: 2 }),
    EQ('e_fest_hatch', 'eggsHatched', 2, 'Brüte 2 Eier aus', { coins: 200, items: { kack_protein: 1 } }) ] },
  { id: 'mutanten', name: 'Woche der Mutanten', icon: '🧬', bonus: { items: { mutagen_kosmisch: 1 }, crystals: 4 }, quests: [
    EQ('e_mut_mut', 'mutationsApplied', 3, 'Gib 3 Mutationen', { crystals: 2 }),
    EQ('e_mut_fuse', 'fusions', 3, 'Führe 3 Fusionen durch', { items: { fusionskern: 2 } }),
    EQ('e_mut_evo', 'evolutions', 2, 'Entwickle 2 Kreaturen', { coins: 250 }) ] },
  { id: 'invasion', name: 'Unterwelt-Invasion', icon: '🕳️', bonus: { eggs: { episch: 1 }, items: { entwicklungskern: 2 } }, quests: [
    EQ('e_inv_dun', 'dungeonClears', 3, 'Gewinne 3 Dungeons', { coins: 300 }),
    EQ('e_inv_raid', 'raidWins', 1, 'Besiege einen Raid-Boss', { crystals: 3 }),
    EQ('e_inv_elite', 'eliteKills', 15, 'Besiege 15 Elite-Gegner', { items: { entwicklungskern: 1 } }) ] },
  { id: 'trainingslager', name: 'Trainingslager', icon: '🏋️', bonus: { items: { turbo_pflaume: 2 }, crystals: 4 }, quests: [
    EQ('e_tl_train', 'trainings', 5, 'Trainiere 5-mal', { items: { kack_protein: 2 } }),
    EQ('e_tl_skill', 'skillsLearned', 3, 'Lerne 3 Fähigkeiten', { crystals: 2 }),
    EQ('e_tl_kills', 'kills', 300, 'Besiege 300 Gegner', { coins: 300 }) ] },
];
export const eventIndex = (now = Date.now()) => Math.floor(dayIndex(now) / EVENT_DAYS);
export const currentEvent = (now = Date.now()) => EVENTS[eventIndex(now) % EVENTS.length];
export const eventEnds = (now = Date.now()) => (eventIndex(now) + 1) * EVENT_DAYS * DAY + new Date(now).getTimezoneOffset() * 60000;

// quest chains: steps one after another, each counted from when the step started; the last step pays most
export const CHAINS = [
  { id: 'aufstieg', name: 'Aufstieg des Kackers', icon: '💩', steps: [
    EQ('c_auf_1', 'produced', 3, 'Produziere 3 Kreaturen', { coins: 100 }),
    EQ('c_auf_2', 'arenaWins', 3, 'Gewinne 3 Arenakämpfe', { coins: 150 }),
    EQ('c_auf_3', 'fusions', 1, 'Fusioniere zwei Kreaturen', { crystals: 2 }),
    EQ('c_auf_4', 'bossKills', 1, 'Besiege einen Boss', { crystals: 8, eggs: { selten: 1 } }) ] },
  { id: 'labor', name: 'Der verrückte Laborant', icon: '🧪', steps: [
    EQ('c_lab_1', 'mutationsApplied', 1, 'Gib einer Kreatur eine Mutation', { coins: 120 }),
    EQ('c_lab_2', 'evolutions', 1, 'Entwickle eine Kreatur', { coins: 150 }),
    EQ('c_lab_3', 'trainings', 2, 'Trainiere 2-mal', { items: { kack_protein: 1 } }),
    EQ('c_lab_4', 'skillsLearned', 2, 'Lerne 2 Fähigkeiten', { items: { entwicklungskern: 2 }, crystals: 4 }) ] },
  { id: 'tiefe', name: 'Ruf der Tiefe', icon: '🕳️', steps: [
    EQ('c_tie_1', 'dungeonClears', 1, 'Gewinne einen Dungeon', { coins: 150 }),
    EQ('c_tie_2', 'eggsHatched', 1, 'Brüte ein Ei aus', { coins: 150 }),
    EQ('c_tie_3', 'raidWins', 1, 'Besiege einen Raid-Boss', { crystals: 3 }),
    EQ('c_tie_4', 'dungeonClears', 3, 'Gewinne noch 3 Dungeons', { eggs: { mythisch: 1 } }) ] },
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
  const e = eventIndex(now);
  if (q.event.id !== e) {
    q.event = { id: e, list: currentEvent(now).quests.map(make), bonus: false };
    changed = true;
  }
  for (const ch of CHAINS) {
    if (!q.chains[ch.id]) { q.chains[ch.id] = { step: 0, base: save.stats[ch.steps[0].stat] || 0 }; changed = true; }
  }
  return changed;
}

const ALL_DEFS = [...DAILY_POOL, ...WEEKLY_POOL, ...EVENTS.flatMap((e) => e.quests)];
export function questDef(id) {
  return ALL_DEFS.find((q) => q.id === id) || null;
}
const allQuests = (save) => [...save.quests.daily, ...save.quests.weekly, ...save.quests.event.list];

export function questProgress(save, q) {
  const def = questDef(q.id);
  if (!def) return { def: null, value: 0, done: false };
  const value = Math.max(0, Math.min(def.target, (save.stats[def.stat] || 0) - q.base));
  return { def, value, done: value >= def.target };
}

export function claimQuest(save, id) {
  const q = allQuests(save).find((x) => x.id === id);
  if (!q) return { ok: false, reason: 'Aufgabe nicht gefunden.' };
  if (q.claimed) return { ok: false, reason: 'Schon abgeholt.' };
  const p = questProgress(save, q);
  if (!p.done) return { ok: false, reason: 'Noch nicht erledigt.' };
  q.claimed = true;
  save.stats.questsDone++;
  return { ok: true, text: grantReward(save, p.def.reward) };
}

// set bonus: 'daily' | 'weekly' | 'event'
export function setState(save, kind) {
  const q = save.quests;
  const list = kind === 'daily' ? q.daily : kind === 'weekly' ? q.weekly : q.event.list;
  const claimed = kind === 'daily' ? q.dailyBonus === q.day : kind === 'weekly' ? q.weeklyBonus === q.week : q.event.bonus;
  const reward = kind === 'event' ? EVENTS[q.event.id % EVENTS.length]?.bonus : SET_BONUS[kind].reward;
  return { done: list.length > 0 && list.every((x) => x.claimed), claimed, reward, count: list.filter((x) => x.claimed).length, total: list.length };
}

export function claimSet(save, kind) {
  const st = setState(save, kind);
  if (st.claimed) return { ok: false, reason: 'Set-Bonus schon abgeholt.' };
  if (!st.done) return { ok: false, reason: 'Erst alle Aufgaben des Sets abholen.' };
  const q = save.quests;
  if (kind === 'daily') q.dailyBonus = q.day; else if (kind === 'weekly') q.weeklyBonus = q.week; else q.event.bonus = true;
  return { ok: true, text: grantReward(save, st.reward) };
}

export function chainState(save, ch) {
  const st = save.quests.chains[ch.id] || { step: 0, base: 0 };
  const def = ch.steps[st.step] || null;
  if (!def) return { finished: true, step: ch.steps.length, def: null, value: 0, done: false };
  const value = Math.max(0, Math.min(def.target, (save.stats[def.stat] || 0) - st.base));
  return { finished: false, step: st.step, def, value, done: value >= def.target };
}

export function claimChain(save, chainId) {
  const ch = CHAINS.find((c) => c.id === chainId);
  if (!ch) return { ok: false, reason: 'Questreihe nicht gefunden.' };
  const s = chainState(save, ch);
  if (s.finished) return { ok: false, reason: 'Questreihe schon abgeschlossen.' };
  if (!s.done) return { ok: false, reason: 'Schritt noch nicht erledigt.' };
  const next = ch.steps[s.step + 1];
  save.quests.chains[ch.id] = { step: s.step + 1, base: next ? save.stats[next.stat] || 0 : 0 };
  save.stats.questsDone++;
  return { ok: true, text: grantReward(save, s.def.reward), last: !next };
}

export const claimableCount = (save) => allQuests(save).filter((q) => !q.claimed && questProgress(save, q).done).length
  + ['daily', 'weekly', 'event'].filter((k) => { const s = setState(save, k); return s.done && !s.claimed; }).length
  + CHAINS.filter((ch) => chainState(save, ch).done).length;
