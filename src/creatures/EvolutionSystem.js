// Evolution, lab feeding, mutagens and fusion (pure logic on save data).
import { getSpecies } from './CreatureDatabase.js';
import { MUTATIONS, findCombo, addMutation, MAX_MUTATIONS } from './MutationSystem.js';
import { getItem, RARITIES, ELEMENTS } from '../inventory/FoodDatabase.js';
import { Inventory } from '../inventory/Inventory.js';
import { addXp, computeStats, TRAITS } from './Creature.js';
import { registerCreature } from './Kackdex.js';

export const FUSION_COST = 30;
export const SPECIAL_FORM_LEVEL = 10;

// All evolution paths for a creature, with requirement checks.
export function getEvolutionOptions(creature, save) {
  const sp = getSpecies(creature.speciesId);
  if (!sp) return [];
  const inv = new Inventory(save);
  const edges = sp.evolutions.map((ev) => ({ ...ev, kind: 'evolution' }));
  const combo = findCombo(creature.mutations);
  if (combo && combo.species !== creature.speciesId && !sp.special) {
    edges.push({ to: combo.species, level: SPECIAL_FORM_LEVEL, items: {}, mutation: null, fed: null, kind: 'special', combo });
  }
  return edges.map((ev) => {
    const checks = [];
    checks.push({ label: `Level ${ev.level}`, ok: creature.level >= ev.level, have: `Lv ${creature.level}` });
    for (const [id, n] of Object.entries(ev.items)) {
      const it = getItem(id);
      checks.push({ label: `${n}× ${it ? it.name : id}`, ok: inv.has(id, n), have: `${inv.count(id)}/${n}`, icon: it?.icon });
    }
    if (ev.mutation) {
      checks.push({ label: `Mutation: ${MUTATIONS[ev.mutation].name}`, ok: creature.mutations.includes(ev.mutation) });
    }
    if (ev.fed) {
      const have = creature.fed[ev.fed.el] || 0;
      checks.push({ label: `${ev.fed.count}× ${ELEMENTS[ev.fed.el].name}-Nahrung gefüttert`, ok: have >= ev.fed.count, have: `${have}/${ev.fed.count}` });
    }
    if (ev.kind === 'special') {
      checks.push({ label: `Mutationskombination ${MUTATIONS[ev.combo.a].name} + ${MUTATIONS[ev.combo.b].name}`, ok: true });
    }
    const target = getSpecies(ev.to);
    const after = { ...creature, speciesId: ev.to };
    return { edge: ev, target, checks, ok: checks.every((c) => c.ok), statsBefore: computeStats(creature), statsAfter: computeStats(after) };
  });
}

// Performs an evolution. Returns { ok, reason, isNew }.
export function evolve(creature, save, targetId) {
  const opt = getEvolutionOptions(creature, save).find((o) => o.edge.to === targetId);
  if (!opt) return { ok: false, reason: 'Diese Evolution ist nicht möglich.' };
  if (!opt.ok) return { ok: false, reason: 'Voraussetzungen nicht erfüllt.' };
  const inv = new Inventory(save);
  if (!inv.removeAll(opt.edge.items)) return { ok: false, reason: 'Material fehlt.' };
  const from = creature.speciesId;
  creature.speciesId = targetId;
  // evolutions grant a permanent bonus
  creature.bonus.hp += 10;
  creature.bonus.atk += 2;
  const isNew = registerCreature(save, creature);
  save.stats.evolutions++;
  return { ok: true, isNew, from, to: targetId };
}

// Feed a food item directly to a creature in the lab.
export function feedCreature(creature, save, itemId) {
  const it = getItem(itemId);
  if (!it || it.category !== 'food') return { ok: false, reason: 'Das ist kein Essen.' };
  const inv = new Inventory(save);
  if (!inv.remove(itemId, 1)) return { ok: false, reason: 'Nicht im Inventar.' };
  for (const [el, w] of Object.entries(it.element)) creature.fed[el] = (creature.fed[el] || 0) + w;
  creature.bonus.hp += it.props.hp * 0.25;
  creature.bonus.atk += it.props.atk * 0.25;
  const ups = addXp(creature, it.xp);
  return { ok: true, levelUps: ups, xp: it.xp };
}

export function applyMutagen(creature, save, itemId) {
  const it = getItem(itemId);
  if (!it || it.category !== 'mutagen') return { ok: false, reason: 'Kein Mutagen.' };
  const inv = new Inventory(save);
  if (!inv.has(itemId)) return { ok: false, reason: 'Nicht im Inventar.' };
  const res = addMutation(creature, it.grants);
  if (!res.ok) return res;
  inv.remove(itemId, 1);
  if (!save.kackdex.mutationsSeen.includes(it.grants)) save.kackdex.mutationsSeen.push(it.grants);
  const combo = findCombo(creature.mutations);
  return { ok: true, mutation: it.grants, combo: combo && combo.species !== creature.speciesId ? combo.species : null };
}

export function removeMutation(creature, key) {
  const i = creature.mutations.indexOf(key);
  if (i >= 0) creature.mutations.splice(i, 1);
}

// Result preview of fusing b into a (b is consumed).
export function previewFusion(a, b) {
  const sa = getSpecies(a.speciesId);
  const sb = getSpecies(b.speciesId);
  const rank = (s) => RARITIES[s.rarity].order * 10 + s.stage;
  const same = a.speciesId === b.speciesId;
  const speciesId = same || rank(sa) >= rank(sb) ? a.speciesId : b.speciesId;
  const mutations = [...new Set([...a.mutations, ...b.mutations])].slice(0, MAX_MUTATIONS);
  const traits = [...new Set([...a.traits, ...b.traits])].filter((t) => TRAITS[t]).slice(0, 3);
  const bonus = {};
  for (const k of ['hp', 'atk', 'spd', 'size']) bonus[k] = +(Math.max(a.bonus[k], b.bonus[k]) * 1.1 + Math.min(a.bonus[k], b.bonus[k]) * 0.25).toFixed(2);
  bonus.size = Math.min(1.4, bonus.size);
  const fed = { ...a.fed };
  for (const [el, n] of Object.entries(b.fed)) fed[el] = (fed[el] || 0) + n;
  const level = Math.min(50, Math.max(a.level, b.level) + (same ? 3 : 1));
  const result = { ...a, speciesId, mutations, traits, bonus, fed, level, xp: 0, kills: a.kills + b.kills };
  return { result, combo: findCombo(mutations), stats: computeStats(result) };
}

export function fuse(save, uidA, uidB) {
  if (uidA === uidB) return { ok: false, reason: 'Eine Kreatur kann nicht mit sich selbst fusionieren.' };
  const a = save.creatures.find((c) => c.uid === uidA);
  const b = save.creatures.find((c) => c.uid === uidB);
  if (!a || !b) return { ok: false, reason: 'Kreatur nicht gefunden.' };
  if (save.currency < FUSION_COST) return { ok: false, reason: `Benötigt ${FUSION_COST} Klopapier.` };
  const { result } = previewFusion(a, b);
  save.currency -= FUSION_COST;
  Object.assign(a, result);
  save.creatures = save.creatures.filter((c) => c.uid !== uidB);
  if (save.activeCreature === uidB) save.activeCreature = uidA;
  const isNew = registerCreature(save, a);
  save.stats.fusions++;
  return { ok: true, creature: a, isNew };
}
