import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE_STEPS, guideIndex } from '../src/game/FirstFightGuide.js';
import { BIOME_ENEMY_TYPES, BIOME_ENEMY_BUILDERS } from '../src/arena/BiomeEnemies.js';
import { BIOMES } from '../src/arena/ArenaBiomeDatabase.js';
import { UPGRADES } from '../src/systems/ProgressionSystem.js';

test('first-fight guide waits for real actions, in order', () => {
  const g = { moved: 0, rolled: false, damage: 0, combo: 0, specials: 0, wave: 1 };
  assert.equal(guideIndex(g), 0);
  g.moved = 5;
  assert.equal(guideIndex(g), 1);
  Object.assign(g, { damage: 10, rolled: true, combo: 3, specials: 1 });
  assert.equal(guideIndex(g), 5);
  g.wave = 2;
  assert.equal(guideIndex(g), GUIDE_STEPS.length);
});

test('new enemy types have builders and appear in sewer biomes', () => {
  for (const k of ['panzerkaefer', 'kloakenfliege', 'schleimmoerser']) {
    assert.ok(BIOME_ENEMY_TYPES[k] && BIOME_ENEMY_BUILDERS[k], k);
    assert.ok(Object.values(BIOMES).some((b) => b.enemies[k]), k);
  }
});

test('upgrade costs rise with level', () => {
  for (const u of Object.values(UPGRADES)) assert.ok(u.cost(5) > u.cost(1));
});
