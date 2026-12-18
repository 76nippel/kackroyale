// Configurable fusion data: outcome tiers and chances, costs, recipes, element hybrids, secret pool.

// Base chances in percent (must add up to 100). Edit here to rebalance.
export const FUSION_TIERS = [
  { id: 'normal',     name: 'Normale Fusion',     chance: 45, statMult: 1.0,  levelBonus: 1, color: '#c8c8b0', rarityStep: 0 },
  { id: 'verbessert', name: 'Verbesserte Fusion', chance: 30, statMult: 1.15, levelBonus: 2, color: '#6fd35a', rarityStep: 0 },
  { id: 'selten',     name: 'Seltene Fusion',     chance: 15, statMult: 1.3,  levelBonus: 2, color: '#4aa8ff', rarityStep: 1 },
  { id: 'episch',     name: 'Epische Fusion',     chance: 8,  statMult: 1.45, levelBonus: 3, color: '#c46bff', rarityStep: 1 },
  { id: 'legendaer',  name: 'Legendäre Fusion',   chance: 2,  statMult: 1.7,  levelBonus: 4, color: '#ffb52e', rarityStep: 2 },
];
export const TIER_ORDER = Object.fromEntries(FUSION_TIERS.map((t, i) => [t.id, i]));
export const getTier = (id) => FUSION_TIERS[TIER_ORDER[id] ?? 0];

// how bonus percentage points are moved from "normal" to the better tiers
export const BONUS_SPLIT = { verbessert: 0.35, selten: 0.3, episch: 0.22, legendaer: 0.13 };
export const MIN_NORMAL = 5;

export const FUSION_RULES = {
  baseCost: 40, // Kackcoins
  costPerLevel: 3, // per summed parent level
  crystalBoost: 4, // percentage points per Mutationskristall
  maxCrystals: 5,
  levelBoostPer10: 1, // +1 % per 10 summed parent levels
  maxLevelBoost: 10,
  upgradeBoost: 3, // per level of the "Fusions-Reaktor" upgrade
  variantChance: 0.4, // duplicate discovery -> alternative color variant
};

// Guaranteed results for specific pairs (order does not matter).
export const RECIPES = [
  { a: 'mini_kack', b: 'lava_kack', result: 'lavabrut' },
  { a: 'stinkewurst', b: 'eiskack', result: 'frostseuche' },
  { a: 'goldnugget', b: 'blitzbatzen', result: 'goldener_donner' },
  { a: 'teufelskoettel', b: 'schleimi', result: 'schleimdaemon' },
  { a: 'salmonellen_kack', b: 'haemorrhoiden_kack', result: 'seuchenfurunkel' },
  { a: 'koenigskack', b: 'alien_kack', result: 'galaktischer_kackkoenig' },
  { a: 'chili_koettel', b: 'frostbroeckchen', result: 'dampfhaufen' },
  { a: 'kackbrutal', b: 'darmdaemon', result: 'kackchimaere' },
  { a: 'hoellenhaufen', b: 'goldener_thron', result: 'kackphoenix' },
  { a: 'donnerdarm', b: 'kernschmelzer', result: 'omega_wurst' },
  { a: 'gottkacke', b: 'der_letzte_schiss', result: 'ur_haufen' },
  { a: 'pilz_kack', b: 'zombie_kack', result: 'seuchenbestie' },
];

export function findRecipe(speciesA, speciesB) {
  return RECIPES.find((r) => (r.a === speciesA && r.b === speciesB) || (r.a === speciesB && r.b === speciesA)) || null;
}

// "Seltene" fusions of two elements create the matching hybrid form
const HYBRIDS = {
  'feuer+gift': 'brandseuche', 'eis+strom': 'supraleiter_sepp', 'gold+strom': 'goldener_donner', 'eis+gift': 'frostseuche',
  'daemon+schleim': 'schleimdaemon', 'eis+feuer': 'dampfhaufen', 'gold+radio': 'plutonium_prinz', 'gold+kosmos': 'sonnenkoenig',
  'daemon+kosmos': 'der_letzte_schiss', 'eis+kosmos': 'frostkomet', 'schleim+strom': 'glibberblitz', 'feuer+radio': 'atomflamme',
  'eis+schleim': 'gletscherglibber', 'daemon+feuer': 'inferno_kack', 'gift+radio': 'mutantenbrei', 'gift+kosmos': 'galaxienkeim',
  'erde+feuer': 'lavabrut', 'erde+daemon': 'kackchimaere', 'erde+gold': 'koenigskack', 'erde+kosmos': 'alien_kack',
  'erde+strom': 'cyber_kack', 'erde+schleim': 'tentakel_kack', 'erde+gift': 'zombie_kack', 'erde+eis': 'kristall_kack',
  'erde+radio': 'mutantenbrei', 'feuer+gold': 'kackphoenix', 'feuer+strom': 'plasma_kack', 'feuer+schleim': 'lava_kack',
  'feuer+kosmos': 'kackphoenix', 'daemon+gift': 'seuchenbestie', 'daemon+eis': 'nachtmahr_kack', 'daemon+strom': 'nachtmahr_kack',
  'daemon+radio': 'biohazard_kack', 'daemon+gold': 'daemonenfurunkel', 'gift+schleim': 'seuchenbestie', 'gift+strom': 'glibberblitz',
  'gift+gold': 'goldpopo', 'eis+gold': 'diamant_kack', 'eis+radio': 'frostkomet', 'radio+strom': 'omega_wurst', 'radio+schleim': 'mutantenbrei',
  'gold+schleim': 'goldpopo', 'kosmos+schleim': 'galaxienkeim', 'kosmos+strom': 'ufo_kack', 'kosmos+radio': 'biohazard_kack',
};
export function hybridFor(elA, elB) {
  return HYBRIDS[[elA, elB].sort().join('+')] || null;
}

// Legendary fusions roll from these secret creatures (undiscovered ones first)
export const LEGENDARY_POOL = ['ur_haufen', 'omega_wurst', 'kackphoenix', 'kackchimaere', 'galaktischer_kackkoenig', 'seuchenfurunkel', 'goldpopo', 'frostgott'];
