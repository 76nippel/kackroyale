import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave } from '../src/systems/SaveSystem.js';
import { unlockAll } from '../src/systems/UnlockAll.js';
import { raidUnlocked, RAID_BOSSES } from '../src/progression/RaidSystem.js';
import { SKINS } from '../src/creatures/Cosmetics.js';

test('unlockAll opens arenas, raids, skins and keeps a richer balance', () => {
  const s = defaultSave();
  s.currency = 2000000;
  unlockAll(s);
  assert.equal(s.currency, 2000000);
  assert.equal(s.arena.unlocked.length, 5);
  assert.ok(raidUnlocked(s, RAID_BOSSES[0].id, 'legendaer'));
  assert.equal(s.cosmetics.skins.length, Object.keys(SKINS).length);
});
