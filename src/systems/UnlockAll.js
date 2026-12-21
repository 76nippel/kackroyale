// Device-local "alles frei": unlocks everything in THIS save (localStorage on this device only).
// shortcut: the code ships in the public JS, so anyone who reads the source could use it; fine for a fun game.
import { UPGRADES } from './ProgressionSystem.js';
import { BIOME_ORDER } from '../arena/ArenaBiomeDatabase.js';
import { DUNGEON_DIFFS } from '../progression/DungeonSystem.js';
import { RAID_BOSSES, RAID_DIFF_ORDER, RAID_MIN_LEVEL } from '../progression/RaidSystem.js';
import { BASE_LEVELS, BUILDINGS, FLOORS } from '../progression/BaseSystem.js';
import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';
import { SPECIES_LIST } from '../creatures/CreatureDatabase.js';

export const UNLOCK_CODE = 'ALLESFREI';

export function unlockAll(save) {
  save.currency = Math.max(save.currency, 1000000);
  save.crystals = Math.max(save.crystals, 100000);
  save.player.level = Math.max(save.player.level, RAID_MIN_LEVEL);
  save.arena.unlocked = [...BIOME_ORDER];
  save.dungeon.unlocked = Object.keys(DUNGEON_DIFFS);
  // harder raid difficulties open after a win on the one before
  for (const b of RAID_BOSSES) for (const d of RAID_DIFF_ORDER.slice(0, -1)) save.raid.wins[`${b.id}:${d}`] ||= 1;
  for (const [id, u] of Object.entries(UPGRADES)) save.upgrades[id] = u.max;
  save.base.level = BASE_LEVELS.length;
  save.base.buildings = Object.keys(BUILDINGS);
  save.base.floors = Object.keys(FLOORS);
  save.cosmetics.skins = Object.keys(SKINS);
  save.cosmetics.accessories = Object.keys(ACCESSORIES);
  const now = Date.now();
  for (const sp of SPECIES_LIST) save.kackdex.discovered[sp.id] ||= { first: now, count: 0, bestLevel: 1 };
  save.unlockedAll = true;
}
