// Shop logic: rotating assortment, daily/special/weekly offers, buying, selling, free daily reward.
import { CATALOG, CATALOG_BY_KEY, LEGENDARY_CAPSULE_POOL } from './ShopDatabase.js';
import { RARITIES, ITEMS, rollLoot } from '../inventory/FoodDatabase.js';
import { Inventory } from '../inventory/Inventory.js';
import { createCreature, addXp, TRAIT_KEYS } from '../creatures/Creature.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { registerCreature } from '../creatures/Kackdex.js';
import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';
import { dayIndex, weekIndex } from '../progression/DailyQuestSystem.js';

const SLOT_HOURS = 6;
export const slotIndex = (now = Date.now()) => Math.floor(now / (SLOT_HOURS * 3600000));

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededList(pool, n, seed) {
  return [...pool].sort((x, y) => hash(x.key + seed) - hash(y.key + seed)).slice(0, n);
}

// rare and better entries rotate daily (about half of them are in stock each day)
export function inAssortment(entry, now = Date.now()) {
  if (entry.cat === 'premium' || entry.kind === 'skin' || entry.kind === 'accessory') return true;
  if (RARITIES[entry.rarity].order <= 1) return true;
  return hash(entry.key + dayIndex(now)) % 2 === 0;
}

const discounted = (price, pct) => Object.fromEntries(Object.entries(price).map(([k, v]) => [k, Math.max(1, Math.round(v * (1 - pct / 100)))]));

// All limited offers currently live. id = unique offer key used for stock tracking.
export function currentOffers(now = Date.now()) {
  const d = dayIndex(now);
  const s = slotIndex(now);
  const w = weekIndex(now);
  const normal = CATALOG.filter((e) => e.cat !== 'premium');
  const rare = CATALOG.filter((e) => RARITIES[e.rarity].order >= 2);
  const daily = seededList(normal, 4, `d${d}`).map((e) => ({ id: `d${d}:${e.key}`, group: 'Tagesangebot', entry: e, discount: 25, stock: 2, price: discounted(e.price, 25) }));
  const special = seededList(normal.filter((e) => !daily.some((o) => o.entry === e)), 2, `s${s}`).map((e) => ({ id: `s${s}:${e.key}`, group: 'Sonderangebot', entry: e, discount: 50, stock: 1, price: discounted(e.price, 50) }));
  const weekly = seededList(rare, 3, `w${w}`).map((e) => ({ id: `w${w}:${e.key}`, group: 'Wochenangebot', entry: e, discount: 35, stock: 1, price: discounted(e.price, 35) }));
  const slotEnds = (s + 1) * SLOT_HOURS * 3600000;
  return { daily, special, weekly, slotEnds };
}

export function findOffer(id, now = Date.now()) {
  const o = currentOffers(now);
  return [...o.daily, ...o.special, ...o.weekly].find((x) => x.id === id) || null;
}

export const boughtCount = (save, offerId) => save.shop.bought[offerId] || 0;

export function canAfford(save, price) {
  return (save.currency >= (price.coins || 0)) && (save.crystals >= (price.crystals || 0));
}

// what blocks a purchase (null = ok)
export function buyBlocker(save, entry, price, offer = null) {
  if (offer && boughtCount(save, offer.id) >= offer.stock) return 'Ausverkauft';
  if (!canAfford(save, price)) return price.crystals ? 'Zu wenig Mutationskristalle' : 'Zu wenig Kackcoins';
  if (entry.kind === 'item' && new Inventory(save).space(entry.ref) <= 0) return 'Stapel voll';
  if (entry.kind === 'skin' && save.cosmetics.skins.includes(entry.ref)) return 'Bereits freigeschaltet';
  if (entry.kind === 'accessory' && save.cosmetics.accessories.includes(entry.ref)) return 'Bereits freigeschaltet';
  if (entry.needsCreature && !save.creatures.some((c) => c.uid === save.activeCreature)) return 'Keine aktive Kackwurst';
  return null;
}

// Buy either an offer (offerId) or a regular assortment entry (key). Returns { ok, reason, text, rare }.
export function buy(save, { key, offerId } = {}, now = Date.now(), rng = Math.random) {
  const offer = offerId ? findOffer(offerId, now) : null;
  const entry = offer ? offer.entry : CATALOG_BY_KEY[key];
  if (!entry) return { ok: false, reason: offerId ? 'Dieses Angebot ist abgelaufen.' : 'Unbekannter Artikel.' };
  if (!offer && !inAssortment(entry, now)) return { ok: false, reason: 'Heute nicht im Sortiment.' };
  const price = offer ? offer.price : entry.price;
  const block = buyBlocker(save, entry, price, offer);
  if (block) return { ok: false, reason: block };

  save.currency -= price.coins || 0;
  save.crystals -= price.crystals || 0;
  let text = entry.name;
  let rare = RARITIES[entry.rarity].order >= 3;
  const inv = new Inventory(save);
  const out = {};
  const active = save.creatures.find((c) => c.uid === save.activeCreature);
  switch (entry.kind) {
    case 'item': inv.add(entry.ref, 1); break;
    case 'creature': {
      const c = createCreature(save.nextUid++, entry.ref, { level: 3, traits: [TRAIT_KEYS[Math.floor(rng() * TRAIT_KEYS.length)]] });
      save.creatures.push(c);
      if (save.activeCreature == null) save.activeCreature = c.uid;
      if (registerCreature(save, c)) { text += ' · Neuer Kackdex-Eintrag!'; rare = true; }
      break;
    }
    case 'skin': save.cosmetics.skins.push(entry.ref); text = `Skin ${SKINS[entry.ref].name} freigeschaltet`; break;
    case 'accessory': save.cosmetics.accessories.push(entry.ref); text = `${ACCESSORIES[entry.ref].name} freigeschaltet`; break;
    case 'booster': save.boosters[entry.ref] = (save.boosters[entry.ref] || 0) + entry.runs; text = `${entry.name} aktiv für ${save.boosters[entry.ref]} Runden`; break;
    case 'special': text = applySpecial(save, entry.ref, active, inv, rng, out) || text; if (entry.ref === 'mythos_kapsel') rare = true; break;
    default: break;
  }
  if (offer) save.shop.bought[offer.id] = boughtCount(save, offer.id) + 1;
  save.stats.shopBuys++;
  return { ok: true, text, rare, items: out.items, ref: entry.ref };
}

function applySpecial(save, id, active, inv, rng, out = {}) {
  if (id === 'xp_trank') {
    const ups = addXp(active, 600);
    return `+600 XP${ups ? ` · Level ${active.level}!` : ''}`;
  }
  if (id === 'trait_wuerfel') {
    const n = 2 + (rng() < 0.4 ? 1 : 0);
    const pool = [...TRAIT_KEYS].sort(() => rng() - 0.5);
    active.traits = pool.slice(0, n);
    return 'Eigenschaften neu gewürfelt';
  }
  if (id === 'gluecks_klo' || id === 'futter_paket') {
    const got = {};
    for (let i = 0; i < (id === 'gluecks_klo' ? 3 : 5); i++) {
      let item = rollLoot(rng, id === 'gluecks_klo' ? 0.6 : 0, id === 'gluecks_klo' ? 'rare' : 'common');
      if (id === 'futter_paket') for (let k = 0; k < 10 && ITEMS[item].category !== 'food'; k++) item = rollLoot(rng, 0);
      if (inv.add(item, 1)) got[item] = (got[item] || 0) + 1;
    }
    out.items = got;
    return Object.entries(got).map(([k, n]) => `${n}× ${ITEMS[k].icon}`).join(' ');
  }
  if (id === 'mythos_kapsel') {
    const sp = LEGENDARY_CAPSULE_POOL[Math.floor(rng() * LEGENDARY_CAPSULE_POOL.length)];
    const c = createCreature(save.nextUid++, sp, { level: 10 });
    save.creatures.push(c);
    registerCreature(save, c);
    return `${getSpecies(sp).name} geschlüpft!`;
  }
  return null;
}

export function sellPrice(itemId) {
  return ITEMS[itemId]?.value || 0;
}

export function sell(save, itemId, n = 1) {
  const it = ITEMS[itemId];
  if (!it || !it.sellable) return { ok: false, reason: 'Nicht verkaufbar.' };
  const inv = new Inventory(save);
  if (inv.isLocked(itemId)) return { ok: false, reason: `${it.name} ist gesperrt. Entsperre es zuerst im Inventar.` };
  if (!inv.remove(itemId, n)) return { ok: false, reason: 'Nicht genug im Inventar.' };
  const coins = sellPrice(itemId) * n;
  save.currency += coins;
  return { ok: true, coins };
}

export const freeRewardReady = (save, now = Date.now()) => save.shop.lastFree !== dayIndex(now);

export function claimFreeReward(save, now = Date.now(), rng = Math.random) {
  if (!freeRewardReady(save, now)) return { ok: false, reason: 'Heute schon abgeholt. Morgen gibt es mehr!' };
  save.shop.lastFree = dayIndex(now);
  const coins = 40 + Math.floor(rng() * 40);
  save.currency += coins;
  const inv = new Inventory(save);
  const items = {};
  for (let i = 0; i < 2; i++) {
    const id = rollLoot(rng, 0.3);
    if (inv.add(id, 1)) items[id] = (items[id] || 0) + 1;
  }
  const crystals = rng() < 0.25 ? 1 : 0;
  save.crystals += crystals;
  return { ok: true, coins, items, crystals };
}

// drop stock counters of offers that are over
export function pruneShop(save, now = Date.now()) {
  const o = currentOffers(now);
  const live = new Set([...o.daily, ...o.special, ...o.weekly].map((x) => x.id));
  for (const k of Object.keys(save.shop.bought)) if (!live.has(k)) delete save.shop.bought[k];
}
