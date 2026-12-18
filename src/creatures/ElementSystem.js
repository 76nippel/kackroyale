// Element matchups, creature elements, enemy elements and arena-team synergies.
// Balance: the 14 elements sit on a ring; every element beats exactly two others and is beaten by exactly
// two, so no element dominates. Strong hit ×1.4, resisted hit ×0.7.
import { getSpecies, rarityTier } from './CreatureDatabase.js';
import { MUTATIONS } from './MutationSystem.js';
import { ELEMENTS } from '../inventory/FoodDatabase.js';

export const RING = ['wasser', 'feuer', 'eis', 'erde', 'strom', 'schleim', 'gift', 'licht', 'schatten', 'seuche', 'gold', 'daemon', 'kosmos', 'radio'];
export const STRONG = 1.4;
export const WEAK = 0.7;

// element → the two elements it beats (i+1 and i+5 on the ring)
export const BEATS = Object.fromEntries(RING.map((el, i) => [el, [RING[(i + 1) % RING.length], RING[(i + 5) % RING.length]]]));

export function matchup(atk, def) {
  if (!atk || !def || !BEATS[atk] || !BEATS[def]) return 1;
  if (BEATS[atk].includes(def)) return STRONG;
  if (BEATS[def].includes(atk)) return WEAK;
  return 1;
}

// best of the attacker's elements against one defending element
export function attackMult(atkEls, defEl) {
  if (!atkEls?.length) return 1;
  return Math.max(...atkEls.map((a) => matchup(a, defEl)));
}

// the defender picks its best element against the attack (lowest multiplier)
export function defenseMult(atkEl, defEls) {
  if (!atkEl || !defEls?.length) return 1;
  return Math.min(...defEls.map((d) => matchup(atkEl, d)));
}

// Secondary elements some species have by nature (rare ones get unique combinations).
const NATURAL_SECOND = { schleim: 'wasser', daemon: 'schatten', radio: 'seuche', kosmos: 'licht' };
const TIER_ELEMENT = { divine: 'licht', secret: 'schatten' };

// primary element first, then extra ones from nature, rarity and mutations (max 3)
export function creatureElements(c) {
  const sp = getSpecies(c.speciesId);
  if (!sp) return ['erde'];
  const els = [sp.element];
  const tier = rarityTier(sp);
  if (TIER_ELEMENT[tier]) els.push(TIER_ELEMENT[tier]);
  if (NATURAL_SECOND[sp.element] && ['epic', 'legendary', 'mythical', 'divine', 'secret'].includes(tier)) els.push(NATURAL_SECOND[sp.element]);
  for (const m of c.mutations || []) if (MUTATIONS[m]?.element) els.push(MUTATIONS[m].element);
  return [...new Set(els)].slice(0, 3);
}

// Enemies: each biome brings its own element, some enemy types keep their own nature.
export const BIOME_ELEMENT = { kloake: 'wasser', gift: 'seuche', lava: 'feuer', daemon: 'schatten', galaxie: 'kosmos' };
export function enemyElement(def, biomeId, rnd = Math.random) {
  if (def.element) return def.element;
  // the element its weakness beats = its own nature
  const own = def.weak && BEATS[def.weak] ? BEATS[def.weak][0] : null;
  return own && rnd() < 0.5 ? own : BIOME_ELEMENT[biomeId] || 'wasser';
}

// ---------- team synergies ----------
// bonus: atk/hp/spd multipliers, armor (damage taken multiplier)
export const SYNERGIES = [
  { id: 'gleich', name: 'Element-Bund', icon: '🔗', desc: '2+ Kreaturen teilen ein Element: +10 % Angriff', test: (t) => sharedElement(t, 2), bonus: { atk: 1.1 } },
  { id: 'rein', name: 'Reines Team', icon: '💠', desc: 'Alle 3 teilen ein Element: zusätzlich +10 % Leben', test: (t) => t.length === 3 && sharedElement(t, 3), bonus: { hp: 1.1 } },
  { id: 'vielfalt', name: 'Bunte Mischung', icon: '🌈', desc: '3 verschiedene Hauptelemente: −10 % erlittener Schaden', test: (t) => t.length === 3 && new Set(t.map((x) => x.els[0])).size === 3, bonus: { armor: 0.9 } },
  { id: 'kreislauf', name: 'Kreislauf', icon: '♻️', desc: 'Ein Teammitglied schlägt das Element eines anderen: +8 % Tempo', test: (t) => t.some((a) => t.some((b) => a !== b && matchup(a.els[0], b.els[0]) > 1)), bonus: { spd: 1.08 } },
  { id: 'seuchenherd', name: 'Seuchenherd', icon: '🦠', desc: 'Gift/Seuche + Salmonellen-Mutation im Team: +12 % Angriff', test: (t) => t.some((x) => x.els.includes('gift') || x.els.includes('seuche')) && t.some((x) => x.c.mutations.includes('salmonellen')), bonus: { atk: 1.12 } },
  { id: 'feuerwall', name: 'Feuerwall', icon: '🔥', desc: 'Feuer + Hämorrhoiden-Mutation im Team: +12 % Leben', test: (t) => t.some((x) => x.els.includes('feuer')) && t.some((x) => x.c.mutations.includes('haemorrhoiden')), bonus: { hp: 1.12 } },
  { id: 'licht_schatten', name: 'Licht & Schatten', icon: '☯️', desc: 'Licht und Schatten im Team: +15 % Angriff', test: (t) => t.some((x) => x.els.includes('licht')) && t.some((x) => x.els.includes('schatten')), bonus: { atk: 1.15 } },
];

function sharedElement(t, n) {
  const count = {};
  for (const x of t) for (const e of new Set(x.els)) count[e] = (count[e] || 0) + 1;
  return Object.values(count).some((k) => k >= n);
}

export function teamSynergies(creatures) {
  const t = creatures.filter(Boolean).map((c) => ({ c, els: creatureElements(c) }));
  if (t.length < 2) return { list: [], bonus: { atk: 1, hp: 1, spd: 1, armor: 1 } };
  const list = SYNERGIES.filter((s) => s.test(t));
  const bonus = { atk: 1, hp: 1, spd: 1, armor: 1 };
  for (const s of list) for (const [k, v] of Object.entries(s.bonus)) bonus[k] *= v;
  return { list, bonus };
}

// what the team does against a biome's element (for the pre-fight screen)
export function advantageVs(creatures, defEl) {
  return creatures.filter(Boolean).map((c) => ({ c, mult: attackMult(creatureElements(c), defEl), def: defenseMult(defEl, creatureElements(c)) }));
}

export const elName = (k) => ELEMENTS[k]?.name || k;
export const elIcon = (k) => ELEMENTS[k]?.icon || '•';
export const elColor = (k) => ELEMENTS[k]?.color || '#888';
