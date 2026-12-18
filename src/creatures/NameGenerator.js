// Dynamic names for fusion creatures: word databases, combination rules and rarity logic.
// generateFusionName() is pure; pass rng and the list of already used names.

// element -> [prefix words (capitalized, used at the start), suffix words (lowercase, used at the end)]
export const ELEMENT_WORDS = {
  erde:    [['Matsch', 'Lehm', 'Kloß', 'Erd', 'Moder'], ['haufen', 'klumpen', 'wurst', 'brocken']],
  gift:    [['Gift', 'Seuchen', 'Pest', 'Moder', 'Fäulnis'], ['seuche', 'pest', 'fäule', 'brühe']],
  feuer:   [['Lava', 'Brand', 'Glut', 'Flammen', 'Magma'], ['flamme', 'brand', 'glut', 'feuer']],
  eis:     [['Frost', 'Eis', 'Gletscher', 'Schnee', 'Polar'], ['frost', 'zapfen', 'eis', 'winter']],
  strom:   [['Blitz', 'Donner', 'Volt', 'Funken', 'Plasma'], ['donner', 'blitz', 'funke', 'strom']],
  schleim: [['Schleim', 'Glibber', 'Schlonz', 'Wabbel'], ['schleim', 'glibber', 'schlonz', 'pudding']],
  radio:   [['Atom', 'Strahlen', 'Isotopen', 'Plutonium', 'Reaktor'], ['strahl', 'kern', 'reaktor', 'zerfall']],
  daemon:  [['Dämonen', 'Teufels', 'Höllen', 'Fluch', 'Schatten'], ['teufel', 'dämon', 'fürst', 'fluch']],
  gold:    [['Gold', 'Prunk', 'Karat', 'Juwelen', 'Protz'], ['popo', 'barren', 'schatz', 'krone']],
  kosmos:  [['Galaxien', 'Sternen', 'Kosmo', 'Nebel', 'Meteor'], ['kot', 'komet', 'nebel', 'stern']],
};

// mutation -> [prefix, suffix]
export const MUTATION_WORDS = {
  salmonellen:   [['Salmonellen', 'Bakterien', 'Keim'], ['keim', 'kolonie', 'bazillus']],
  haemorrhoiden: [['Hämorrhoiden', 'Furunkel', 'Schwell'], ['arsch', 'furunkel', 'popo', 'beule']],
  radioaktiv:    [['Strahle', 'Atom'], ['strahl']],
  giftig:        [['Gift'], ['seuche']],
  feuer:         [['Brand'], ['flamme']],
  eis:           [['Frost'], ['frost']],
  elektrisch:    [['Blitz'], ['blitz']],
  schleim:       [['Schleim'], ['schleim']],
  daemonisch:    [['Dämonen'], ['teufel']],
  golden:        [['Gold'], ['popo']],
  kosmisch:      [['Kosmischer'], ['komet']],
};

export const FUN_WORDS = ['Pups', 'Plumps', 'Stinke', 'Schwabbel', 'Quatsch', 'Muffel', 'Pupsi', 'Schmodder'];
export const DEMON_WORDS = ['der Verdammnis', 'des Abgrunds', 'der Finsternis', 'aus der Kanalhölle', 'des ewigen Gestanks'];
export const SCIENCE_WORDS = ['Proto', 'Mega', 'Hyper', 'Quanten', 'Nano', 'Mutanten', 'Alpha', 'Omega'];
export const MEME_WORDS = ['Giga', 'Sigma', 'Turbo', 'Ultra', 'Bruh', 'Chad', 'Boss'];
export const POWER_WORDS = ['Mächtiger', 'Großer', 'Uralter', 'Unbesiegbarer', 'Erhabener'];
export const TITLES = ['der Unaussprechliche', 'Herrscher der Rohre', 'Verschlinger der Kloschüsseln', 'Bezwinger aller Abflüsse', 'der Ewige Gestank', 'Fürst der letzten Spülung', 'Hüter des Goldenen Throns'];
const SYLLABLES = ['Kra', 'Plo', 'Zug', 'Mur', 'Gor', 'Schlo', 'Pu', 'Rux', 'Thul', 'Ka', 'Brö', 'Fla', 'Gro', 'Mo'];
const ENDINGS = ['gnar', 'mox', 'thul', 'pupf', 'dor', 'rax', 'zilla', 'ox', 'plon', 'goth'];

const ROMAN = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

// the parts a parent contributes: special mutations first, then its element
function partsOf(parent) {
  const parts = [];
  for (const m of parent.mutations || []) if (MUTATION_WORDS[m] && (m === 'salmonellen' || m === 'haemorrhoiden')) parts.push(MUTATION_WORDS[m]);
  if (ELEMENT_WORDS[parent.element]) parts.push(ELEMENT_WORDS[parent.element]);
  for (const m of parent.mutations || []) if (MUTATION_WORDS[m] && m !== 'salmonellen' && m !== 'haemorrhoiden') parts.push(MUTATION_WORDS[m]);
  return parts.length ? parts : [ELEMENT_WORDS.erde];
}

// first word of a species name ("Mini-Kack" -> "Mini")
function speciesWord(name) {
  const w = String(name || '').split(/[-\s]/)[0];
  return w.length >= 3 && w.length <= 9 ? w : null;
}

// one candidate name for the given rarity
function compose(a, b, rarity, rng) {
  const pa = partsOf(a);
  const pb = partsOf(b);
  const pre = pick(rng, pick(rng, pa)[0]);
  let suf = pick(rng, pick(rng, pb)[1]);
  if (pre.toLowerCase().startsWith(suf)) suf = pick(rng, ELEMENT_WORDS.erde[1]);
  const base = pre + suf; // Lava + seuche = Lavaseuche
  switch (rarity) {
    case 'common':
      return base;
    case 'uncommon':
    case 'rare': {
      // creative: three parts or a species/fun word in front
      const r = rng();
      if (r < 0.4) {
        const mid = pick(rng, pick(rng, [...pa, ...pb])[1]);
        return mid === suf ? base : pre + mid + suf;
      }
      if (r < 0.7) {
        const sw = speciesWord(rng() < 0.5 ? a.speciesName : b.speciesName);
        if (sw) return `${sw}-${base}`;
      }
      return pick(rng, FUN_WORDS) + suf;
    }
    case 'epic':
      return rng() < 0.5 ? `${pick(rng, SCIENCE_WORDS)}-${base}` : `${pick(rng, MEME_WORDS)}-${base}`;
    case 'legendary':
      return rng() < 0.5 ? `${pick(rng, POWER_WORDS)} ${base}` : `${base} ${pick(rng, DEMON_WORDS)}`;
    case 'mythical':
    default: {
      // a brand new fantasy name with a special title
      const fantasy = pick(rng, SYLLABLES) + pick(rng, ENDINGS);
      return `${fantasy}, ${pick(rng, TITLES)}`;
    }
  }
}

/**
 * a, b: { element, mutations, speciesName }; rarity: result rarity key.
 * used: names already given (never repeated, case-insensitive).
 */
export function generateFusionName(a, b, rarity, used = [], rng = Math.random) {
  const taken = new Set(used.map((n) => n.toLowerCase()));
  let name = null;
  for (let i = 0; i < 40; i++) {
    // alternate the parent order so both parents can lead the name
    const cand = i % 2 ? compose(b, a, rarity, rng) : compose(a, b, rarity, rng);
    if (!taken.has(cand.toLowerCase())) { name = cand; break; }
  }
  if (!name) {
    const stem = compose(a, b, rarity, rng);
    name = ROMAN.map((r) => `${stem} ${r}`).find((n) => !taken.has(n.toLowerCase())) || `${stem} ${Math.floor(rng() * 9000) + 1000}`;
  }
  return name;
}
