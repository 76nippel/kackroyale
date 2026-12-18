// Where an item can be found. Derived from the real loot/reward tables, so it never goes out of date.
import { ITEMS, RARITIES } from './FoodDatabase.js';
import { CATALOG } from '../shop/ShopDatabase.js';
import { CALENDAR, WHEEL } from '../progression/DailyRewards.js';
import { DAILY_POOL, WEEKLY_POOL, EVENTS, CHAINS } from '../progression/DailyQuestSystem.js';
import { MUTAGEN_BY_BOSS } from '../progression/RaidSystem.js';

const inReward = (r, id) => !!r?.items?.[id];

export function itemSources(id) {
  const it = ITEMS[id];
  if (!it) return [];
  const order = RARITIES[it.rarity].order;
  // every item is in the rollLoot pool (arena + dungeon chests); rarer tiers mostly from elites/bosses
  const out = [order <= 2 ? 'Arena: Gegner lassen es fallen' : 'Arena: Elite-Gegner, Bosse und Schatz-Events', 'Dungeon-Truhen'];
  const shop = CATALOG.find((e) => e.kind === 'item' && e.ref === id);
  if (shop) out.push(shop.cat === 'premium' ? 'Shop (Premium, gegen Kristalle)' : order >= 2 ? 'Shop (wechselndes Sortiment)' : 'Shop');
  if (CALENDAR.some((d) => inReward(d.reward, id))) out.push('Login-Kalender');
  if (WHEEL.some((w) => inReward(w.reward, id))) out.push('Glücksrad');
  const quests = [...DAILY_POOL, ...WEEKLY_POOL, ...EVENTS.flatMap((e) => e.quests), ...CHAINS.flatMap((c) => c.steps)];
  if (quests.some((q) => inReward(q.reward, id))) out.push('Aufgaben-Belohnung');
  if (id === 'entwicklungskern' || Object.values(MUTAGEN_BY_BOSS).includes(id)) out.push('Boss-Raid-Belohnung');
  return out;
}
