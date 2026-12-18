// Daily login calendar (7-day cycle) and the lucky wheel.
// Protection against restarts and clock tricks: every claim is tied to the local day index and stored;
// the highest timestamp ever seen is kept, and a clock that runs more than 10 minutes behind it blocks claims.
import { dayIndex } from './DailyQuestSystem.js';
import { grantReward } from '../systems/ProgressionSystem.js';
import { addEgg, EGG_TIERS } from './EggSystem.js';
import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';

export const CLOCK_TOLERANCE = 10 * 60 * 1000;

export const CALENDAR = [
  { label: '100 Kackcoins', reward: { coins: 100 } },
  { label: 'Kanal-Ei', egg: 'normal' },
  { label: '2 Kristalle + Fusionskern', reward: { crystals: 2, items: { fusionskern: 1 } } },
  { label: 'Glücks-Booster (3 Runs) + Kack-Protein', booster: { luck: 3 }, reward: { items: { kack_protein: 1 } } },
  { label: 'Seltenes Ei + Mutagen', egg: 'selten', reward: { items: { mutagen_giftig: 1 } } },
  { label: 'Skin oder Accessoire', cosmetic: true },
  { label: 'Episches Ei + 5 Kristalle', egg: 'episch', reward: { crystals: 5 } },
];
// every 4th completed week, day 7 brings a mythical egg (the "rare creature" jackpot)
export const JACKPOT_EGG = 'mythisch';

// update the clock guard; returns false if the clock was set back
export function clockOk(save, now = Date.now()) {
  const d = save.daily;
  if (now + CLOCK_TOLERANCE < d.maxSeen) return false;
  d.maxSeen = Math.max(d.maxSeen, now);
  return true;
}

export function loginState(save, now = Date.now()) {
  const d = save.daily;
  const today = dayIndex(now);
  const ok = now + CLOCK_TOLERANCE >= d.maxSeen;
  const ready = ok && today > d.lastDay;
  // the streak continues if the last claim was yesterday
  const nextStreak = today === d.lastDay + 1 ? d.streak + 1 : 1;
  const index = ((ready ? nextStreak : d.streak) - 1 + 7) % 7;
  return { ready, clockOk: ok, today, nextStreak, index, jackpot: index === 6 && (ready ? nextStreak : d.streak) % 28 === 0 };
}

function grantEntry(save, entry, jackpot, rng) {
  const parts = [];
  const g = grantReward(save, entry.reward || {});
  if (g) parts.push(g);
  const egg = jackpot ? JACKPOT_EGG : entry.egg;
  if (egg && addEgg(save, egg)) parts.push(`${EGG_TIERS[egg].icon} ${EGG_TIERS[egg].name}`);
  if (entry.booster) for (const [k, n] of Object.entries(entry.booster)) { save.boosters[k] = (save.boosters[k] || 0) + n; parts.push(`Booster ${k} ×${n}`); }
  if (entry.cosmetic) {
    const skins = Object.keys(SKINS).filter((k) => !SKINS[k].exclusive && !save.cosmetics.skins.includes(k));
    const accs = Object.keys(ACCESSORIES).filter((k) => !save.cosmetics.accessories.includes(k));
    const pick = [...skins.map((k) => ['skin', k]), ...accs.map((k) => ['accessory', k])];
    if (pick.length) {
      const [kind, id] = pick[Math.floor(rng() * pick.length)];
      if (kind === 'skin') save.cosmetics.skins.push(id); else save.cosmetics.accessories.push(id);
      parts.push(kind === 'skin' ? `Skin „${SKINS[id].name}“` : `Accessoire ${ACCESSORIES[id].icon} ${ACCESSORIES[id].name}`);
    } else parts.push(grantReward(save, { coins: 300 }));
  }
  return parts.join(' · ');
}

// claims today's login reward once; returns text or an error
export function claimLogin(save, now = Date.now(), rng = Math.random) {
  if (!clockOk(save, now)) return { error: 'Die Systemzeit wurde zurückgestellt. Belohnungen sind gesperrt, bis die Uhr wieder stimmt.' };
  const st = loginState(save, now);
  if (!st.ready) return { error: 'Heute schon abgeholt. Komm morgen wieder!' };
  const d = save.daily;
  d.streak = st.nextStreak;
  d.lastDay = st.today;
  d.total++;
  save.stats.loginDays = (save.stats.loginDays || 0) + 1;
  return { text: grantEntry(save, CALENDAR[st.index], st.jackpot, rng), day: st.index + 1, jackpot: st.jackpot };
}

// ---------- lucky wheel ----------
export const WHEEL_FREE = 1; // free spins per day
export const WHEEL_PAID_MAX = 5; // paid spins per day
export const WHEEL_COST = 150; // Kackcoins per paid spin
// weights: crystals stay rare, so paid spins can't farm premium currency (EV < 1 crystal per 150 coins)
export const WHEEL = [
  { id: 'c50', label: '50 🪙', color: '#8a6a2a', w: 26, reward: { coins: 50 } },
  { id: 'c150', label: '150 🪙', color: '#b08a3a', w: 18, reward: { coins: 150 } },
  { id: 'futter', label: 'Futterpaket', color: '#6a9a3a', w: 16, reward: { items: { normales_essen: 3, dosenbohnen: 2, chili_schote: 1 } } },
  { id: 'kristall', label: '1 💠', color: '#3a8aa8', w: 10, reward: { crystals: 1 } },
  { id: 'ei', label: 'Kanal-Ei', color: '#c8b890', w: 10, egg: 'normal' },
  { id: 'protein', label: 'Kack-Protein', color: '#8a4aa8', w: 8, reward: { items: { kack_protein: 1 } } },
  { id: 'kern', label: 'Fusionskern', color: '#4a6ac8', w: 6, reward: { items: { fusionskern: 1 } } },
  { id: 'c500', label: '500 🪙', color: '#ffb52e', w: 3.5, reward: { coins: 500 }, rare: true },
  { id: 'selten', label: 'Seltenes Ei', color: '#4aa8ff', w: 2, egg: 'selten', rare: true },
  { id: 'jackpot', label: 'JACKPOT', color: '#ff4f6d', w: 0.5, egg: 'episch', reward: { crystals: 3 }, rare: true },
];

export function wheelState(save, now = Date.now()) {
  const d = save.daily;
  const today = dayIndex(now);
  const fresh = d.wheelDay !== today;
  const free = fresh ? WHEEL_FREE : Math.max(0, WHEEL_FREE - d.wheelFree);
  const paid = fresh ? WHEEL_PAID_MAX : Math.max(0, WHEEL_PAID_MAX - d.wheelPaid);
  return { free, paid, today, clockOk: now + CLOCK_TOLERANCE >= d.maxSeen };
}

// spins once; returns { index, text } or { error }
export function spinWheel(save, now = Date.now(), rng = Math.random) {
  if (!clockOk(save, now)) return { error: 'Die Systemzeit wurde zurückgestellt.' };
  const st = wheelState(save, now);
  const d = save.daily;
  if (d.wheelDay !== st.today) { d.wheelDay = st.today; d.wheelFree = 0; d.wheelPaid = 0; }
  if (st.free > 0) d.wheelFree++;
  else if (st.paid > 0) {
    if (save.currency < WHEEL_COST) return { error: `Zu wenig Kackcoins (${WHEEL_COST} nötig).` };
    save.currency -= WHEEL_COST;
    d.wheelPaid++;
  } else return { error: 'Für heute keine Drehungen mehr übrig.' };
  let r = rng() * WHEEL.reduce((a, f) => a + f.w, 0);
  let index = WHEEL.length - 1;
  for (let i = 0; i < WHEEL.length; i++) { r -= WHEEL[i].w; if (r <= 0) { index = i; break; } }
  const f = WHEEL[index];
  save.stats.wheelSpins = (save.stats.wheelSpins || 0) + 1;
  return { index, field: f, text: grantEntry(save, f, false, rng) };
}
