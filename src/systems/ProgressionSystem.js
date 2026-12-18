// Upgrades (bought with Klopapier), achievements and highscores.
import { dexProgress } from '../creatures/Kackdex.js';
import { BASE_SLOTS } from '../lobby/FeedingSystem.js';

export const CURRENCY = { name: 'Klopapier', icon: '🧻' };

export const UPGRADES = {
  darm:    { name: 'Darm-Kapazität', icon: '🫃', desc: '+1 Futterplatz bei der Produktion', max: 4, cost: (l) => 60 + l * 90 },
  ruestung:{ name: 'Porzellan-Panzer', icon: '🛡️', desc: '+8% Lebenspunkte in der Arena', max: 10, cost: (l) => 30 + l * 35 },
  kraft:   { name: 'Brutalo-Training', icon: '💪', desc: '+7% Angriffsschaden', max: 10, cost: (l) => 30 + l * 35 },
  furz:    { name: 'Turbo-Bohnen', icon: '💨', desc: '+8% Furz-Sprungkraft, schnellere Spezialfähigkeit', max: 6, cost: (l) => 40 + l * 40 },
  magnet:  { name: 'Klo-Magnet', icon: '🧲', desc: '+25% Sammelradius', max: 6, cost: (l) => 25 + l * 30 },
  glueck:  { name: 'Glücks-Pümpel', icon: '🍀', desc: 'Seltenere Beute', max: 8, cost: (l) => 50 + l * 55 },
  ausdauer:{ name: 'Sprint-Darm', icon: '🏃', desc: '+15% Ausdauer', max: 5, cost: (l) => 25 + l * 25 },
};

export function upgradeLevel(save, id) {
  return save.upgrades[id] || 0;
}

export function buyUpgrade(save, id) {
  const u = UPGRADES[id];
  if (!u) return { ok: false, reason: 'Unbekannt.' };
  const lvl = upgradeLevel(save, id);
  if (lvl >= u.max) return { ok: false, reason: 'Maximal ausgebaut.' };
  const cost = u.cost(lvl);
  if (save.currency < cost) return { ok: false, reason: `Benötigt ${cost} ${CURRENCY.name}.` };
  save.currency -= cost;
  save.upgrades[id] = lvl + 1;
  return { ok: true, level: lvl + 1 };
}

export function feedSlots(save) {
  return BASE_SLOTS + upgradeLevel(save, 'darm');
}

// multipliers used by the arena
export function arenaModifiers(save) {
  return {
    hp: 1 + 0.08 * upgradeLevel(save, 'ruestung'),
    atk: 1 + 0.07 * upgradeLevel(save, 'kraft'),
    jump: 1 + 0.08 * upgradeLevel(save, 'furz'),
    cooldown: 1 - 0.06 * upgradeLevel(save, 'furz'),
    magnet: 1 + 0.25 * upgradeLevel(save, 'magnet'),
    luck: 0.12 * upgradeLevel(save, 'glueck'),
    stamina: 1 + 0.15 * upgradeLevel(save, 'ausdauer'),
  };
}

export const ACHIEVEMENTS = [
  { id: 'erster_haufen', name: 'Der erste Haufen', desc: 'Produziere deine erste Kackwurst.', check: (s) => s.stats.produced >= 1 },
  { id: 'fliessband', name: 'Fließbandarbeiter', desc: 'Produziere 10 Kackwürste.', check: (s) => s.stats.produced >= 10 },
  { id: 'erste_runde', name: 'Arena-Debüt', desc: 'Beende eine Arena-Runde.', check: (s) => s.stats.runs >= 1 },
  { id: 'kammerjaeger', name: 'Kammerjäger', desc: 'Besiege insgesamt 100 Gegner.', check: (s) => s.stats.kills >= 100 },
  { id: 'massaker', name: 'Hygienekatastrophe', desc: 'Besiege insgesamt 1000 Gegner.', check: (s) => s.stats.kills >= 1000 },
  { id: 'bossbezwinger', name: 'Bossbezwinger', desc: 'Besiege einen Boss.', check: (s) => s.stats.bossKills >= 1 },
  { id: 'welle10', name: 'Welle reiten', desc: 'Erreiche Welle 10.', check: (s) => s.stats.bestWave >= 10 },
  { id: 'welle20', name: 'Unverwüstlich', desc: 'Erreiche Welle 20.', check: (s) => s.stats.bestWave >= 20 },
  { id: 'evolution', name: 'Darwin wäre stolz', desc: 'Entwickle eine Kreatur.', check: (s) => s.stats.evolutions >= 1 },
  { id: 'evolution10', name: 'Evolutionsexperte', desc: 'Führe 10 Evolutionen durch.', check: (s) => s.stats.evolutions >= 10 },
  { id: 'fusion', name: 'Frankenkack', desc: 'Fusioniere zwei Kreaturen.', check: (s) => s.stats.fusions >= 1 },
  { id: 'geheimraum', name: 'Geheimniskrämer', desc: 'Finde einen Geheimraum.', check: (s) => s.stats.secretsFound >= 1 },
  { id: 'sammler', name: 'Messie', desc: 'Sammle 200 Gegenstände.', check: (s) => s.stats.itemsCollected >= 200 },
  { id: 'dex25', name: 'Kackologe', desc: 'Entdecke 25% des Kackdex.', check: (s) => dexProgress(s).percent >= 25 },
  { id: 'dex50', name: 'Professor Plumps', desc: 'Entdecke 50% des Kackdex.', check: (s) => dexProgress(s).percent >= 50 },
  { id: 'dex100', name: 'THE LAST SHIT', desc: 'Entdecke alle Kreaturen.', check: (s) => dexProgress(s).percent >= 100 },
  { id: 'reich', name: 'Klopapier-Millionär', desc: 'Besitze 1000 Klopapier.', check: (s) => s.currency >= 1000 },
  { id: 'mutant', name: 'Mutantenzucht', desc: 'Entdecke 5 verschiedene Mutationen.', check: (s) => s.kackdex.mutationsSeen.length >= 5 },
];

// Unlocks newly satisfied achievements, returns them.
export function checkAchievements(save) {
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id]) continue;
    if (a.check(save)) {
      save.achievements[a.id] = Date.now();
      unlocked.push(a);
    }
  }
  return unlocked;
}

// Inserts a run result; returns its rank (1-based) or 0 if not in top 10.
export function recordHighscore(save, entry) {
  const row = { ...entry, date: Date.now() };
  save.highscores.push(row);
  save.highscores.sort((a, b) => b.score - a.score);
  save.highscores = save.highscores.slice(0, 10);
  return save.highscores.indexOf(row) + 1;
}
