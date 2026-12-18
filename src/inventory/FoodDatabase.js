// All items: foods (for feeding/production), evolution materials, fusion materials, mutagens.

export const RARITIES = {
  common:    { name: 'Common',    de: 'Gewöhnlich',   color: '#8a8a74', order: 0, weight: 100 },
  uncommon:  { name: 'Uncommon',  de: 'Ungewöhnlich', color: '#6fd35a', order: 1, weight: 45 },
  rare:      { name: 'Rare',      de: 'Selten',       color: '#4aa8ff', order: 2, weight: 18 },
  epic:      { name: 'Epic',      de: 'Episch',       color: '#c46bff', order: 3, weight: 6 },
  legendary: { name: 'Legendary', de: 'Legendär',     color: '#ffb52e', order: 4, weight: 1.6 },
  mythical:  { name: 'Mythical',  de: 'Mythisch',     color: '#ff4f6d', order: 5, weight: 0.35 },
};
export const RARITY_KEYS = Object.keys(RARITIES);

export const ELEMENTS = {
  erde:    { name: 'Erde',       color: '#8b5a2b', icon: '🟤' },
  gift:    { name: 'Gift',       color: '#9b4dd1', icon: '🟣' },
  feuer:   { name: 'Feuer',      color: '#ff5a1f', icon: '🔥' },
  eis:     { name: 'Eis',        color: '#8fe3ff', icon: '❄️' },
  strom:   { name: 'Strom',      color: '#ffe733', icon: '⚡' },
  schleim: { name: 'Schleim',    color: '#7cff4f', icon: '🟢' },
  radio:   { name: 'Radioaktiv', color: '#b6ff00', icon: '☢️' },
  daemon:  { name: 'Dämonisch',  color: '#d1121f', icon: '😈' },
  gold:    { name: 'Gold',       color: '#ffd23f', icon: '🪙' },
  kosmos:  { name: 'Kosmisch',   color: '#6a4dff', icon: '🌌' },
  // creature-only elements (secondary elements of species, enemies; no food)
  wasser:  { name: 'Wasser',     color: '#3a8aff', icon: '💧' },
  schatten:{ name: 'Schatten',   color: '#4a2a6a', icon: '🌑' },
  licht:   { name: 'Licht',      color: '#fff3a0', icon: '✨' },
  seuche:  { name: 'Seuche',     color: '#8a9a2a', icon: '🦠' },
};

export const CATEGORIES = {
  food:     'Lebensmittel',
  material: 'Evolutionsmaterial',
  mutagen:  'Mutagen',
  fusion:   'Fusionsmaterial',
  training: 'Trainingsitem',
};

// how many of one item fit in the inventory
export const STACK = { common: 99, uncommon: 99, rare: 50, epic: 25, legendary: 10, mythical: 5 };

// props: production modifiers. element: element weights. mutation: chance per mutation key.
// species: hint toward a specific base species when eaten in quantity.
const F = (id, name, icon, rarity, description, opts = {}) => ({
  id, name, icon, rarity, description, category: 'food',
  usage: 'Füttern: Mensch (Produktion) oder Kreatur im Labor (XP).',
  props: { size: 0, hp: 0, atk: 0, spd: 0, ...(opts.props || {}) },
  element: opts.element || {},
  mutation: opts.mutation || {},
  species: opts.species || null,
  xp: opts.xp ?? 20,
  value: opts.value ?? 5,
});

const M = (id, name, icon, rarity, description, usage, value) => ({
  id, name, icon, rarity, description, category: 'material', usage,
  props: { size: 0, hp: 0, atk: 0, spd: 0 }, element: {}, mutation: {}, species: null, xp: 0, value,
});

const FU = (id, name, icon, rarity, description, usage, value, fusion = {}) => ({
  id, name, icon, rarity, description, category: 'fusion', usage, fusion,
  props: { size: 0, hp: 0, atk: 0, spd: 0 }, element: {}, mutation: {}, species: null, xp: 0, value,
});

const MU = (id, name, icon, rarity, mutationKey, description, value) => ({
  id, name, icon, rarity, description, category: 'mutagen',
  usage: `Labor: verleiht einer Kreatur die Mutation „${mutationKey}“.`,
  grants: mutationKey,
  props: { size: 0, hp: 0, atk: 0, spd: 0 }, element: {}, mutation: {}, species: null, xp: 0, value,
});

const LIST = [
  // ---------- Foods ----------
  F('normales_essen', 'Normales Essen', '🍽️', 'common', 'Ein Teller Irgendwas. Schmeckt nach Mittwoch.', { element: { erde: 2 }, props: { hp: 6 }, xp: 15, value: 2 }),
  F('pommes_rest', 'Pommes-Rest', '🍟', 'common', 'Kalt, labberig, unter dem Sofa gefunden.', { element: { erde: 1 }, props: { spd: 0.3 }, xp: 12, value: 2 }),
  F('dosenbohnen', 'Dosenbohnen', '🥫', 'common', 'Der Treibstoff legendärer Fürze.', { element: { erde: 2 }, props: { spd: 0.6, hp: 2 }, xp: 15, value: 3 }),
  F('matschbanane', 'Matschbanane', '🍌', 'common', 'Mehr braun als gelb. Perfekt.', { element: { schleim: 1, erde: 1 }, props: { hp: 3 }, xp: 12, value: 2 }),
  F('kaffee_drei_tage', '3 Tage alter Kaffee', '☕', 'common', 'Hat eine eigene Haut entwickelt.', { element: { strom: 1 }, props: { spd: 0.8 }, xp: 14, value: 3 }),
  F('verdorbene_pizza', 'Verdorbene Pizza', '🍕', 'uncommon', 'Der Schimmel bildet ein Gesicht. Es lächelt.', { element: { erde: 2, gift: 1 }, props: { atk: 2, hp: 4 }, species: 'pizzawurst', xp: 25, value: 6 }),
  F('alter_burger', 'Alter Burger', '🍔', 'uncommon', 'Aus dem letzten Jahrtausend. Unverändert.', { element: { erde: 3 }, props: { hp: 10, size: 0.08 }, species: 'burgerbrocken', xp: 25, value: 6 }),
  F('schimmelkaese', 'Schimmelkäse', '🧀', 'uncommon', 'Mehr Schimmel als Käse. Bewegt sich leicht.', { element: { gift: 3 }, mutation: { giftig: 0.25 }, props: { atk: 1 }, xp: 25, value: 7 }),
  F('schleimige_wuerstchen', 'Schleimige Würstchen', '🌭', 'uncommon', 'Glänzen verdächtig im Dunkeln.', { element: { schleim: 3 }, mutation: { schleim: 0.25 }, props: { hp: 5 }, xp: 25, value: 7 }),
  F('chili_schote', 'Teufels-Chili', '🌶️', 'uncommon', 'Schärfegrad: Vulkan.', { element: { feuer: 3 }, mutation: { feuer: 0.2 }, props: { atk: 3 }, xp: 25, value: 7 }),
  F('gefrorene_suppe', 'Gefrorene Suppe', '🧊', 'uncommon', 'Seit 1987 im Tiefkühler.', { element: { eis: 3 }, mutation: { eis: 0.2 }, props: { hp: 6 }, xp: 25, value: 7 }),
  F('ewiges_fischstaebchen', 'Ewiges Fischstäbchen', '🐟', 'uncommon', 'Es riecht nach Hafen und Verzweiflung.', { element: { gift: 2, eis: 1 }, props: { atk: 1, hp: 3 }, xp: 22, value: 6 }),
  F('batterie_limo', 'Batterie-Limo', '🔋', 'rare', 'Prickelt. Auf der Zunge. Und im Herzen.', { element: { strom: 4 }, mutation: { elektrisch: 0.3 }, props: { spd: 1.2 }, xp: 40, value: 14 }),
  F('radioaktive_bratwurst', 'Radioaktive Bratwurst', '☢️', 'rare', 'Leuchtet grün. Wärmt von innen.', { element: { radio: 4 }, mutation: { radioaktiv: 0.35 }, props: { atk: 4, size: 0.1 }, xp: 40, value: 15 }),
  F('verfluchtes_sushi', 'Verfluchtes Sushi', '🍣', 'rare', 'Flüstert nachts deinen Namen.', { element: { daemon: 4 }, mutation: { daemonisch: 0.3 }, props: { atk: 4 }, xp: 40, value: 15 }),
  F('glibber_pudding', 'Glibber-Pudding', '🍮', 'rare', 'Wackelt auch, wenn niemand hinsieht.', { element: { schleim: 4 }, mutation: { schleim: 0.4 }, props: { hp: 12 }, xp: 40, value: 13 }),
  F('lava_limo', 'Lava-Limo', '🧃', 'rare', 'Mit echten Gesteinsbrocken.', { element: { feuer: 4 }, mutation: { feuer: 0.35 }, props: { atk: 5 }, xp: 40, value: 14 }),
  F('yeti_eis', 'Yeti-Eis', '🍦', 'rare', 'Mit Fell-Streuseln.', { element: { eis: 4 }, mutation: { eis: 0.35 }, props: { hp: 10 }, xp: 40, value: 14 }),
  F('uran_muesli', 'Uran-Müsli', '🥣', 'epic', 'Das Frühstück der Kernkraftwerker.', { element: { radio: 6 }, mutation: { radioaktiv: 0.6 }, props: { atk: 6, size: 0.15 }, xp: 70, value: 30 }),
  F('hoellen_hotdog', 'Höllen-Hotdog', '👹', 'epic', 'Direkt vom Grill des Teufels.', { element: { daemon: 5, feuer: 2 }, mutation: { daemonisch: 0.5, feuer: 0.2 }, props: { atk: 7 }, xp: 70, value: 32 }),
  F('goldenes_ei', 'Goldenes Ei', '🥚', 'epic', 'Wurde von einer sehr reichen Henne gelegt.', { element: { gold: 6 }, mutation: { golden: 0.45 }, props: { hp: 15 }, xp: 70, value: 40 }),
  F('omas_eintopf', 'Omas Geheimeintopf', '🍲', 'legendary', 'Das Rezept nahm sie mit ins Grab. Fast.', { element: { erde: 6 }, props: { hp: 40, atk: 10, spd: 1, size: 0.2 }, xp: 140, value: 80 }),
  F('sternenstaub_keks', 'Sternenstaub-Keks', '🍪', 'legendary', 'Gebacken im Kern einer Supernova.', { element: { kosmos: 7 }, mutation: { kosmisch: 0.5 }, props: { atk: 8, hp: 20 }, xp: 140, value: 90 }),
  F('pilzpfanne', 'Pilzpfanne', '🍄', 'common', 'Selbst gesammelt. Hinter der Kläranlage.', { element: { gift: 2 }, props: { hp: 3 }, species: 'pilz_kack', xp: 15, value: 3 }),
  F('riesen_doener', 'Riesen-Döner', '🥙', 'uncommon', 'Mit allem. Und scharf. Und nochmal mit allem.', { element: { erde: 4 }, props: { hp: 12, size: 0.15 }, species: 'mega_kack', xp: 28, value: 7 }),
  F('kaktus_salat', 'Kaktus-Salat', '🌵', 'uncommon', 'Gesund. Leider mit Stacheln.', { element: { erde: 2 }, props: { atk: 3 }, species: 'stachel_kack', xp: 24, value: 6 }),
  F('knochenbruehe', 'Knochenbrühe', '🦴', 'uncommon', 'Die Knochen sind noch drin.', { element: { erde: 2, daemon: 1 }, props: { hp: 6 }, species: 'knochen_kack', xp: 24, value: 6 }),
  F('gammelfleisch', 'Gammelfleisch', '🥩', 'uncommon', 'Abgelaufen seit der letzten Eiszeit.', { element: { gift: 3 }, mutation: { giftig: 0.15 }, props: { hp: 5 }, species: 'zombie_kack', xp: 24, value: 6 }),
  F('tintenfisch_ringe', 'Tintenfisch-Ringe', '🦑', 'uncommon', 'Die Ringe bewegen sich noch.', { element: { schleim: 3 }, props: { hp: 4 }, species: 'tentakel_kack', xp: 24, value: 7 }),
  F('rohes_huhn', 'Rohes Hühnchen', '🍗', 'rare', 'Nicht durchgebraten. Mutig.', { element: { gift: 3 }, mutation: { salmonellen: 0.35 }, props: { atk: 3, hp: 4 }, species: 'salmonellen_kack', xp: 40, value: 15 }),
  F('scharfe_currywurst', 'Extrascharfe Currywurst', '🍛', 'rare', 'Schärfegrad 11. Für danach gibt es keine Creme.', { element: { feuer: 3 }, mutation: { haemorrhoiden: 0.35 }, props: { atk: 4 }, species: 'haemorrhoiden_kack', xp: 40, value: 15 }),
  F('kristallzucker', 'Kristallzucker-Brocken', '🍬', 'rare', 'Funkelt. Knackt zwischen den Zähnen.', { element: { eis: 3 }, props: { hp: 8 }, species: 'kristall_kack', xp: 38, value: 13 }),
  F('mikrochips', 'Mikrochips', '💾', 'rare', 'Wie Kartoffelchips, nur aus Silizium.', { element: { strom: 4 }, mutation: { elektrisch: 0.2 }, props: { spd: 1 }, species: 'cyber_kack', xp: 40, value: 14 }),
  F('schattenpilz', 'Schattenpilz', '🌑', 'rare', 'Wächst nur, wenn niemand hinsieht.', { element: { daemon: 3 }, props: { atk: 4 }, species: 'schatten_kack', xp: 40, value: 15 }),
  F('alien_glibber', 'Alien-Glibber', '👽', 'epic', 'Vom Mars importiert. Zoll nicht bezahlt.', { element: { kosmos: 4, schleim: 1 }, mutation: { kosmisch: 0.2 }, props: { spd: 0.8, hp: 8 }, species: 'alien_kack', xp: 70, value: 30 }),
  F('einhorn_muesli', 'Einhorn-Müsli', '🦄', 'legendary', 'Mit echtem Regenbogen. Kaum Ballaststoffe.', { element: { gold: 5 }, mutation: { golden: 0.3 }, props: { hp: 20, atk: 6 }, species: 'regenbogen_kack', xp: 140, value: 85 }),
  F('schwarzes_loch_burrito', 'Schwarzes-Loch-Burrito', '🌯', 'mythical', 'Unendlich dicht. Unendlich lecker.', { element: { kosmos: 8, daemon: 4 }, mutation: { kosmisch: 0.8, daemonisch: 0.5 }, props: { atk: 14, hp: 40, size: 0.4 }, xp: 300, value: 250 }),

  // ---------- Evolution materials ----------
  M('ballaststoff', 'Ballaststoff-Konzentrat', '🌾', 'common', 'Hält alles in Bewegung.', 'Evolutionsmaterial für frühe Stufen.', 3),
  M('darmflora', 'Darmflora-Kultur', '🦠', 'uncommon', 'Milliarden kleiner Helfer in einem Glas.', 'Evolutionsmaterial für Stufe 2 und 3.', 8),
  M('stinkessenz', 'Stinkessenz', '💨', 'uncommon', 'Konzentrierter Gestank. Nicht öffnen.', 'Evolutionsmaterial für Gift- und Furz-Linien.', 8),
  M('abfluss_kristall', 'Abfluss-Kristall', '💎', 'rare', 'Wächst nur in sehr alten Rohren.', 'Evolutionsmaterial für Stufe 3.', 20),
  M('porzellan_splitter', 'Porzellansplitter', '🚽', 'rare', 'Ein Stück eines heiligen Throns.', 'Evolutionsmaterial für Thron-Linien.', 20),
  M('kloburste_macht', 'Klobürste der Macht', '🪥', 'epic', 'Wer sie führt, beherrscht die Kanalisation.', 'Seltenes Evolutionsmaterial.', 45),
  M('goettliches_klopapier', 'Göttliches Klopapier', '🧻', 'legendary', 'Vierlagig. Von Engeln gesteppt.', 'Legendäres Evolutionsmaterial für Stufe 4.', 100),
  M('bakterienextrakt', 'Bakterienextrakt', '🧫', 'rare', 'Eine Petrischale voller Ärger.', 'Evolutionsmaterial für Seuchen- und Salmonellen-Linien.', 22),
  M('daemonenstaub', 'Dämonenstaub', '🖤', 'rare', 'Riecht nach Schwefel und schlechtem Gewissen.', 'Evolutionsmaterial für Dämonen-, Knochen- und Höllen-Linien.', 24),
  M('evolutionsstein', 'Evolutionsstein', '🪨', 'epic', 'Ein uralter Nierenstein voller Energie.', 'Universelles Material für besondere Evolutionswege.', 45),
  M('kosmischer_pfropfen', 'Kosmischer Pfropfen', '🌌', 'mythical', 'Verstopft ein schwarzes Loch.', 'Mythisches Material für die ultimativen Formen.', 220),

  // ---------- Fusion materials ----------
  FU('fusionskern', 'Fusionskern', '⚛️', 'rare', 'Ein instabiler Kern. Brummt beim Halten.', 'Fusionslabor: +6 % Chance auf bessere Fusionsstufen.', 25, { boost: 6 }),
  FU('dna_probe', 'DNA-Probe', '🧬', 'rare', 'Abstrich von einer sehr verdächtigen Stelle.', 'Fusionslabor: Ergebnis erbt alle Eigenschaften beider Eltern.', 25, { keepTraits: true }),
  FU('goldener_schleim', 'Goldener Schleim', '🍯', 'epic', 'Glänzt, klebt und kostet ein Vermögen.', 'Fusionslabor: +4 % Chance und +50 % Kackcoins aus Duplikaten. Auch Evolutionsmaterial.', 40, { boost: 4, coinBonus: 0.5 }),
  FU('kosmischer_kristall', 'Kosmischer Kristall', '🔷', 'legendary', 'Gefallen aus einer Galaxie mit Durchfall.', 'Fusionslabor: +12 % Chance auf bessere Stufen. Auch Evolutionsmaterial.', 90, { boost: 12 }),
  FU('toilettenessenz', 'Legendäre Toilettenessenz', '🏺', 'legendary', 'Destilliert aus dem ersten Klo der Menschheit.', 'Fusionslabor: garantiert mindestens eine epische Fusion.', 150, { minTier: 'episch' }),

  // ---------- Training items ----------
  { ...M('kack_protein', 'Kack-Protein', '🥤', 'rare', 'Ein Shake aus 100 % Ballaststoff-Isolat.', 'Trainingszentrum: verdoppelt Werte und XP eines laufenden Trainings.', 30), category: 'training' },
  { ...M('turbo_pflaume', 'Turbo-Pflaume', '🫐', 'epic', 'Wirkt sofort. Wirklich sofort.', 'Trainingszentrum: beendet ein laufendes Training sofort.', 45), category: 'training' },
  { ...M('entwicklungskern', 'Entwicklungs-Kern', '🌟', 'epic', 'Ein pulsierender Kern aus verdichteter Erfahrung.', 'Fähigkeitenbaum: +1 Fähigkeitspunkt für eine Kreatur. Aus Dungeon-Truhen und Boss-Raids.', 60), category: 'training' },

  // ---------- Mutagens ----------
  MU('mutagen_radioaktiv', 'Uran-Brocken', '🟩', 'rare', 'radioaktiv', 'Summt leise. Nicht ablecken.', 25),
  MU('mutagen_giftig', 'Giftfläschchen', '🧪', 'rare', 'giftig', 'Etikett: „Auf keinen Fall trinken“.', 25),
  MU('mutagen_feuer', 'Feuerherz', '❤️‍🔥', 'rare', 'feuer', 'Pocht heiß in der Hand.', 25),
  MU('mutagen_eis', 'Ewiges Eis', '❄️', 'rare', 'eis', 'Schmilzt niemals. Auch nicht im Mund.', 25),
  MU('mutagen_elektrisch', 'Blitz im Glas', '⚡', 'rare', 'elektrisch', 'Gefangen bei einem Gewitter über dem Klärwerk.', 25),
  MU('mutagen_schleim', 'Urschleim', '🟢', 'rare', 'schleim', 'Der Ursprung allen Glibbers.', 25),
  MU('mutagen_daemonisch', 'Dämonenhorn', '😈', 'epic', 'daemonisch', 'Noch warm.', 50),
  MU('mutagen_golden', 'Goldbarren', '🪙', 'epic', 'golden', '24 Karat. Leicht angeknabbert.', 50),
  MU('salmonellenkapsel', 'Salmonellenkapsel', '💊', 'epic', 'salmonellen', 'Inhalt: Hühnchen-Saft, ungekühlt.', 60),
  MU('haemorrhoiden_elixier', 'Hämorrhoiden-Elixier', '🧴', 'epic', 'haemorrhoiden', 'Zum äußerlichen Gebrauch. Leider getrunken.', 60),
  MU('mutagen_kosmisch', 'Meteoritensplitter', '☄️', 'legendary', 'kosmisch', 'Kam vom Himmel direkt ins Klo.', 90),
];

// every item gets a shop price (Kackcoins) and a stack size
const PRICE_MULT = { food: 3, material: 3.5, mutagen: 4, fusion: 4 };
for (const it of LIST) {
  it.price = Math.max(5, Math.round(it.value * (PRICE_MULT[it.category] || 3)));
  it.stack = STACK[it.rarity];
  it.sellable = true;
}

export const ITEMS = Object.fromEntries(LIST.map((it) => [it.id, it]));
export const ITEM_IDS = LIST.map((it) => it.id);

export function getItem(id) {
  return ITEMS[id] || null;
}

export function itemsByRarity(rarity) {
  return LIST.filter((it) => it.rarity === rarity);
}

// Random loot pick. luck shifts weight toward rarer tiers (0 = base).
export function rollLoot(rng = Math.random, luck = 0, minRarity = 'common') {
  const minOrder = RARITIES[minRarity].order;
  const tiers = RARITY_KEYS.filter((k) => RARITIES[k].order >= minOrder);
  const weights = tiers.map((k) => RARITIES[k].weight * Math.pow(1 + luck, RARITIES[k].order));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  let tier = tiers[tiers.length - 1];
  for (let i = 0; i < tiers.length; i++) {
    r -= weights[i];
    if (r <= 0) { tier = tiers[i]; break; }
  }
  const pool = itemsByRarity(tier);
  // foods are dropped more often than materials/mutagens
  const pw = pool.map((it) => (it.category === 'food' ? 3 : it.category === 'material' ? 1.6 : 1));
  let r2 = rng() * pw.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r2 -= pw[i];
    if (r2 <= 0) return pool[i].id;
  }
  return pool[pool.length - 1].id;
}
