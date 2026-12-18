// Training centre: four stations raise one stat each and give XP. Trainings run in real time;
// a creature in training can't fight or be fused until it is collected.
import { getSpecies, rarityTier } from '../creatures/CreatureDatabase.js';
import { addXp } from '../creatures/Creature.js';

export const STATIONS = {
  atk: { name: 'Pümpel-Hantelbank', icon: '🏋️', stat: 'Angriff', anim: 'lift', desc: 'Stemmt rostige Pümpel-Hanteln.' },
  hp:  { name: 'Ballaststoff-Fitness', icon: '❤️', stat: 'Leben', anim: 'pulse', desc: 'Kreislauftraining mit Kleiebrot.' },
  spd: { name: 'Klopapier-Laufband', icon: '🏃', stat: 'Tempo', anim: 'run', desc: 'Rennt einer Rolle hinterher.' },
  def: { name: 'Porzellan-Panzerwand', icon: '🛡️', stat: 'Verteidigung', anim: 'block', desc: 'Lässt sich mit Seife bewerfen.' },
};

// three intensities: real-time duration in seconds, cost, gains
export const MODES = {
  kurz:     { name: 'Kurz', secs: 60, coins: 40, crystals: 0, points: 1, xp: 60 },
  normal:   { name: 'Normal', secs: 300, coins: 120, crystals: 0, points: 3, xp: 220 },
  intensiv: { name: 'Intensiv', secs: 1200, coins: 300, crystals: 1, points: 7, xp: 700 },
};

export const MAX_POINTS = 40; // per stat, so training never replaces levels, fusion and mutations
export const TRAINING_SLOTS = 2;
export const trainingSlots = (save) => TRAINING_SLOTS + (save.base?.buildings?.includes('training') ? 1 : 0);

// rarer creatures learn a bit faster
const TIER_BONUS = { common: 1, uncommon: 1, rare: 1.05, epic: 1.1, legendary: 1.2, mythical: 1.25, divine: 1.3, secret: 1.35 };
export const trainingBonus = (c) => TIER_BONUS[rarityTier(getSpecies(c.speciesId) || getSpecies('mini_kack'))] || 1;

export const inTraining = (save, uid) => save.training.slots.some((t) => t.uid === uid);

export function canTrain(save, c, station, mode) {
  const m = MODES[mode];
  if (!STATIONS[station] || !m) return 'Unbekanntes Training';
  if (inTraining(save, c.uid)) return 'Trainiert bereits';
  if (save.training.slots.length >= trainingSlots(save)) return 'Alle Trainingsplätze belegt';
  if ((c.train?.[station] || 0) >= MAX_POINTS) return `${STATIONS[station].stat} ist ausgereizt`;
  if (save.currency < m.coins) return 'Zu wenig Kackcoins';
  if (save.crystals < m.crystals) return 'Zu wenig Mutationskristalle';
  return null;
}

export function startTraining(save, c, station, mode, now = Date.now()) {
  const err = canTrain(save, c, station, mode);
  if (err) return err;
  const m = MODES[mode];
  save.currency -= m.coins;
  save.crystals -= m.crystals;
  save.training.slots.push({ uid: c.uid, station, mode, start: now, end: now + m.secs * 1000, boost: 1 });
  return null;
}

// a clock set back never makes progress (end stays in the future)
export const progress = (t, now = Date.now()) => Math.max(0, Math.min(1, (now - t.start) / Math.max(1, t.end - t.start)));
export const isDone = (t, now = Date.now()) => now >= t.end;

// training items: protein doubles the gains of a running training, the plum finishes it at once
export function useTrainingItem(save, inv, t, itemId, now = Date.now()) {
  if (itemId === 'kack_protein') {
    if (t.boost > 1) return 'Schon geboostet';
    if (!inv.remove(itemId, 1)) return 'Kein Kack-Protein';
    t.boost = 2;
    return null;
  }
  if (itemId === 'turbo_pflaume') {
    if (isDone(t, now)) return 'Schon fertig';
    if (!inv.remove(itemId, 1)) return 'Keine Turbo-Pflaume';
    t.end = now;
    return null;
  }
  return 'Unbekanntes Item';
}

// collects a finished training: stat points + XP; returns a summary or null
export function collectTraining(save, t, now = Date.now()) {
  if (!isDone(t, now)) return null;
  save.training.slots = save.training.slots.filter((x) => x !== t);
  const c = save.creatures.find((x) => x.uid === t.uid);
  if (!c) return null;
  const m = MODES[t.mode];
  const mult = trainingBonus(c) * (t.boost || 1);
  c.train ||= { atk: 0, hp: 0, spd: 0, def: 0 };
  const before = c.train[t.station] || 0;
  c.train[t.station] = Math.min(MAX_POINTS, before + Math.round(m.points * mult));
  const ups = addXp(c, Math.round(m.xp * mult));
  save.stats.trainings = (save.stats.trainings || 0) + 1;
  return { c, station: t.station, points: c.train[t.station] - before, xp: Math.round(m.xp * mult), ups };
}
