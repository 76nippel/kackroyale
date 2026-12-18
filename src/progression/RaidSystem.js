// Boss raid rules: every boss on its own, three difficulties, par times, records and first-win rewards.
export const RAID_BOSSES = [
  { id: 'kloschuessel', biome: 'kloake', skin: 'raid_porzellan' },
  { id: 'kloakenkoenig', biome: 'kloake', skin: 'raid_kloake' },
  { id: 'desinfektor', biome: 'gift', skin: 'raid_chlor' },
  { id: 'salmonellen_satan', biome: 'gift', skin: 'raid_seuche' },
  { id: 'lava_darmzerstoerer', biome: 'lava', skin: 'raid_magma' },
  { id: 'puempel', biome: 'daemon', skin: 'raid_gummi' },
  { id: 'haemorrhoiden_colossus', biome: 'daemon', skin: 'raid_entzuendet' },
  { id: 'abortgott', biome: 'galaxie', skin: 'raid_sternenstaub' },
  { id: 'urkacker', biome: 'daemon', skin: 'raid_urkacker', hidden: true }, // appears after all secret rooms
];
export const RAID_DIFFS = {
  normal:   { name: 'Normal',     icon: '🟡', hp: 2.5, dmg: 1.2, par: 120, adds: 28, egg: 'selten', crystals: 2 },
  heroisch: { name: 'Heroisch',   icon: '🔴', hp: 4.0, dmg: 1.6, par: 150, adds: 22, egg: 'episch', crystals: 4 },
  legendaer:{ name: 'Legendär',   icon: '💀', hp: 6.0, dmg: 2.2, par: 180, adds: 16, egg: 'mythisch', crystals: 7 },
};
export const RAID_DIFF_ORDER = Object.keys(RAID_DIFFS);
export const RAID_MIN_LEVEL = 3; // player level

const k = (boss, diff) => `${boss}:${diff}`;
export const raidUnlocked = (save, boss, diff) => diff === 'normal' || !!save.raid.wins[k(boss, RAID_DIFF_ORDER[RAID_DIFF_ORDER.indexOf(diff) - 1])];

// records a raid; returns the reward (same shape as grantReward) and text lines for the result screen
export function recordRaid(save, { boss, diff, won, time, day }) {
  const r = save.raid;
  const key = k(boss, diff);
  r.attempts[key] = (r.attempts[key] || 0) + 1;
  if (!won) return { reward: null, lines: [`Raid verloren nach ${time} s.`] };
  const D = RAID_DIFFS[diff];
  const first = !r.wins[key];
  r.wins[key] = (r.wins[key] || 0) + 1;
  const prev = r.best[key];
  if (!prev || time < prev) r.best[key] = time;
  save.stats.raidWins = (save.stats.raidWins || 0) + 1;
  const reward = { coins: Math.round(150 * D.hp), eggs: { [D.egg]: 1 }, items: { entwicklungskern: diff === 'normal' ? 0 : 1, [MUTAGEN_BY_BOSS[boss] || 'mutagen_giftig']: 1 } };
  if (!reward.items.entwicklungskern) delete reward.items.entwicklungskern;
  const lines = [`Raid gewonnen in ${time} s${prev ? ` (Bestzeit ${Math.min(prev, time)} s)` : ' – erste Bestzeit!'}`];
  // crystals once per boss per day, so raids can't be farmed for premium currency
  if (r.crystalDay[boss] !== day) { r.crystalDay[boss] = day; reward.crystals = D.crystals; } else lines.push('Kristalle gibt es pro Boss nur einmal am Tag.');
  if (time <= D.par) { reward.coins += Math.round(100 * D.hp); lines.push(`⏱️ Zeit-Herausforderung geschafft (unter ${D.par} s): Bonus-Kackcoins!`); }
  const B = RAID_BOSSES.find((b) => b.id === boss);
  if (first && diff !== 'normal' && B) { reward.skin = B.skin; lines.push('Exklusiver Raid-Skin freigeschaltet!'); }
  return { reward, lines, first };
}

export const MUTAGEN_BY_BOSS = {
  kloschuessel: 'mutagen_schleim', kloakenkoenig: 'mutagen_schleim', desinfektor: 'mutagen_eis', salmonellen_satan: 'mutagen_giftig',
  lava_darmzerstoerer: 'mutagen_feuer', urkacker: 'mutagen_radioaktiv', puempel: 'mutagen_elektrisch', haemorrhoiden_colossus: 'mutagen_daemonisch', abortgott: 'mutagen_kosmisch',
};
