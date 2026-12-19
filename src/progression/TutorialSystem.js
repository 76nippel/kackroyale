// 10-step tutorial. A step only counts when the player really used the feature: counters must grow
// past the value they had when the tutorial (re)started, tab steps need a real visit/action flag.
import { grantReward } from '../systems/ProgressionSystem.js';

const stat = (k) => (s) => s.stats[k] || 0;
export const TUTORIAL_STEPS = [
  { id: 'produce', title: 'Erste Produktion', text: 'Lege Essen in die Futterplätze und drücke PRODUZIEREN.', tab: 'fuettern', count: stat('produced') },
  { id: 'creature', title: 'Erste Kreatur', text: 'Öffne die Kollektion und sieh dir deine Kackwurst an.', tab: 'kollektion', flag: 'tab_kollektion', need: (s) => s.creatures.length > 0 },
  { id: 'kackdex', title: 'Kackdex', text: 'Öffne den Kackdex und schau, welche Arten es gibt.', tab: 'kackdex', flag: 'tab_kackdex' },
  { id: 'arena', title: 'Erste Arena', text: 'Gehe zu Kämpfen → Arena und kämpfe eine Runde.', tab: 'arena', count: stat('runs') },
  { id: 'inventory', title: 'Inventar', text: 'Öffne das Inventar und klicke einen Gegenstand an.', tab: 'inventar', flag: 'inventar' },
  { id: 'training', title: 'Training', text: 'Schicke eine Kreatur ins Training und hole sie danach ab.', tab: 'training', count: stat('trainings') },
  { id: 'fusion', title: 'Fusion', text: 'Verschmelze im Fusionslabor zwei Kreaturen.', tab: 'fusion', count: stat('fusions') },
  { id: 'mutation', title: 'Mutationslabor', text: 'Gib einer Kreatur im Evolutionslabor ein Mutagen oder entwickle sie.', tab: 'labor', count: (s) => (s.stats.mutationsApplied || 0) + s.stats.evolutions },
  { id: 'eggs', title: 'Eier und Brutstation', text: 'Lege ein Ei in die Brutstation und brüte es aus.', tab: 'brut', count: stat('eggsHatched') },
  { id: 'modes', title: 'Dungeon und Boss-Raid', text: 'Wage dich in einen Dungeon und kämpfe in einem Boss-Raid.', tab: 'dungeon', count: (s) => Math.min(s.dungeon.runs || 0, Object.values(s.raid.attempts || {}).reduce((a, b) => a + (+b || 0), 0)) },
];
export const STEP_REWARD = { coins: 50 };
export const FINAL_REWARD = { crystals: 5, eggs: { selten: 1 } };

const baseOf = (save) => Object.fromEntries(TUTORIAL_STEPS.filter((st) => st.count).map((st) => [st.id, st.count(save)]));

export function stepDone(save, st) {
  const t = save.tutorial;
  if (t.done[st.id]) return true;
  if (st.need && !st.need(save)) return false;
  if (st.flag) return !!t.flags[st.flag];
  return st.count(save) > (t.base[st.id] ?? 0);
}

// (re)start: counts from now, visits must happen again
export function startTutorial(save) {
  save.tutorial = { ...save.tutorial, active: true, skipped: false, base: baseOf(save), flags: {}, done: {}, started: true };
}
export function skipTutorial(save) {
  save.tutorial.active = false;
  save.tutorial.skipped = true;
}
export function tutorialFlag(save, flag) {
  if (!save.tutorial.active || save.tutorial.flags[flag]) return false;
  save.tutorial.flags[flag] = true;
  return true;
}

export const currentStep = (save) => (save.tutorial.active ? TUTORIAL_STEPS.find((st) => !save.tutorial.done[st.id]) || null : null);

// marks new finished steps; rewards only once per step ever (restarting cannot be farmed)
export function checkTutorial(save) {
  const t = save.tutorial;
  if (!t.active) return [];
  const out = [];
  for (const st of TUTORIAL_STEPS) {
    if (t.done[st.id] || !stepDone(save, st)) continue;
    t.done[st.id] = true;
    const text = t.rewarded[st.id] ? '' : grantReward(save, STEP_REWARD);
    t.rewarded[st.id] = true;
    out.push({ step: st, text });
  }
  if (TUTORIAL_STEPS.every((st) => t.done[st.id])) {
    t.active = false;
    const text = t.rewarded.final ? '' : grantReward(save, FINAL_REWARD);
    t.rewarded.final = true;
    out.push({ final: true, text });
  }
  return out;
}
