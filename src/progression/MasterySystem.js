// Long-term progress: mastery tracks (arena, production, fusion, dungeon, boss), creature mastery stars,
// titles, trophies and prestige. Prestige only resets the player level – never creatures, items or currencies.
import { grantReward } from '../systems/ProgressionSystem.js';

const LEVELS = [10, 40, 100, 220, 450, 800, 1300, 2000, 3000, 4500];
export const MASTERY_MAX = LEVELS.length;

export const TRACKS = {
  arena:      { name: 'Arena-Meisterschaft', icon: '⚔️', value: (s) => s.stats.kills, unit: 'Gegner besiegt', scale: 5, titles: { 3: 'Kanal-Kämpfer', 6: 'Arena-Schrecken', 10: 'Herrscher der Kanalisation' } },
  produktion: { name: 'Produktions-Meisterschaft', icon: '🚽', value: (s) => s.stats.produced + (s.stats.eggsHatched || 0), unit: 'Kreaturen produziert oder geschlüpft', scale: 0.2, titles: { 3: 'Fleißiger Drücker', 6: 'Meisterproduzent', 10: 'Großer Ausscheider' } },
  fusion:     { name: 'Fusions-Meisterschaft', icon: '⚛️', value: (s) => s.stats.fusions, unit: 'Fusionen', scale: 0.15, titles: { 3: 'Laborratte', 6: 'Fusions-Genie', 10: 'Herr der Chimären' } },
  dungeon:    { name: 'Dungeon-Meisterschaft', icon: '🕳️', value: (s) => s.dungeon.rooms, unit: 'Dungeon-Räume geschafft', scale: 0.5, titles: { 3: 'Tunnelgräber', 6: 'Tiefenforscher', 10: 'Bezwinger der Tiefe' } },
  boss:       { name: 'Boss-Meisterschaft', icon: '👑', value: (s) => s.stats.bossKills + (s.stats.raidWins || 0) * 2, unit: 'Boss-Siege (Raid zählt doppelt)', scale: 0.1, titles: { 3: 'Bossjäger', 6: 'Raid-Veteran', 10: 'Göttertöter' } },
};

// thresholds scaled per track so slow tracks (fusions) don't need thousands of actions
export const threshold = (track, lvl) => Math.max(1, Math.round(LEVELS[lvl - 1] * TRACKS[track].scale));
export function masteryLevel(save, track) {
  const v = TRACKS[track].value(save) || 0;
  let l = 0;
  while (l < MASTERY_MAX && v >= threshold(track, l + 1)) l++;
  return l;
}
export const levelReward = (lvl) => (lvl % 5 === 0 ? { crystals: lvl / 5 * 3 } : { coins: 100 * lvl });

// grants rewards for new levels (called on every save); returns [{ track, level, text }]
export function checkMastery(save) {
  const out = [];
  for (const t of Object.keys(TRACKS)) {
    const now = masteryLevel(save, t);
    const had = save.mastery.levels[t] || 0;
    for (let l = had + 1; l <= now; l++) out.push({ track: t, level: l, text: grantReward(save, levelReward(l)), title: TRACKS[t].titles[l] || null });
    save.mastery.levels[t] = Math.max(had, now);
  }
  return out;
}

export function unlockedTitles(save) {
  const list = [];
  for (const [t, T] of Object.entries(TRACKS)) for (const [l, name] of Object.entries(T.titles)) if ((save.mastery.levels[t] || 0) >= +l) list.push(name);
  if (save.prestige > 0) list.push(`Prestige ${'★'.repeat(Math.min(5, save.prestige))}`);
  return list;
}
// trophies: a track on max level, plus prestige
export function trophies(save) {
  return Object.entries(TRACKS).filter(([t]) => (save.mastery.levels[t] || 0) >= MASTERY_MAX).map(([, T]) => `🏆 ${T.name}`);
}

// creature mastery: stars from kills with that creature, +2 % attack each, 5 stars = golden aura in the arena
const STARS = [25, 100, 300, 800, 2000];
export const creatureStars = (c) => STARS.filter((k) => (c.kills || 0) >= k).length;
export const nextStar = (c) => STARS.find((k) => (c.kills || 0) < k) || null;

// ---------- prestige ----------
export const PRESTIGE_LEVEL = 30;
export const PRESTIGE_MAX = 10;
export const PRESTIGE_WORD = 'PRESTIGE';
export const prestigeBonus = (save) => 1 + Math.min(PRESTIGE_MAX, save.prestige || 0) * 0.05; // coins and XP
export function canPrestige(save) {
  if (save.prestige >= PRESTIGE_MAX) return 'Maximales Prestige erreicht.';
  if (save.player.level < PRESTIGE_LEVEL) return `Ab Spielerlevel ${PRESTIGE_LEVEL}.`;
  return null;
}
// typed confirmation required; only player level and XP are reset
export function doPrestige(save, typed) {
  const err = canPrestige(save);
  if (err) return err;
  if (String(typed).trim().toUpperCase() !== PRESTIGE_WORD) return `Zur Bestätigung „${PRESTIGE_WORD}“ eintippen.`;
  save.prestige = (save.prestige || 0) + 1;
  save.player.level = 1;
  save.player.xp = 0;
  grantReward(save, { crystals: 10 });
  return null;
}
