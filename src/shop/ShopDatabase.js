// KACKROYALE MARKET: catalog of everything that can be bought, grouped in shop categories.
import { ITEMS, RARITIES } from '../inventory/FoodDatabase.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';

export const SHOP_CATEGORIES = [
  ['angebote', 'Angebote', '🔥'],
  ['kreaturen', 'Kackwurst-Kreaturen', '💩'],
  ['lebensmittel', 'Lebensmittel', '🍔'],
  ['evolution', 'Evolutionsmaterialien', '🪨'],
  ['mutation', 'Mutationsmaterialien', '🧪'],
  ['fusion', 'Fusion-Materialien', '⚛️'],
  ['skins', 'Skins', '🎨'],
  ['accessoires', 'Accessoires', '🎩'],
  ['spezial', 'Spezialgegenstände', '✨'],
  ['booster', 'Booster', '🚀'],
  ['premium', 'Premium', '💠'],
  ['verkaufen', 'Verkaufen', '💰'],
];

const ITEM_CAT = { food: 'lebensmittel', material: 'evolution', mutagen: 'mutation', fusion: 'fusion' };
const CAPSULE_PRICE = { common: 120, uncommon: 220, rare: 450, epic: 900 };
const CAPSULES = ['mini_kack', 'stinkewurst', 'chili_koettel', 'frostbroeckchen', 'schleimi', 'pizzawurst', 'burgerbrocken', 'pilz_kack',
  'zappelwurst', 'gluehwuerstchen', 'mega_kack', 'stachel_kack', 'knochen_kack', 'zombie_kack', 'tentakel_kack',
  'teufelskoettel', 'goldnugget', 'kristall_kack', 'cyber_kack', 'schatten_kack', 'alien_kack', 'salmonellen_kack', 'haemorrhoiden_kack',
  'sternenschiss', 'regenbogen_kack'];
const PREMIUM_MUTAGENS = ['salmonellenkapsel', 'haemorrhoiden_elixier', 'mutagen_kosmisch'];

export const SPECIALS = {
  xp_trank:      { name: 'XP-Trank', icon: '🧃', rarity: 'rare', desc: '+600 XP für deine aktive Kackwurst.', price: { coins: 160 }, needsCreature: true },
  trait_wuerfel: { name: 'Eigenschafts-Würfel', icon: '🎲', rarity: 'epic', desc: 'Würfelt die Eigenschaften deiner aktiven Kackwurst neu (2–3 Stück).', price: { coins: 240 }, needsCreature: true },
  gluecks_klo:   { name: 'Glücks-Klo', icon: '🚽', rarity: 'epic', desc: 'Überraschungsbox: 3 Gegenstände, mindestens selten.', price: { coins: 320 } },
  futter_paket:  { name: 'Futter-Paket', icon: '📦', rarity: 'uncommon', desc: '5 zufällige Lebensmittel.', price: { coins: 110 } },
  mythos_kapsel: { name: 'Mythos-Kapsel', icon: '🥚', rarity: 'mythical', desc: 'Eine zufällige legendäre Kackwurst (Level 10).', price: { crystals: 25 }, premium: true },
};

export const BOOSTERS = {
  coins: { name: 'Kackcoin-Booster', icon: '🪙', rarity: 'rare', desc: 'Doppelte Kackcoins in den nächsten 3 Arena-Runden.', price: { coins: 260 }, runs: 3 },
  xp:    { name: 'XP-Booster', icon: '📈', rarity: 'rare', desc: 'Doppelte XP in den nächsten 3 Arena-Runden.', price: { coins: 260 }, runs: 3 },
  luck:  { name: 'Glücks-Booster', icon: '🍀', rarity: 'epic', desc: 'Viel bessere Beute in den nächsten 3 Arena-Runden.', price: { coins: 320 }, runs: 3 },
  elite: { name: 'Elite-Lockstoff', icon: '💠', rarity: 'epic', desc: 'Mehr Elite-Gegner (Kristalle!) in den nächsten 3 Runden.', price: { crystals: 2 }, runs: 3 },
};

export const LEGENDARY_CAPSULE_POOL = ['gottkacke', 'klo_titan', 'hoellenhaufen', 'donnerdarm', 'kernschmelzer', 'goldener_thron', 'frostgott', 'koenigskack'];

function buildCatalog() {
  const list = [];
  for (const it of Object.values(ITEMS)) {
    const order = RARITIES[it.rarity].order;
    const premium = order >= 4 || PREMIUM_MUTAGENS.includes(it.id);
    list.push({
      key: `item:${it.id}`, kind: 'item', ref: it.id, cat: premium ? 'premium' : ITEM_CAT[it.category],
      name: it.name, icon: it.icon, rarity: it.rarity, desc: it.description,
      price: premium ? { crystals: Math.max(2, Math.ceil(it.price / 110)) } : { coins: it.price },
    });
  }
  for (const id of CAPSULES) {
    const sp = getSpecies(id);
    const price = CAPSULE_PRICE[sp.rarity] ? { coins: CAPSULE_PRICE[sp.rarity] } : { crystals: 12 };
    list.push({ key: `creature:${id}`, kind: 'creature', ref: id, cat: 'kreaturen', name: `${sp.name}-Kapsel`, icon: '🥚', rarity: sp.rarity, desc: `Schlüpft als ${sp.name} (Level 3). ${sp.description}`, price, thumb: id });
  }
  for (const [id, s] of Object.entries(SKINS)) {
    if (s.exclusive) continue;
    list.push({ key: `skin:${id}`, kind: 'skin', ref: id, cat: s.price.crystals ? 'premium' : 'skins', name: `Skin: ${s.name}`, icon: '🎨', rarity: s.rarity, desc: 'Dauerhaft freigeschaltet. In der Kollektion auf jede Kackwurst anwendbar.', price: s.price, color: s.color });
  }
  for (const [id, a] of Object.entries(ACCESSORIES)) {
    list.push({ key: `acc:${id}`, kind: 'accessory', ref: id, cat: a.price.crystals ? 'premium' : 'accessoires', name: a.name, icon: a.icon, rarity: a.rarity, desc: 'Dauerhaft freigeschaltet. In der Kollektion anlegen.', price: a.price });
  }
  for (const [id, s] of Object.entries(SPECIALS)) list.push({ key: `special:${id}`, kind: 'special', ref: id, cat: s.premium ? 'premium' : 'spezial', ...s });
  for (const [id, b] of Object.entries(BOOSTERS)) list.push({ key: `boost:${id}`, kind: 'booster', ref: id, cat: 'booster', ...b });
  return list;
}

export const CATALOG = buildCatalog();
export const CATALOG_BY_KEY = Object.fromEntries(CATALOG.map((e) => [e.key, e]));
