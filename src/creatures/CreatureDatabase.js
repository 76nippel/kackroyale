// The species registry: the original Kackwurst species plus the expanded set, with evolution paths.
// body: swirl | tower | sausage | blob | snake | cube | spiky | mushroom | skull | crystal | tentacle | pyramid | jelly | stack | worm
// extras are visual parts built by CreatureModel.

import { S, e } from './speciesHelpers.js';
import { EXPANDED_SPECIES } from './ExpandedCreatureDatabase.js';

const LIST = [
  // --- Erde-Linie ---
  S('mini_kack', 'Mini-Kack', 'erde', 'common', 1,
    { body: 'swirl', color: '#7a4a21', coils: 3, eyes: 2, eyeSize: 1, mouth: 'grin', extras: [] },
    ['Popo-Schlag'], 'Klein, braun, ehrgeizig. Jeder große Haufen fing mal so an.',
    [e('kackbrutal', 5, { ballaststoff: 2 }), e('porzellan_paladin', 8, { porzellan_splitter: 2, darmflora: 1 }, { fed: { el: 'erde', count: 12 } })]),
  S('kackbrutal', 'Kackbrutal', 'erde', 'uncommon', 2,
    { body: 'swirl', color: '#6b3d17', coils: 4, eyes: 2, eyeSize: 0.8, mouth: 'teeth', extras: ['arms', 'brows'] },
    ['Popo-Schlag', 'Brutalo-Stampfer'], 'Hat Muskeln entwickelt. Niemand weiß wo.',
    [e('darmzerstoerer', 15, { darmflora: 3, abfluss_kristall: 1 })], { atkMod: 1.1 }),
  S('darmzerstoerer', 'Darmzerstörer', 'erde', 'rare', 3,
    { body: 'tower', color: '#5a3212', coils: 5, eyes: 2, eyeSize: 0.9, mouth: 'fangs', extras: ['arms', 'spikes', 'brows'] },
    ['Brutalo-Stampfer', 'Darmbeben'], 'Verwüstet ganze Verdauungstrakte in Sekunden.',
    [e('gottkacke', 28, { goettliches_klopapier: 1, abfluss_kristall: 3 })], { atkMod: 1.15 }),
  S('gottkacke', 'Gottkacke', 'erde', 'legendary', 4,
    { body: 'tower', color: '#8a5a2a', coils: 6, eyes: 3, eyeSize: 1, mouth: 'grin', extras: ['halo', 'wings', 'arms', 'glow'] },
    ['Göttlicher Furz', 'Heiliger Haufen', 'Darmbeben'], 'Die Kacke, die alles sah. Leuchtet von innen.'),
  S('porzellan_paladin', 'Porzellan-Paladin', 'erde', 'epic', 3,
    { body: 'cube', color: '#e8e2d0', coils: 3, eyes: 2, eyeSize: 0.7, mouth: 'o', extras: ['helmet', 'arms', 'shield'] },
    ['Spülschild', 'Porzellanpanzer'], 'Hat einen Schwur auf die Kloschüssel geleistet.',
    [e('klo_titan', 25, { porzellan_splitter: 4, kloburste_macht: 1 })], { hpMod: 1.35, spdMod: 0.85 }),
  S('klo_titan', 'Klo-Titan', 'erde', 'legendary', 4,
    { body: 'cube', color: '#f4f0e6', coils: 4, eyes: 2, eyeSize: 0.8, mouth: 'teeth', extras: ['helmet', 'arms', 'shield', 'crown'] },
    ['Spülschild', 'Titanen-Spülung', 'Porzellanpanzer'], 'Ein lebendes Badezimmer. Unaufhaltsam.', [], { hpMod: 1.45, spdMod: 0.8 }),

  // --- Gift-Linie ---
  S('stinkewurst', 'Stinkewurst', 'gift', 'common', 1,
    { body: 'sausage', color: '#6d5a2a', coils: 2, eyes: 2, eyeSize: 1.1, mouth: 'o', extras: ['stink'] },
    ['Stinkschlag'], 'Riecht man drei Straßen weiter. Gegen den Wind.',
    [e('giftknolle', 6, { stinkessenz: 2 })]),
  S('giftknolle', 'Giftknolle', 'gift', 'uncommon', 2,
    { body: 'blob', color: '#5d6b2a', coils: 2, eyes: 2, eyeSize: 1, mouth: 'teeth', extras: ['stink', 'warts'] },
    ['Stinkschlag', 'Giftwolke'], 'Eine Knolle voller schlechter Absichten.',
    [e('pestpfropf', 16, { stinkessenz: 4, abfluss_kristall: 1 }), e('sumpfschlange', 14, { darmflora: 2 }, { mutation: 'schleim' })]),
  S('pestpfropf', 'Pestpfropf', 'gift', 'epic', 3,
    { body: 'blob', color: '#4a5a1a', coils: 3, eyes: 4, eyeSize: 0.7, mouth: 'fangs', extras: ['stink', 'warts', 'tentacles'] },
    ['Giftwolke', 'Seuchenstoß', 'Pestatem'], 'Verstopft Abflüsse mit purer Bosheit.', [], { atkMod: 1.1 }),
  S('sumpfschlange', 'Sumpfschlange', 'schleim', 'rare', 3,
    { body: 'snake', color: '#3f6b2a', coils: 4, eyes: 2, eyeSize: 0.8, mouth: 'fangs', extras: ['drips', 'stink'] },
    ['Schleimbiss', 'Sumpfgas'], 'Lebt im Abwasserkanal. Mag keine Besucher.', [], { spdMod: 1.15 }),

  // --- Feuer-Linie ---
  S('chili_koettel', 'Chili-Köttel', 'feuer', 'common', 1,
    { body: 'swirl', color: '#8a3a17', coils: 3, eyes: 2, eyeSize: 0.9, mouth: 'grin', extras: ['flames'] },
    ['Brennschlag'], 'Am Tag danach bereut man alles.',
    [e('brennender_haufen', 6, { ballaststoff: 2, darmflora: 1 })]),
  S('brennender_haufen', 'Brennender Haufen', 'feuer', 'uncommon', 2,
    { body: 'swirl', color: '#7a2a0a', coils: 4, eyes: 2, eyeSize: 0.8, mouth: 'teeth', extras: ['flames', 'brows'] },
    ['Brennschlag', 'Flammenring'], 'Jemand sollte die Feuerwehr rufen.',
    [e('lava_larry', 16, { abfluss_kristall: 2 }, { fed: { el: 'feuer', count: 10 } })], { atkMod: 1.1 }),
  S('lava_larry', 'Lava-Larry', 'feuer', 'epic', 3,
    { body: 'blob', color: '#3a1a0a', coils: 3, eyes: 2, eyeSize: 0.9, mouth: 'grin', extras: ['flames', 'lava', 'arms'] },
    ['Flammenring', 'Magmaschlag'], 'Fließt langsam, brennt schnell.',
    [e('hoellenhaufen', 28, { goettliches_klopapier: 1 }, { mutation: 'daemonisch' })], { atkMod: 1.12 }),
  S('hoellenhaufen', 'Höllenhaufen', 'feuer', 'legendary', 4,
    { body: 'tower', color: '#2a0a05', coils: 6, eyes: 2, eyeSize: 1, mouth: 'fangs', extras: ['flames', 'lava', 'horns', 'arms', 'glow'] },
    ['Inferno', 'Flammenring', 'Höllenschlund'], 'Wurde aus der Hölle verbannt. Wegen Geruch.', [], { atkMod: 1.2 }),

  // --- Eis-Linie ---
  S('frostbroeckchen', 'Frostbröckchen', 'eis', 'common', 1,
    { body: 'blob', color: '#7aa8b8', coils: 2, eyes: 2, eyeSize: 1.1, mouth: 'o', extras: ['crystals'] },
    ['Frostklaps'], 'Tiefgefroren und trotzdem nicht frisch.',
    [e('eiskack', 7, { ballaststoff: 2, darmflora: 1 })]),
  S('eiskack', 'Eiskack', 'eis', 'uncommon', 2,
    { body: 'swirl', color: '#6a9ab8', coils: 4, eyes: 2, eyeSize: 0.9, mouth: 'teeth', extras: ['crystals', 'scarf'] },
    ['Frostklaps', 'Frostnova'], 'Der Albtraum jeder Kläranlage im Winter.',
    [e('gletscher_gustav', 17, { abfluss_kristall: 2, darmflora: 2 })], { hpMod: 1.1 }),
  S('gletscher_gustav', 'Gletscher-Gustav', 'eis', 'epic', 3,
    { body: 'tower', color: '#bfe8ff', coils: 5, eyes: 2, eyeSize: 0.8, mouth: 'grin', extras: ['crystals', 'scarf', 'arms', 'beard'] },
    ['Frostnova', 'Eiszeit'], 'Bewegt sich 3 cm pro Jahrhundert. Außer im Kampf.', [], { hpMod: 1.2 }),

  // --- Strom-Linie ---
  S('zappelwurst', 'Zappelwurst', 'strom', 'uncommon', 1,
    { body: 'sausage', color: '#7a6a2a', coils: 2, eyes: 2, eyeSize: 1.2, mouth: 'teeth', extras: ['bolts', 'antenna'] },
    ['Zappelschlag'], 'Hat in die Steckdose gekackt. Einmal.',
    [e('blitzbatzen', 8, { darmflora: 2 })], { spdMod: 1.15 }),
  S('blitzbatzen', 'Blitzbatzen', 'strom', 'rare', 2,
    { body: 'swirl', color: '#5a4a1a', coils: 4, eyes: 2, eyeSize: 1, mouth: 'grin', extras: ['bolts', 'antenna', 'brows'] },
    ['Zappelschlag', 'Kettenblitz'], 'Lädt dein Handy. Unfreiwillig.',
    [e('donnerdarm', 24, { abfluss_kristall: 2, goettliches_klopapier: 1 })], { spdMod: 1.2 }),
  S('donnerdarm', 'Donnerdarm', 'strom', 'legendary', 4,
    { body: 'tower', color: '#3a3a5a', coils: 6, eyes: 2, eyeSize: 1, mouth: 'fangs', extras: ['bolts', 'wings', 'arms', 'glow'] },
    ['Kettenblitz', 'Donnergrollen', 'Überspannung'], 'Wenn es donnert, hat Donnerdarm Hunger.', [], { spdMod: 1.25 }),

  // --- Schleim-Linie ---
  S('schleimi', 'Schleimi', 'schleim', 'common', 1,
    { body: 'blob', color: '#5a7a1a', coils: 2, eyes: 1, eyeSize: 1.5, mouth: 'grin', extras: ['drips'] },
    ['Glibberklatsch'], 'Hinterlässt überall Spuren. Wirklich überall.',
    [e('glibberklops', 6, { ballaststoff: 2 })], { hpMod: 1.1 }),
  S('glibberklops', 'Glibberklops', 'schleim', 'uncommon', 2,
    { body: 'blob', color: '#4a8a1a', coils: 3, eyes: 2, eyeSize: 1.2, mouth: 'o', extras: ['drips', 'warts'] },
    ['Glibberklatsch', 'Schleimflut'], 'Ein Pudding mit Persönlichkeitsstörung.',
    [e('schleimkoenig', 18, { darmflora: 3, abfluss_kristall: 1 }), e('schleimhydra', 15, { stinkessenz: 3 }, { mutation: 'giftig' })], { hpMod: 1.15 }),
  S('schleimkoenig', 'Schleimkönig', 'schleim', 'epic', 3,
    { body: 'blob', color: '#3a9a2a', coils: 3, eyes: 2, eyeSize: 1, mouth: 'grin', extras: ['drips', 'crown', 'beard'] },
    ['Schleimflut', 'Königliche Glibberei'], 'Herrscht über alle Siphons des Landes.', [], { hpMod: 1.3 }),
  S('schleimhydra', 'Schleimhydra', 'schleim', 'rare', 3,
    { body: 'blob', color: '#2a7a3a', coils: 3, eyes: 6, eyeSize: 0.6, mouth: 'fangs', extras: ['drips', 'tentacles'] },
    ['Schleimflut', 'Hydrabiss'], 'Schneidet man einen Kopf ab, wachsen zwei Haufen nach.', [], { atkMod: 1.1 }),

  // --- Radioaktiv-Linie ---
  S('gluehwuerstchen', 'Glühwürstchen', 'radio', 'uncommon', 1,
    { body: 'sausage', color: '#4a6a0a', coils: 2, eyes: 3, eyeSize: 0.8, mouth: 'grin', extras: ['glow'] },
    ['Strahlenschlag'], 'Spart Strom beim Nachtlicht.',
    [e('atomkacke', 9, { darmflora: 2 }, { fed: { el: 'radio', count: 6 } })]),
  S('atomkacke', 'Atomkacke', 'radio', 'rare', 2,
    { body: 'swirl', color: '#3a5a0a', coils: 4, eyes: 3, eyeSize: 0.8, mouth: 'teeth', extras: ['glow', 'antenna', 'warts'] },
    ['Strahlenschlag', 'Kernschmelze'], 'Halbwertszeit: länger als deine Geduld.',
    [e('kernschmelzer', 25, { abfluss_kristall: 2, goettliches_klopapier: 1 })], { atkMod: 1.15 }),
  S('kernschmelzer', 'Kernschmelzer', 'radio', 'legendary', 4,
    { body: 'tower', color: '#2a4a05', coils: 6, eyes: 3, eyeSize: 0.9, mouth: 'fangs', extras: ['glow', 'antenna', 'arms', 'spikes'] },
    ['Kernschmelze', 'Fallout', 'Strahlenschlag'], 'Bei seinem Anblick schmelzen Kloschüsseln.', [], { atkMod: 1.25 }),

  // --- Dämon-Linie ---
  S('teufelskoettel', 'Teufelsköttel', 'daemon', 'rare', 1,
    { body: 'swirl', color: '#5a0a0a', coils: 3, eyes: 2, eyeSize: 0.9, mouth: 'fangs', extras: ['horns', 'tail'] },
    ['Höllenhieb'], 'Kam direkt aus dem Fegefeuer. Durch den Abfluss.',
    [e('darmdaemon', 12, { stinkessenz: 2, abfluss_kristall: 1 })], { atkMod: 1.1 }),
  S('darmdaemon', 'Darmdämon', 'daemon', 'epic', 2,
    { body: 'tower', color: '#4a0505', coils: 5, eyes: 2, eyeSize: 0.9, mouth: 'fangs', extras: ['horns', 'tail', 'wings', 'arms'] },
    ['Höllenhieb', 'Höllenfeuer'], 'Besitzt Verdauungssysteme. Und Seelen.',
    [e('fuerst_der_faekalien', 30, { kosmischer_pfropfen: 1, goettliches_klopapier: 1 })], { atkMod: 1.15 }),
  S('fuerst_der_faekalien', 'Fürst der Fäkalien', 'daemon', 'mythical', 4,
    { body: 'tower', color: '#2a0000', coils: 7, eyes: 3, eyeSize: 1, mouth: 'fangs', extras: ['horns', 'tail', 'wings', 'arms', 'crown', 'glow'] },
    ['Höllenfeuer', 'Fäkalfluch', 'Thron der Unterwelt'], 'Herrscher aller Kanäle zwischen den Welten.', [], { atkMod: 1.25 }),

  // --- Gold-Linie ---
  S('goldnugget', 'Goldnugget', 'gold', 'rare', 1,
    { body: 'blob', color: '#c89a20', coils: 2, eyes: 2, eyeSize: 0.8, mouth: 'grin', extras: ['monocle', 'sparkle'] },
    ['Geldschlag'], 'Wertvoller als dein Auto. Riecht aber schlimmer.',
    [e('goldener_thron', 22, { porzellan_splitter: 3, goettliches_klopapier: 1 })], { hpMod: 1.1 }),
  S('goldener_thron', 'Goldener Thron', 'gold', 'legendary', 4,
    { body: 'cube', color: '#ffcf30', coils: 3, eyes: 2, eyeSize: 0.8, mouth: 'grin', extras: ['crown', 'monocle', 'sparkle', 'arms'] },
    ['Goldregen', 'Thronsturz'], 'Sitzt auf sich selbst. Ein Paradoxon aus Gold.', [], { hpMod: 1.25 }),

  // --- Kosmos-Linie ---
  S('sternenschiss', 'Sternenschiss', 'kosmos', 'epic', 1,
    { body: 'swirl', color: '#2a1a5a', coils: 4, eyes: 2, eyeSize: 1.1, mouth: 'o', extras: ['stars', 'antenna'] },
    ['Sternenschlag'], 'Fiel aus dem Weltraum direkt in eine Toilette in Castrop-Rauxel.',
    [e('kosmokacke', 26, { kosmischer_pfropfen: 1, abfluss_kristall: 2 })], { spdMod: 1.1 }),
  S('kosmokacke', 'Kosmokacke', 'kosmos', 'mythical', 3,
    { body: 'tower', color: '#1a0a3a', coils: 6, eyes: 5, eyeSize: 0.7, mouth: 'grin', extras: ['stars', 'halo', 'tentacles', 'glow'] },
    ['Meteoritenschauer', 'Schwarzes Loch'], 'Ihre Größe ist relativ. Ihr Gestank absolut.', [], { atkMod: 1.2, spdMod: 1.1 }),

  // --- Fastfood-Linien ---
  S('pizzawurst', 'Pizzawurst', 'erde', 'common', 1,
    { body: 'sausage', color: '#b8642a', coils: 2, eyes: 2, eyeSize: 1, mouth: 'grin', extras: ['pepperoni'] },
    ['Käsestrang'], 'Mit extra Käse. Und extra Schimmel.',
    [e('peperoni_pruegler', 8, { ballaststoff: 2, stinkessenz: 1 })]),
  S('peperoni_pruegler', 'Peperoni-Prügler', 'feuer', 'uncommon', 2,
    { body: 'swirl', color: '#a8441a', coils: 4, eyes: 2, eyeSize: 0.8, mouth: 'teeth', extras: ['pepperoni', 'arms', 'flames'] },
    ['Käsestrang', 'Peperoni-Hagel'], 'Prügelt sich durch jede Pizzeria.', [], { atkMod: 1.15 }),
  S('burgerbrocken', 'Burgerbrocken', 'erde', 'common', 1,
    { body: 'blob', color: '#7a4a1a', coils: 2, eyes: 2, eyeSize: 1, mouth: 'teeth', extras: ['bun'] },
    ['Pattyschlag'], 'Doppelt gebraten, einfach verdaut.',
    [e('doppelwhopper_wurst', 10, { darmflora: 2, ballaststoff: 2 })], { hpMod: 1.15 }),
  S('doppelwhopper_wurst', 'Doppelburger-Wurst', 'erde', 'rare', 2,
    { body: 'cube', color: '#6a3a10', coils: 3, eyes: 2, eyeSize: 0.9, mouth: 'grin', extras: ['bun', 'arms', 'hat'] },
    ['Pattyschlag', 'Fettfontäne'], 'Mit Extra-Soße aus unbekannter Quelle.', [], { hpMod: 1.3 }),

  // --- Spezialformen (Mutationskombinationen) ---
  S('dampfhaufen', 'Dampfhaufen', 'eis', 'epic', 3,
    { body: 'swirl', color: '#8a6a6a', coils: 5, eyes: 2, eyeSize: 1, mouth: 'o', extras: ['steam', 'flames', 'crystals'] },
    ['Dampfwalze', 'Frostnova', 'Flammenring'], 'Feuer und Eis in einem Haufen. Physiker weinen.', [], { special: true, dual: ['feuer', 'eis'] }),
  S('plutonium_prinz', 'Plutonium-Prinz', 'radio', 'legendary', 3,
    { body: 'tower', color: '#8aa020', coils: 5, eyes: 2, eyeSize: 0.9, mouth: 'grin', extras: ['crown', 'glow', 'sparkle', 'monocle'] },
    ['Kernschmelze', 'Goldregen'], 'Strahlend reich. Reich strahlend.', [], { special: true, atkMod: 1.15, dual: ['radio', 'gold'] }),
  S('supraleiter_sepp', 'Supraleiter-Sepp', 'strom', 'epic', 3,
    { body: 'tower', color: '#4a7aa8', coils: 5, eyes: 2, eyeSize: 1, mouth: 'teeth', extras: ['bolts', 'crystals', 'antenna'] },
    ['Kettenblitz', 'Frostnova'], 'Leitet Strom ohne Widerstand. Und Gestank ohne Grenzen.', [], { special: true, spdMod: 1.3, dual: ['strom', 'eis'] }),
  S('sonnenkoenig', 'Sonnenkönig-Schiss', 'gold', 'mythical', 4,
    { body: 'swirl', color: '#ffb020', coils: 6, eyes: 2, eyeSize: 1, mouth: 'grin', extras: ['halo', 'crown', 'stars', 'sparkle', 'glow'] },
    ['Goldregen', 'Sonnensturm'], 'Der Absolutismus der Ausscheidung.', [], { special: true, hpMod: 1.2, dual: ['gold', 'kosmos'] }),
  S('der_letzte_schiss', 'Der Letzte Schiss', 'kosmos', 'mythical', 4,
    { body: 'tower', color: '#0a0010', coils: 7, eyes: 1, eyeSize: 2, mouth: 'fangs', extras: ['horns', 'stars', 'wings', 'halo', 'tentacles', 'glow'] },
    ['Schwarzes Loch', 'Höllenfeuer', 'Das Ende'], 'THE LAST SHIT. Nach ihm kommt nichts mehr.', [], { special: true, atkMod: 1.3, hpMod: 1.2, dual: ['daemon', 'kosmos'] }),
  ...EXPANDED_SPECIES,
];

// alternative evolution paths added to original species
const EXTRA_EDGES = {
  mini_kack: [
    e('giftbrut', 6, { stinkessenz: 1 }, { fed: { el: 'gift', count: 6 } }),
    e('lava_kack', 6, { ballaststoff: 1 }, { fed: { el: 'feuer', count: 6 } }),
    e('eisbrut', 6, { darmflora: 1 }, { fed: { el: 'eis', count: 6 } }),
  ],
  kackbrutal: [e('koenigskack', 20, { porzellan_splitter: 2, evolutionsstein: 1 }, { fusions: 1 })],
  brennender_haufen: [e('vulkan_kack', 15, { evolutionsstein: 1 })],
  goldnugget: [e('koenigskack', 18, { evolutionsstein: 1, goldener_schleim: 1 }, { minTier: 'selten' })],
};
for (const [id, edges] of Object.entries(EXTRA_EDGES)) LIST.find((s) => s.id === id).evolutions.push(...edges);

LIST.forEach((s, i) => { s.dex = i + 1; });

export const SPECIES = Object.fromEntries(LIST.map((s) => [s.id, s]));
export const SPECIES_LIST = LIST;

export function getSpecies(id) {
  return SPECIES[id] || null;
}

// Base species produced from a dominant element (with minimum weight needed).
export const ELEMENT_BASE = {
  erde: { species: 'mini_kack', min: 0 },
  gift: { species: 'stinkewurst', min: 2 },
  feuer: { species: 'chili_koettel', min: 2 },
  eis: { species: 'frostbroeckchen', min: 2 },
  strom: { species: 'zappelwurst', min: 3 },
  schleim: { species: 'schleimi', min: 2 },
  radio: { species: 'gluehwuerstchen', min: 3 },
  daemon: { species: 'teufelskoettel', min: 4 },
  gold: { species: 'goldnugget', min: 5 },
  kosmos: { species: 'sternenschiss', min: 6 },
};

export function dexNumber(id) {
  const s = SPECIES[id];
  return s ? '#' + String(s.dex).padStart(3, '0') : '#???';
}

// Which species evolve into this one (for Kackdex display)
export function evolvesFrom(id) {
  return LIST.filter((s) => s.evolutions.some((ev) => ev.to === id)).map((s) => s.id);
}

// Visible rarity tier of a species: the six item rarities plus two creature-only tiers.
// Divine = mythical final forms (stage 4); Secret = secret species. scale drives the creature size.
export const RARITY_TIERS = {
  common:    { name: 'Common',    de: 'Gewöhnlich',   color: '#8a8a74', scale: 0.7,  size: 'sehr klein' },
  uncommon:  { name: 'Uncommon',  de: 'Ungewöhnlich', color: '#6fd35a', scale: 0.95, size: 'etwas größer' },
  rare:      { name: 'Rare',      de: 'Selten',       color: '#4aa8ff', scale: 1.2,  size: 'deutlich größer' },
  epic:      { name: 'Epic',      de: 'Episch',       color: '#c46bff', scale: 1.45, size: 'groß' },
  legendary: { name: 'Legendary', de: 'Legendär',     color: '#ffb52e', scale: 1.75, size: 'sehr groß' },
  mythical:  { name: 'Mythical',  de: 'Mythisch',     color: '#ff4f6d', scale: 2.05, size: 'riesig' },
  divine:    { name: 'Divine',    de: 'Göttlich',     color: '#fff3a0', scale: 2.4,  size: 'extrem riesig' },
  secret:    { name: 'Secret',    de: 'Geheim',       color: '#8a2aff', scale: 2.8,  size: 'außergewöhnlich gigantisch' },
};
export const TIER_KEYS = Object.keys(RARITY_TIERS);
export const isDivine = (sp) => sp.rarity === 'mythical' && sp.stage >= 4 && !sp.secret;
export function rarityTier(speciesOrId) {
  const sp = typeof speciesOrId === 'string' ? SPECIES[speciesOrId] : speciesOrId;
  if (!sp) return 'common';
  return sp.secret ? 'secret' : isDivine(sp) ? 'divine' : sp.rarity;
}
