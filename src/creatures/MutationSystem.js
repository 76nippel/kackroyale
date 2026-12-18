// Mutation definitions, stat effects and rare combination forms.

export const MUTATIONS = {
  radioaktiv: { name: 'Radioaktiv', color: '#9dff00', emissive: '#4cff00', element: 'radio', stats: { atk: 1.18, hp: 0.95 }, effect: 'Strahlungsaura schädigt Gegner in der Nähe.' },
  giftig:     { name: 'Giftig',     color: '#9b4dd1', emissive: '#3b0c5a', element: 'gift', stats: { atk: 1.08 }, effect: 'Angriffe vergiften Gegner.' },
  feuer:      { name: 'Feuer',      color: '#ff5a1f', emissive: '#ff3000', element: 'feuer', stats: { atk: 1.15 }, effect: 'Angriffe setzen Gegner in Brand.' },
  eis:        { name: 'Eis',        color: '#9fe8ff', emissive: '#2a6c88', element: 'eis', stats: { hp: 1.12, spd: 0.95 }, effect: 'Angriffe verlangsamen Gegner.' },
  elektrisch: { name: 'Elektrisch', color: '#ffe733', emissive: '#a08a00', element: 'strom', stats: { spd: 1.15 }, effect: 'Angriffe springen auf nahe Gegner über.' },
  schleim:    { name: 'Schleim',    color: '#7cff4f', emissive: '#1d6b00', element: 'schleim', stats: { hp: 1.2, spd: 0.97 }, effect: 'Immun gegen Schleimpfützen, regeneriert darin.' },
  daemonisch: { name: 'Dämonisch',  color: '#d1121f', emissive: '#6b0000', element: 'daemon', stats: { atk: 1.2, hp: 0.92 }, effect: 'Angriffe stehlen Lebenspunkte.' },
  golden:     { name: 'Golden',     color: '#ffd23f', emissive: '#6b5200', element: 'gold', stats: { hp: 1.1, atk: 1.05 }, effect: 'Gegner lassen mehr Kackcoins fallen.' },
  kosmisch:   { name: 'Kosmisch',   color: '#6a4dff', emissive: '#1c0f66', element: 'kosmos', stats: { atk: 1.12, spd: 1.08 }, effect: 'Erhöhte kritische Trefferchance.' },
  salmonellen:   { name: 'Salmonellen',   color: '#c8d82a', emissive: '#3a4a00', element: 'gift', special: 'salmonellen', stats: { atk: 1.12, hp: 1.05 }, effect: 'Infiziert Gegner (Schaden über Zeit) und schwächt ihren Angriff. Spezial: Bakterienkolonie.' },
  haemorrhoiden: { name: 'Hämorrhoiden', color: '#e8304a', emissive: '#5a0010', element: 'feuer', special: 'haemorrhoiden', stats: { hp: 1.18, atk: 1.1, spd: 0.94 }, effect: 'Schwere Treffer, Entzündungsmodus unter 50 % LP. Spezial: Hämorrhoiden-Hammer.' },
};
export const MUTATION_KEYS = Object.keys(MUTATIONS);
export const MAX_MUTATIONS = 3;

// Two mutations together unlock a special form (species id). Later entries win when several match.
export const COMBOS = [
  { a: 'feuer', b: 'eis', species: 'dampfhaufen' },
  { a: 'radioaktiv', b: 'golden', species: 'plutonium_prinz' },
  { a: 'elektrisch', b: 'eis', species: 'supraleiter_sepp' },
  { a: 'golden', b: 'kosmisch', species: 'sonnenkoenig' },
  { a: 'feuer', b: 'giftig', species: 'brandseuche' },
  { a: 'eis', b: 'giftig', species: 'frostseuche' },
  { a: 'golden', b: 'elektrisch', species: 'goldener_donner' },
  { a: 'schleim', b: 'daemonisch', species: 'schleimdaemon' },
  { a: 'eis', b: 'kosmisch', species: 'frostkomet' },
  { a: 'schleim', b: 'elektrisch', species: 'glibberblitz' },
  { a: 'radioaktiv', b: 'feuer', species: 'atomflamme' },
  { a: 'schleim', b: 'eis', species: 'gletscherglibber' },
  { a: 'daemonisch', b: 'feuer', species: 'inferno_kack' },
  { a: 'giftig', b: 'radioaktiv', species: 'mutantenbrei' },
  { a: 'salmonellen', b: 'giftig', species: 'seuchenbestie' },
  { a: 'salmonellen', b: 'radioaktiv', species: 'biohazard_kack' },
  { a: 'salmonellen', b: 'kosmisch', species: 'galaxienkeim' },
  { a: 'haemorrhoiden', b: 'feuer', species: 'hoellenarsch' },
  { a: 'haemorrhoiden', b: 'daemonisch', species: 'daemonenfurunkel' },
  { a: 'haemorrhoiden', b: 'golden', species: 'goldpopo' },
  { a: 'salmonellen', b: 'haemorrhoiden', species: 'seuchenfurunkel' },
  { a: 'daemonisch', b: 'kosmisch', species: 'der_letzte_schiss' },
];

export function findCombo(mutations) {
  const set = new Set(mutations);
  // later combos are rarer: prefer the last matching one
  let found = null;
  for (const c of COMBOS) if (set.has(c.a) && set.has(c.b)) found = c;
  return found;
}

export function mutationStatMultiplier(mutations, stat) {
  let m = 1;
  for (const k of mutations) {
    const def = MUTATIONS[k];
    if (def && def.stats[stat]) m *= def.stats[stat];
  }
  return m;
}

// Adds a mutation if possible. Returns { ok, reason }.
export function addMutation(creature, key) {
  if (!MUTATIONS[key]) return { ok: false, reason: 'Unbekannte Mutation.' };
  if (creature.mutations.includes(key)) return { ok: false, reason: 'Mutation bereits vorhanden.' };
  if (creature.mutations.length >= MAX_MUTATIONS) return { ok: false, reason: `Maximal ${MAX_MUTATIONS} Mutationen.` };
  creature.mutations.push(key);
  return { ok: true };
}
