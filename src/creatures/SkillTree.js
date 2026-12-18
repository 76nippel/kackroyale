// Per-creature skill tree. Points: 1 per 3 levels + Entwicklungs-Kerne (c.devPoints).
// The tree is built from the creature itself: three general branches, one active skill per element,
// one per mutation, a unique combo skill for mutation combos and rarity skills from Epic upwards.
import { getSpecies, rarityTier, TIER_KEYS } from './CreatureDatabase.js';
import { MUTATIONS, findCombo } from './MutationSystem.js';
import { creatureElements, elName, elIcon } from './ElementSystem.js';

// which special attack an element / mutation fires (keys of CombatSystem.SPECIALS)
export const ELEMENT_SPECIAL = { erde: 'erde', gift: 'gift', feuer: 'feuer', eis: 'eis', strom: 'strom', schleim: 'schleim', radio: 'radio', daemon: 'daemon', gold: 'gold', kosmos: 'kosmos', wasser: 'wasser', licht: 'licht', schatten: 'schatten', seuche: 'seuche' };
export const MUTATION_SPECIAL = { radioaktiv: 'radio', giftig: 'gift', feuer: 'feuer', eis: 'eis', elektrisch: 'strom', schleim: 'schleim', daemonisch: 'daemon', golden: 'gold', kosmisch: 'kosmos', salmonellen: 'salmonellen', haemorrhoiden: 'haemorrhoiden' };
export const ACTIVE_CD = 14; // seconds, key Q

const BASE = [
  { id: 'k1', branch: 'Kraft', icon: '💪', name: 'Harter Kern', desc: '+10 % Angriff', cost: 1, eff: { atk: 0.10 } },
  { id: 'k2', branch: 'Kraft', icon: '🎯', name: 'Kritischer Furz', desc: '+8 % kritische Treffer', cost: 1, req: 'k1', eff: { crit: 0.08 } },
  { id: 'k3', branch: 'Kraft', icon: '😤', name: 'Berserker', desc: '+25 % Angriff unter 50 % Leben', cost: 2, req: 'k2', eff: { berserk: 0.25 } },
  { id: 'z1', branch: 'Zähigkeit', icon: '🧱', name: 'Dicke Kruste', desc: '+12 % Leben', cost: 1, eff: { hp: 0.12 } },
  { id: 'z2', branch: 'Zähigkeit', icon: '🛡️', name: 'Panzerkruste', desc: '−10 % erlittener Schaden', cost: 1, req: 'z1', eff: { armor: 0.10 } },
  { id: 'z3', branch: 'Zähigkeit', icon: '💚', name: 'Regeneration', desc: 'Heilt 1 % Leben pro Sekunde', cost: 2, req: 'z2', eff: { regen: 0.01 } },
  { id: 't1', branch: 'Tempo', icon: '💨', name: 'Flinke Wurst', desc: '+8 % Tempo', cost: 1, eff: { spd: 0.08 } },
  { id: 't2', branch: 'Tempo', icon: '⏱️', name: 'Schnelle Verdauung', desc: '−15 % Abklingzeit (E und Q)', cost: 1, req: 't1', eff: { cd: 0.15 } },
  { id: 't3', branch: 'Tempo', icon: '🌀', name: 'Ausweichen', desc: '12 % Chance, Treffern auszuweichen', cost: 2, req: 't2', eff: { dodge: 0.12 } },
];
const RARE = {
  epic: { icon: '🔮', name: 'Seltene Aura', desc: '+6 % Angriff und Leben', eff: { atk: 0.06, hp: 0.06 } },
  legendary: { icon: '👑', name: 'Legendärer Zorn', desc: '+10 % Angriff, +5 % kritische Treffer', eff: { atk: 0.10, crit: 0.05 } },
  mythical: { icon: '🐉', name: 'Mythische Haut', desc: '−12 % erlittener Schaden, +8 % Leben', eff: { armor: 0.12, hp: 0.08 } },
  divine: { icon: '😇', name: 'Göttlicher Schild', desc: 'Überlebt einmal pro Kampf einen tödlichen Treffer mit 1 Leben', eff: { lastStand: 1 } },
  secret: { icon: '🕳️', name: 'Geheimes Erwachen', desc: 'Überlebt einmal pro Kampf einen tödlichen Treffer, +10 % Angriff', eff: { lastStand: 1, atk: 0.10 } },
};

export function skillTree(c) {
  const nodes = BASE.map((n) => ({ ...n, type: 'passive' }));
  for (const el of creatureElements(c)) {
    if (!ELEMENT_SPECIAL[el]) continue;
    nodes.push({ id: `e_${el}`, branch: 'Element', icon: elIcon(el), name: `Elementarschlag: ${elName(el)}`, desc: `Aktiv (Q): ${elName(el)}-Spezialangriff`, cost: 2, minLevel: 5, type: 'active', keys: [ELEMENT_SPECIAL[el]] });
    nodes.push({ id: `ep_${el}`, branch: 'Element', icon: elIcon(el), name: `${elName(el)}-Meister`, desc: '+30 % Schaden des Elementarschlags', cost: 1, req: `e_${el}`, type: 'passive', eff: { power: 0.3 } });
  }
  for (const m of c.mutations) {
    if (!MUTATION_SPECIAL[m]) continue;
    nodes.push({ id: `m_${m}`, branch: 'Mutation', icon: '🧬', name: `Mutationsangriff: ${MUTATIONS[m].name}`, desc: `Aktiv (Q): ${MUTATIONS[m].name}-Angriff`, cost: 2, minLevel: 8, type: 'active', keys: [MUTATION_SPECIAL[m]] });
  }
  const combo = findCombo(c.mutations);
  if (combo) {
    const sp = getSpecies(combo.species);
    nodes.push({ id: `c_${combo.a}_${combo.b}`, branch: 'Mutation', icon: '⚛️', name: `Kombi: ${sp?.name || 'Mutationskombi'}`, desc: `Aktiv (Q): ${MUTATIONS[combo.a].name} + ${MUTATIONS[combo.b].name} gleichzeitig mit voller Kraft`, cost: 3, minLevel: 15, req: `m_${combo.a}`, type: 'active', keys: [MUTATION_SPECIAL[combo.a], MUTATION_SPECIAL[combo.b]] });
  }
  const tier = rarityTier(getSpecies(c.speciesId) || getSpecies('mini_kack'));
  for (const t of TIER_KEYS.slice(TIER_KEYS.indexOf('epic'), TIER_KEYS.indexOf(tier) + 1)) {
    if (RARE[t]) nodes.push({ id: `r_${t}`, branch: 'Seltenheit', ...RARE[t], cost: 2, type: 'passive' });
  }
  return nodes;
}

export const pointsTotal = (c) => Math.floor(c.level / 3) + (c.devPoints || 0);
export function pointsSpent(c) {
  const byId = new Map(skillTree(c).map((n) => [n.id, n]));
  return (c.skills || []).reduce((a, id) => a + (byId.get(id)?.cost || 0), 0);
}
export const pointsFree = (c) => pointsTotal(c) - pointsSpent(c);

// why a node can't be learned (null = ok)
export function canLearn(c, id) {
  const n = skillTree(c).find((x) => x.id === id);
  if (!n) return 'Unbekannte Fähigkeit';
  if ((c.skills || []).includes(id)) return 'Schon gelernt';
  if (n.req && !(c.skills || []).includes(n.req)) return 'Zuerst die vorherige Fähigkeit lernen';
  if (n.minLevel && c.level < n.minLevel) return `Ab Level ${n.minLevel}`;
  if (pointsFree(c) < n.cost) return `${n.cost} Punkte nötig`;
  return null;
}

export function learn(c, id) {
  const err = canLearn(c, id);
  if (err) return err;
  c.skills = [...(c.skills || []), id];
  const n = skillTree(c).find((x) => x.id === id);
  if (n.type === 'active' && !c.activeSkill) c.activeSkill = id;
  return null;
}

// refund everything (costs coins in the UI)
export function resetSkills(c) { c.skills = []; c.activeSkill = null; }

// drop skills that no longer exist (mutation removed by evolution, etc.)
export function cleanSkills(c) {
  const ids = new Set(skillTree(c).map((n) => n.id));
  c.skills = (c.skills || []).filter((id) => ids.has(id));
  if (c.activeSkill && !c.skills.includes(c.activeSkill)) c.activeSkill = c.skills.find((id) => id.match(/^[emc]_/)) || null;
}

// summed passive effects + the equipped active skill, used by the Player in battle
export function skillMods(c) {
  const out = { atk: 0, hp: 0, crit: 0, armor: 0, spd: 0, cd: 0, regen: 0, dodge: 0, berserk: 0, lastStand: 0, power: 0, active: null };
  const tree = skillTree(c);
  const have = new Set(c.skills || []);
  for (const n of tree) {
    if (!have.has(n.id)) continue;
    if (n.eff) for (const [k, v] of Object.entries(n.eff)) out[k] += v;
  }
  const act = tree.find((n) => n.id === c.activeSkill && have.has(n.id) && n.type === 'active');
  if (act) out.active = { id: act.id, name: act.name, icon: act.icon, keys: act.keys };
  // element mastery only boosts its own element's strike
  if (act && !act.id.startsWith('e_')) out.power = 0;
  else if (act) out.power = have.has(`ep_${act.id.slice(2)}`) ? 0.3 : 0;
  return out;
}
