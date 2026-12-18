// Kackwurst fusion: chances, preview and the actual (atomic) fusion of two creatures.
import { inTraining } from '../progression/TrainingSystem.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { MUTATION_KEYS, MAX_MUTATIONS, findCombo } from '../creatures/MutationSystem.js';
import { createCreature, computeStats, displayName, TRAITS, TRAIT_KEYS } from '../creatures/Creature.js';
import { registerCreature, isDiscovered } from '../creatures/Kackdex.js';
import { generateFusionName } from '../creatures/NameGenerator.js';
import { RARITIES, RARITY_KEYS, ITEMS, rollLoot } from '../inventory/FoodDatabase.js';
import { Inventory } from '../inventory/Inventory.js';
import { upgradeLevel } from '../systems/ProgressionSystem.js';
import { FUSION_TIERS, TIER_ORDER, BONUS_SPLIT, MIN_NORMAL, FUSION_RULES, findRecipe, hybridFor, LEGENDARY_POOL, getTier } from './FusionDatabase.js';

const rank = (sp) => RARITIES[sp.rarity].order * 10 + sp.stage;

export function fusionCost(a, b) {
  return FUSION_RULES.baseCost + FUSION_RULES.costPerLevel * (a.level + b.level);
}

// final chances (percent) after level, crystals, catalysts and upgrades
export function fusionChances(save, a, b, opts = {}) {
  const crystals = Math.max(0, Math.min(FUSION_RULES.maxCrystals, Math.floor(opts.crystals || 0)));
  const catalysts = (opts.catalysts || []).filter((id) => ITEMS[id]?.category === 'fusion');
  const breakdown = [];
  const lvl = Math.min(FUSION_RULES.maxLevelBoost, Math.floor((a.level + b.level) / 10) * FUSION_RULES.levelBoostPer10);
  if (lvl) breakdown.push(['Level der Eltern', lvl]);
  if (crystals) breakdown.push([`${crystals}× Mutationskristall`, crystals * FUSION_RULES.crystalBoost]);
  const up = upgradeLevel(save, 'fusion') * FUSION_RULES.upgradeBoost;
  if (up) breakdown.push(['Fusions-Reaktor', up]);
  let minTier = null;
  for (const id of catalysts) {
    const f = ITEMS[id].fusion || {};
    if (f.boost) breakdown.push([ITEMS[id].name, f.boost]);
    if (f.minTier && (!minTier || TIER_ORDER[f.minTier] > TIER_ORDER[minTier])) minTier = f.minTier;
  }
  const bonus = breakdown.reduce((s, [, v]) => s + v, 0);
  const ch = Object.fromEntries(FUSION_TIERS.map((t) => [t.id, t.chance]));
  const take = Math.min(bonus, ch.normal - MIN_NORMAL);
  ch.normal -= take;
  for (const [id, share] of Object.entries(BONUS_SPLIT)) ch[id] += take * share;
  if (minTier) {
    // everything below the guaranteed tier moves into it
    for (const t of FUSION_TIERS) {
      if (TIER_ORDER[t.id] < TIER_ORDER[minTier]) { ch[minTier] += ch[t.id]; ch[t.id] = 0; }
    }
  }
  const tiers = FUSION_TIERS.map((t) => ({ id: t.id, name: t.name, color: t.color, chance: Math.round(ch[t.id] * 10) / 10 }));
  return { tiers, bonus, breakdown, minTier, crystals, catalysts };
}

export function rollTier(tiers, rng = Math.random) {
  const total = tiers.reduce((s, t) => s + t.chance, 0);
  let r = rng() * total;
  for (const t of tiers) {
    r -= t.chance;
    if (r <= 0 && t.chance > 0) return t.id;
  }
  return [...tiers].reverse().find((t) => t.chance > 0).id;
}

// species the fusion produces for a given tier (legendary picks from the secret pool)
export function outcomeSpecies(save, a, b, tierId, rng = Math.random) {
  const sa = getSpecies(a.speciesId);
  const sb = getSpecies(b.speciesId);
  const recipe = findRecipe(a.speciesId, b.speciesId);
  if (recipe) return { speciesId: recipe.result, how: 'Rezept' };
  const higher = rank(sa) >= rank(sb) ? sa : sb;
  if (tierId === 'normal' || tierId === 'verbessert') return { speciesId: higher.id, how: tierId === 'normal' ? 'Stärkere Elternart' : 'Stärkere Variante' };
  if (tierId === 'legendaer') {
    const pool = LEGENDARY_POOL.filter((id) => id !== a.speciesId && id !== b.speciesId);
    const fresh = pool.filter((id) => !isDiscovered(save, id));
    const from = fresh.length ? fresh : pool;
    return { speciesId: from[Math.floor(rng() * from.length) % from.length], how: 'Geheime Kreatur' };
  }
  const hybrid = sa.element !== sb.element ? hybridFor(sa.element, sb.element) : null;
  if (hybrid) return { speciesId: hybrid, how: 'Element-Hybrid' };
  const combo = findCombo([...new Set([...a.mutations, ...b.mutations])]);
  if (combo) return { speciesId: combo.species, how: 'Mutationskombination' };
  if (higher.evolutions.length) return { speciesId: higher.evolutions[0].to, how: 'Sprung-Evolution' };
  return { speciesId: higher.id, how: 'Stärkere Elternart' };
}

// Everything the UI needs before starting: validation, cost, chances, outcome per tier.
export function planFusion(save, uidA, uidB, opts = {}) {
  const a = save.creatures.find((c) => c.uid === uidA);
  const b = save.creatures.find((c) => c.uid === uidB);
  if (!a || !b) return { ok: false, reason: 'Wähle zwei Kreaturen aus.' };
  if (uidA === uidB) return { ok: false, reason: 'Eine Kreatur kann nicht mit sich selbst fusionieren.' };
  const busy = [a, b].find((c) => c.locked || inTraining(save, c.uid));
  if (busy) return { ok: false, reason: busy.locked ? 'Eine gesperrte Kreatur (🔒) kann nicht fusioniert werden. Entsperre sie in der Kollektion.' : 'Eine Kreatur ist im Training. Hole sie erst ab.' };
  const inv = new Inventory(save);
  const cost = fusionCost(a, b);
  const chances = fusionChances(save, a, b, opts);
  const missing = [];
  if (save.currency < cost) missing.push(`${cost} Kackcoins`);
  if (save.crystals < chances.crystals) missing.push(`${chances.crystals} Mutationskristalle`);
  for (const id of chances.catalysts) if (!inv.has(id)) missing.push(ITEMS[id].name);
  const recipe = findRecipe(a.speciesId, b.speciesId);
  const outcomes = chances.tiers.map((t) => {
    const o = t.id === 'legendaer' && !recipe ? { speciesId: null, how: 'Geheime Kreatur' } : outcomeSpecies(save, a, b, t.id, () => 0);
    return { ...t, ...o };
  });
  return { ok: missing.length === 0, reason: missing.length ? `Es fehlt: ${missing.join(', ')}` : null, a, b, cost, chances, recipe, outcomes };
}

function mergeBonus(a, b, mult) {
  const bonus = {};
  for (const k of ['hp', 'atk', 'spd', 'size']) bonus[k] = +((Math.max(a.bonus[k], b.bonus[k]) * 1.1 + Math.min(a.bonus[k], b.bonus[k]) * 0.25 + (k === 'hp' ? 8 : k === 'atk' ? 2 : 0)) * mult).toFixed(2);
  bonus.size = Math.min(1.4, bonus.size);
  return bonus;
}

// Performs the fusion. Nothing is changed unless everything succeeds.
export function fuse(save, uidA, uidB, opts = {}, rng = Math.random) {
  const plan = planFusion(save, uidA, uidB, opts);
  if (!plan.ok) return { ok: false, reason: plan.reason };
  const { a, b, cost, chances } = plan;
  const tierId = rollTier(chances.tiers, rng);
  const tier = getTier(tierId);
  const { speciesId, how } = outcomeSpecies(save, a, b, tierId, rng);
  const sp = getSpecies(speciesId);
  if (!sp) return { ok: false, reason: 'Fusionsergebnis unbekannt.' };

  // mutations: both parents, plus a fresh one for epic/legendary fusions
  let mutations = [...new Set([...a.mutations, ...b.mutations])].slice(0, MAX_MUTATIONS);
  let newMutation = null;
  if (TIER_ORDER[tierId] >= TIER_ORDER.episch && mutations.length < MAX_MUTATIONS) {
    const special = ['salmonellen', 'haemorrhoiden'].filter((m) => !mutations.includes(m));
    const pool = tierId === 'legendaer' && special.length && rng() < 0.5 ? special : MUTATION_KEYS.filter((m) => !mutations.includes(m));
    newMutation = pool[Math.floor(rng() * pool.length) % pool.length];
    mutations = [...mutations, newMutation];
  }
  const keepTraits = chances.catalysts.some((id) => ITEMS[id].fusion?.keepTraits);
  let traits = [...new Set([...a.traits, ...b.traits])].filter((t) => TRAITS[t]).slice(0, keepTraits ? 5 : 3);
  if (TIER_ORDER[tierId] >= TIER_ORDER.verbessert) {
    const fresh = TRAIT_KEYS.filter((t) => !traits.includes(t));
    if (fresh.length) traits = [...traits.slice(0, keepTraits ? 5 : 3), fresh[Math.floor(rng() * fresh.length) % fresh.length]];
  }
  const fed = { ...a.fed };
  for (const [el, n] of Object.entries(b.fed)) fed[el] = (fed[el] || 0) + n;
  const resultRarity = RARITY_KEYS[Math.min(RARITY_KEYS.length - 1, RARITIES[sp.rarity].order + tier.rarityStep)];
  const parentInfo = (c) => ({ element: getSpecies(c.speciesId).element, mutations: c.mutations, speciesName: getSpecies(c.speciesId).name });
  const name = generateFusionName(parentInfo(a), parentInfo(b), resultRarity, save.fusion.names, rng);
  const wasKnown = isDiscovered(save, speciesId);

  // --- commit (all checks passed) ---
  const inv = new Inventory(save);
  for (const id of chances.catalysts) inv.remove(id, 1);
  save.currency -= cost;
  save.crystals -= chances.crystals;
  const child = createCreature(save.nextUid++, speciesId, {
    level: Math.min(50, Math.max(a.level, b.level) + tier.levelBonus),
    mutations, traits, fed,
    bonus: mergeBonus(a, b, tier.statMult),
    fusionName: name, fusionTier: tierId,
    fusionCount: Math.max(a.fusionCount || 0, b.fusionCount || 0) + 1,
    parents: [displayName(a), displayName(b)],
  });
  child.kills = a.kills + b.kills;
  const dup = { coins: 0, items: {} };
  if (wasKnown) {
    // duplicate discovery: bonus materials and maybe an alternative variant
    const coinBonus = chances.catalysts.reduce((s, id) => s + (ITEMS[id].fusion?.coinBonus || 0), 0);
    dup.coins = Math.round((20 + 12 * RARITIES[sp.rarity].order) * (1 + coinBonus));
    const n = 1 + Math.floor(TIER_ORDER[tierId] / 2);
    for (let i = 0; i < n; i++) {
      const id = rollLoot(rng, 0.5, 'rare');
      if (inv.add(id, 1)) dup.items[id] = (dup.items[id] || 0) + 1;
    }
    save.currency += dup.coins;
    if (rng() < FUSION_RULES.variantChance) child.variant = 1 + Math.floor(rng() * 5);
  }
  save.creatures = save.creatures.filter((c) => c.uid !== a.uid && c.uid !== b.uid);
  save.creatures.push(child);
  if (save.activeCreature === a.uid || save.activeCreature === b.uid || save.activeCreature == null) save.activeCreature = child.uid;
  const isNew = registerCreature(save, child);
  save.fusion.names.push(name);
  save.fusion.history.push({ name, speciesId, tier: tierId, date: Date.now(), parents: child.parents, level: child.level });
  if (save.fusion.history.length > 100) save.fusion.history.shift();
  save.stats.fusions++;
  if (tierId === 'legendaer') save.stats.legendaryFusions++;
  return { ok: true, creature: child, tier, how, isNew, duplicate: wasKnown ? dup : null, newMutation, stats: computeStats(child), cost, resultRarity };
}
