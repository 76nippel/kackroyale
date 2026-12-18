import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES_LIST, getSpecies, ELEMENT_BASE } from '../src/creatures/CreatureDatabase.js';
import { ITEMS, rollLoot, RARITIES } from '../src/inventory/FoodDatabase.js';
import { COMBOS, MUTATIONS } from '../src/creatures/MutationSystem.js';
import { computeProduction } from '../src/lobby/FeedingSystem.js';
import { createCreature, addXp, computeStats } from '../src/creatures/Creature.js';
import { defaultSave, serialize, deserialize, SaveSystem, SAVE_KEY } from '../src/systems/SaveSystem.js';
import { getEvolutionOptions, evolve, applyMutagen, fuse, feedCreature } from '../src/creatures/EvolutionSystem.js';
import { buyUpgrade, checkAchievements, recordHighscore } from '../src/systems/ProgressionSystem.js';
import { dexProgress, registerCreature } from '../src/creatures/Kackdex.js';

test('database integrity', () => {
  assert.ok(SPECIES_LIST.length >= 30, 'at least 30 species');
  const ids = new Set(SPECIES_LIST.map((s) => s.id));
  assert.equal(ids.size, SPECIES_LIST.length, 'unique ids');
  for (const s of SPECIES_LIST) {
    for (const ev of s.evolutions) {
      assert.ok(getSpecies(ev.to), `${s.id} -> ${ev.to} exists`);
      for (const it of Object.keys(ev.items)) assert.ok(ITEMS[it], `item ${it} exists`);
      if (ev.mutation) assert.ok(MUTATIONS[ev.mutation]);
    }
    assert.ok(RARITIES[s.rarity]);
  }
  for (const c of COMBOS) assert.ok(getSpecies(c.species)?.special, `combo ${c.species}`);
  for (const b of Object.values(ELEMENT_BASE)) assert.ok(getSpecies(b.species));
  for (const it of Object.values(ITEMS)) if (it.grants) assert.ok(MUTATIONS[it.grants]);
});

test('loot rolls valid items', () => {
  for (let i = 0; i < 500; i++) assert.ok(ITEMS[rollLoot(Math.random, i % 3)]);
  assert.ok(RARITIES[ITEMS[rollLoot(Math.random, 0, 'epic')].rarity].order >= 3);
});

test('production picks species by element and hints', () => {
  const r0 = () => 0.99; // no random mutations
  assert.equal(computeProduction(['normales_essen'], r0).speciesId, 'mini_kack');
  assert.equal(computeProduction(['chili_schote'], r0).speciesId, 'chili_koettel');
  assert.equal(computeProduction(['verdorbene_pizza', 'verdorbene_pizza'], r0).speciesId, 'pizzawurst');
  assert.equal(computeProduction(['sternenstaub_keks'], r0).speciesId, 'sternenschiss');
  const always = () => 0.0;
  const p = computeProduction(['chili_schote', 'gefrorene_suppe'], always);
  assert.ok(p.mutations.includes('feuer') && p.mutations.includes('eis'));
  assert.equal(p.speciesId, 'dampfhaufen');
});

test('save roundtrip, corruption fallback and sanitizing', () => {
  const s = defaultSave();
  s.creatures.push(createCreature(1, 'mini_kack'));
  s.activeCreature = 1;
  const back = deserialize(serialize(s));
  assert.equal(back.activeCreature, 1);
  assert.equal(back.creatures[0].speciesId, 'mini_kack');
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const sys = new SaveSystem(storage);
  sys.save(s);
  s.currency = 999;
  sys.save(s);
  mem.set(SAVE_KEY, '{broken');
  assert.equal(sys.load().currency, 25, 'falls back to backup');
  assert.throws(() => deserialize(JSON.stringify({ v: 2, sum: 'x', body: '{}' })));
  const weird = deserialize(serialize({ version: 1, klopapier: 77, inventory: { foo: -3, normales_essen: 2.7 } }));
  assert.equal(weird.currency, 77);
  assert.equal(weird.inventory.normales_essen, 2);
  assert.equal(weird.inventory.foo, undefined);
});

test('xp, evolution, mutagen combo, fusion, upgrades', () => {
  const s = defaultSave();
  const c = createCreature(1, 'mini_kack');
  s.creatures.push(c);
  registerCreature(s, c);
  assert.ok(addXp(c, 10000) > 0);
  assert.ok(computeStats(c).hp > getSpecies('mini_kack').base.hp);
  const opt = getEvolutionOptions(c, s).find((o) => o.edge.to === 'kackbrutal');
  assert.ok(opt.ok, 'has ballaststoff x2 and level');
  assert.ok(evolve(c, s, 'kackbrutal').ok);
  assert.equal(c.speciesId, 'kackbrutal');
  assert.equal(s.inventory.ballaststoff, undefined);
  s.inventory.mutagen_feuer = 1;
  s.inventory.mutagen_eis = 1;
  applyMutagen(c, s, 'mutagen_feuer');
  const r = applyMutagen(c, s, 'mutagen_eis');
  assert.equal(r.combo, 'dampfhaufen');
  assert.ok(getEvolutionOptions(c, s).some((o) => o.edge.to === 'dampfhaufen' && o.ok));
  assert.ok(feedCreature(c, s, 'normales_essen').ok);
  const d = createCreature(2, 'schleimi');
  s.creatures.push(d);
  s.currency = 100;
  assert.ok(fuse(s, 1, 2).ok);
  assert.equal(s.creatures.length, 1);
  assert.ok(buyUpgrade(s, 'magnet').ok);
  s.stats.produced = 1;
  assert.ok(checkAchievements(s).some((a) => a.id === 'erster_haufen'));
  assert.equal(recordHighscore(s, { score: 50, species: 'x' }), 1);
  assert.ok(dexProgress(s).found >= 2);
});
