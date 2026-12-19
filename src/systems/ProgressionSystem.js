import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';
// Currencies, player level, upgrades, achievements (with rewards) and highscores.
import { dexProgress, registerCreature } from '../creatures/Kackdex.js';
import { addEgg, EGG_TIERS } from '../progression/EggSystem.js';
import { BASE_SLOTS } from '../lobby/FeedingSystem.js';
import { getSpecies, SPECIES_LIST } from '../creatures/CreatureDatabase.js';
import { createCreature } from '../creatures/Creature.js';
import { ITEMS } from '../inventory/FoodDatabase.js';
import { Inventory } from '../inventory/Inventory.js';

export const CURRENCY = { name: 'Kackcoins', icon: '🪙' };
export const CRYSTALS = { name: 'Mutationskristalle', icon: '💠' };

// ---------- player level ----------
export const PLAYER_MAX_LEVEL = 60;
export const playerXpFor = (level) => Math.round(120 * Math.pow(level, 1.35));

// Adds account XP; every level gives Kackcoins, every 5th level a Mutationskristall. Returns level-ups.
export function addPlayerXp(save, amount) {
  const p = save.player;
  let ups = 0;
  p.xp += Math.max(0, Math.round(amount));
  while (p.level < PLAYER_MAX_LEVEL && p.xp >= playerXpFor(p.level)) {
    p.xp -= playerXpFor(p.level);
    p.level++;
    ups++;
    save.currency += 25 + p.level * 5;
    if (p.level % 5 === 0) save.crystals += 1;
  }
  return ups;
}

// Grants a reward object { coins, crystals, items:{id:n}, skin, accessory, creature }. Returns a short text.
export function grantReward(save, r = {}) {
  const parts = [];
  if (r.coins) { save.currency += r.coins; save.stats.coinsEarned += r.coins; parts.push(`${CURRENCY.icon} ${r.coins}`); }
  if (r.crystals) { save.crystals += r.crystals; save.stats.crystalsEarned += r.crystals; parts.push(`${CRYSTALS.icon} ${r.crystals}`); }
  const inv = new Inventory(save);
  for (const [id, n] of Object.entries(r.items || {})) if (inv.add(id, n)) parts.push(`${n}× ${ITEMS[id].icon} ${ITEMS[id].name}`);
  if (r.skin && !save.cosmetics.skins.includes(r.skin)) { save.cosmetics.skins.push(r.skin); parts.push(`Skin „${SKINS[r.skin]?.name || r.skin}“`); }
  if (r.accessory && !save.cosmetics.accessories.includes(r.accessory)) { save.cosmetics.accessories.push(r.accessory); parts.push(`Accessoire „${ACCESSORIES[r.accessory]?.name || r.accessory}“`); }
  for (const [tier, n] of Object.entries(r.eggs || {})) if (addEgg(save, tier, n)) parts.push(`${n}× ${EGG_TIERS[tier].icon} ${EGG_TIERS[tier].name}`);
  if (r.creature && getSpecies(r.creature)) {
    const c = createCreature(save.nextUid++, r.creature, { level: 10 });
    save.creatures.push(c);
    registerCreature(save, c);
    if (save.activeCreature == null) save.activeCreature = c.uid;
    parts.push(`Kreatur ${getSpecies(r.creature).name}`);
  }
  return parts.join(' · ');
}

// Text for a reward without granting it.
export function rewardLabel(r = {}) {
  const parts = [];
  if (r.coins) parts.push(`${CURRENCY.icon} ${r.coins}`);
  if (r.crystals) parts.push(`${CRYSTALS.icon} ${r.crystals}`);
  for (const [id, n] of Object.entries(r.items || {})) if (ITEMS[id]) parts.push(`${n}× ${ITEMS[id].icon}`);
  if (r.skin) parts.push(`🎨 Skin`);
  if (r.accessory) parts.push(`👒 Accessoire`);
  for (const [tier, n] of Object.entries(r.eggs || {})) if (EGG_TIERS[tier]) parts.push(`${n}× ${EGG_TIERS[tier].icon}`);
  if (r.creature) parts.push(`💩 ${getSpecies(r.creature)?.name || 'Kreatur'}`);
  return parts.join(' · ');
}

// balancing: upgrades were maxed after a few runs while coins piled up. ×3 price and a gently rising curve
const upCost = (base, step, l) => Math.round((base + l * step) * 3 * (1 + l * 0.08));
export const UPGRADES = {
  darm:    { name: 'Darm-Kapazität', icon: '🫃', desc: '+1 Futterplatz bei der Produktion', max: 4, cost: (l) => upCost(60, 90, l) },
  ruestung:{ name: 'Porzellan-Panzer', icon: '🛡️', desc: '+8% Lebenspunkte in der Arena', max: 10, cost: (l) => upCost(30, 35, l) },
  kraft:   { name: 'Brutalo-Training', icon: '💪', desc: '+7% Angriffsschaden', max: 10, cost: (l) => upCost(30, 35, l) },
  furz:    { name: 'Turbo-Bohnen', icon: '💨', desc: '+8% Furz-Sprungkraft, schnellere Spezialfähigkeit', max: 6, cost: (l) => upCost(40, 40, l) },
  magnet:  { name: 'Klo-Magnet', icon: '🧲', desc: '+25% Sammelradius', max: 6, cost: (l) => upCost(25, 30, l) },
  glueck:  { name: 'Glücks-Pümpel', icon: '🍀', desc: 'Seltenere Beute', max: 8, cost: (l) => upCost(50, 55, l) },
  ausdauer:{ name: 'Sprint-Darm', icon: '🏃', desc: '+15% Ausdauer', max: 5, cost: (l) => upCost(25, 25, l) },
  fusion:  { name: 'Fusions-Reaktor', icon: '⚛️', desc: '+3% Chance auf bessere Fusionen', max: 5, cost: (l) => upCost(80, 80, l) },
};

export function upgradeLevel(save, id) {
  return save.upgrades[id] || 0;
}

export function buyUpgrade(save, id) {
  const u = UPGRADES[id];
  if (!u) return { ok: false, reason: 'Unbekannt.' };
  const lvl = upgradeLevel(save, id);
  if (lvl >= u.max) return { ok: false, reason: 'Maximal ausgebaut.' };
  const cost = u.cost(lvl);
  if (save.currency < cost) return { ok: false, reason: `Benötigt ${cost} ${CURRENCY.name}.` };
  save.currency -= cost;
  save.upgrades[id] = lvl + 1;
  return { ok: true, level: lvl + 1 };
}

export function feedSlots(save) {
  return BASE_SLOTS + upgradeLevel(save, 'darm');
}

// multipliers used by the arena
export function arenaModifiers(save) {
  return {
    hp: 1 + 0.08 * upgradeLevel(save, 'ruestung'),
    atk: 1 + 0.07 * upgradeLevel(save, 'kraft'),
    jump: 1 + 0.08 * upgradeLevel(save, 'furz'),
    cooldown: 1 - 0.06 * upgradeLevel(save, 'furz'),
    magnet: 1 + 0.25 * upgradeLevel(save, 'magnet'),
    luck: 0.12 * upgradeLevel(save, 'glueck') + (save.boosters?.luck > 0 ? 0.5 : 0),
    stamina: 1 + 0.15 * upgradeLevel(save, 'ausdauer'),
  };
}

const discoveredCount = (s) => Object.keys(s.kackdex.discovered).length;
const hasLegendary = (s) => Object.keys(s.kackdex.discovered).some((id) => ['legendary', 'mythical'].includes(getSpecies(id)?.rarity));

export const ACHIEVEMENTS = [
  { id: 'erster_haufen', name: 'Der erste Haufen', desc: 'Produziere deine erste Kackwurst.', check: (s) => s.stats.produced >= 1, reward: { coins: 30 } },
  { id: 'fliessband', name: 'Fließbandarbeiter', desc: 'Produziere 10 Kackwürste.', check: (s) => s.stats.produced >= 10, reward: { coins: 120, crystals: 1 } },
  { id: 'erste_runde', name: 'Arena-Debüt', desc: 'Beende eine Arena-Runde.', check: (s) => s.stats.runs >= 1, reward: { coins: 40 } },
  { id: 'kammerjaeger', name: 'Kammerjäger', desc: 'Besiege insgesamt 100 Gegner.', check: (s) => s.stats.kills >= 100, reward: { coins: 150 } },
  { id: 'massaker', name: 'Hygienekatastrophe', desc: 'Besiege insgesamt 1000 Gegner.', check: (s) => s.stats.kills >= 1000, reward: { coins: 600, crystals: 3 } },
  { id: 'bossbezwinger', name: 'Erster Boss besiegt', desc: 'Besiege einen Boss.', check: (s) => s.stats.bossKills >= 1, reward: { coins: 150, crystals: 2 } },
  { id: 'elitejaeger', name: 'Elitejäger', desc: 'Besiege 10 Elite-Gegner.', check: (s) => s.stats.eliteKills >= 10, reward: { crystals: 3 } },
  { id: 'welle10', name: 'Welle reiten', desc: 'Erreiche Welle 10.', check: (s) => s.stats.bestWave >= 10, reward: { coins: 200 } },
  { id: 'welle20', name: 'Unverwüstlich', desc: 'Erreiche Welle 20.', check: (s) => s.stats.bestWave >= 20, reward: { coins: 500, crystals: 3 } },
  { id: 'alle_arenen', name: 'Weltenbummler', desc: 'Schließe alle fünf Arenen ab (Boss besiegt).', check: (s) => Object.keys(s.arena.completed).length >= 5, reward: { crystals: 10, skin: 'nacht' } },
  { id: 'evolution', name: 'Darwin wäre stolz', desc: 'Entwickle eine Kreatur.', check: (s) => s.stats.evolutions >= 1, reward: { coins: 60 } },
  { id: 'evolution10', name: 'Evolutionsexperte', desc: 'Führe 10 Evolutionen durch.', check: (s) => s.stats.evolutions >= 10, reward: { coins: 300, items: { evolutionsstein: 1 } } },
  { id: 'fusion', name: 'Erste Fusion', desc: 'Fusioniere zwei Kreaturen.', check: (s) => s.stats.fusions >= 1, reward: { coins: 80, items: { fusionskern: 1 } } },
  { id: 'fusion25', name: 'Frankenkack', desc: 'Führe 25 Fusionen durch.', check: (s) => s.stats.fusions >= 25, reward: { crystals: 5, accessory: 'kopfhoerer' } },
  { id: 'fusion100', name: 'Fusionsgott', desc: 'Führe 100 Fusionen durch.', check: (s) => s.stats.fusions >= 100, reward: { crystals: 15, creature: 'omega_wurst' } },
  { id: 'legendaere_fusion', name: 'Legendäres Labor', desc: 'Schaffe eine legendäre Fusion.', check: (s) => s.stats.legendaryFusions >= 1, reward: { crystals: 5 } },
  { id: 'erste_legende', name: 'Erste legendäre Kreatur', desc: 'Entdecke eine legendäre oder mythische Kreatur.', check: hasLegendary, reward: { crystals: 3, items: { kosmischer_kristall: 1 } } },
  { id: 'salmonellen', name: 'Lebensmittelkontrolle', desc: 'Schalte die Salmonellen-Mutation frei.', check: (s) => s.kackdex.mutationsSeen.includes('salmonellen'), reward: { crystals: 2, items: { bakterienextrakt: 2 } } },
  { id: 'haemorrhoiden', name: 'Sitzbeschwerden', desc: 'Schalte die Hämorrhoiden-Mutation frei.', check: (s) => s.kackdex.mutationsSeen.includes('haemorrhoiden'), reward: { crystals: 2, items: { daemonenstaub: 2 } } },
  { id: 'geheimraum', name: 'Geheimniskrämer', desc: 'Finde einen Geheimraum.', check: (s) => s.stats.secretsFound >= 1, reward: { coins: 100 } },
  { id: 'sammler', name: 'Messie', desc: 'Sammle 200 Gegenstände.', check: (s) => s.stats.itemsCollected >= 200, reward: { coins: 200 } },
  { id: 'dex10', name: '10 Kreaturen entdeckt', desc: 'Entdecke 10 Kreaturen.', check: (s) => discoveredCount(s) >= 10, reward: { coins: 150, crystals: 1 } },
  { id: 'dex30', name: '30 Kreaturen entdeckt', desc: 'Entdecke 30 Kreaturen.', check: (s) => discoveredCount(s) >= 30, reward: { coins: 400, crystals: 4, accessory: 'monokel' } },
  { id: 'dex60', name: '60 Kreaturen entdeckt', desc: 'Entdecke 60 Kreaturen.', check: (s) => discoveredCount(s) >= 60, reward: { crystals: 10, skin: 'regenbogen' } },
  { id: 'dex100', name: 'THE LAST SHIT', desc: 'Entdecke alle Kreaturen.', check: (s) => dexProgress(s).percent >= 100, reward: { crystals: 30, creature: 'ur_haufen' } },
  { id: 'reich', name: 'Kackcoin-Millionär', desc: 'Besitze 1000 Kackcoins.', check: (s) => s.currency >= 1000, reward: { crystals: 2 } },
  { id: 'shopper', name: 'Shoppingsüchtig', desc: 'Kaufe 10 Mal im Shop.', check: (s) => s.stats.shopBuys >= 10, reward: { coins: 150 } },
  { id: 'mutant', name: 'Mutantenzucht', desc: 'Entdecke 5 verschiedene Mutationen.', check: (s) => s.kackdex.mutationsSeen.length >= 5, reward: { crystals: 2 } },
  { id: 'aufgaben', name: 'Pflichtbewusst', desc: 'Erledige 10 Aufgaben.', check: (s) => s.stats.questsDone >= 10, reward: { crystals: 3 } },
  { id: 'spieler10', name: 'Kackveteran', desc: 'Erreiche Spielerlevel 10.', check: (s) => s.player.level >= 10, reward: { crystals: 3, skin: 'chrom' } },
];
export const SPECIES_TOTAL = SPECIES_LIST.length;

// Unlocks newly satisfied achievements, returns them.
export function checkAchievements(save) {
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id]) continue;
    if (a.check(save)) {
      save.achievements[a.id] = Date.now();
      const rewardText = grantReward(save, a.reward);
      unlocked.push({ ...a, rewardText });
    }
  }
  return unlocked;
}

// Inserts a run result; returns its rank (1-based) or 0 if not in top 10.
export function recordHighscore(save, entry) {
  const row = { ...entry, date: Date.now() };
  save.highscores.push(row);
  save.highscores.sort((a, b) => b.score - a.score);
  save.highscores = save.highscores.slice(0, 10);
  return save.highscores.indexOf(row) + 1;
}
