import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES_LIST, getSpecies, ELEMENT_BASE } from '../src/creatures/CreatureDatabase.js';
import { ITEMS, rollLoot, RARITIES } from '../src/inventory/FoodDatabase.js';
import { COMBOS, MUTATIONS } from '../src/creatures/MutationSystem.js';
import { computeProduction } from '../src/lobby/FeedingSystem.js';
import { createCreature, addXp, computeStats } from '../src/creatures/Creature.js';
import { defaultSave, serialize, deserialize, SaveSystem, SAVE_KEY } from '../src/systems/SaveSystem.js';
import { getEvolutionOptions, evolve, applyMutagen, feedCreature } from '../src/creatures/EvolutionSystem.js';
import { fuse, fusionChances, planFusion } from '../src/fusion/FusionSystem.js';
import { RECIPES, FUSION_TIERS } from '../src/fusion/FusionDatabase.js';
import { generateFusionName } from '../src/creatures/NameGenerator.js';
import { CATALOG } from '../src/shop/ShopDatabase.js';
import { buy, sell, claimFreeReward, currentOffers, inAssortment } from '../src/shop/Shop.js';
import { refreshQuests, questProgress, claimQuest } from '../src/progression/DailyQuestSystem.js';
import { addPlayerXp } from '../src/systems/ProgressionSystem.js';
import { buyUpgrade, checkAchievements, recordHighscore } from '../src/systems/ProgressionSystem.js';
import { dexProgress, registerCreature } from '../src/creatures/Kackdex.js';

test('database integrity', () => {
  assert.ok(SPECIES_LIST.length >= 60, 'at least 60 species');
  for (const r of RECIPES) for (const id of [r.a, r.b, r.result]) assert.ok(getSpecies(id), `recipe species ${id}`);
  assert.ok(COMBOS.length >= 20, 'at least 20 combos');
  assert.equal(new Set(COMBOS.map((c) => c.species)).size, COMBOS.length, 'each combo has its own form');
  for (const it of Object.values(ITEMS)) assert.ok(it.price > 0 && it.stack > 0, `price/stack ${it.id}`);
  for (const e of CATALOG) assert.ok(e.price.coins > 0 || e.price.crystals > 0, `catalog price ${e.key}`);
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
  assert.ok(getSpecies(p.speciesId).special, 'combo mutations create a special form');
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
  s.currency = 1000;
  const fr = fuse(s, 1, 2, {}, () => 0.01);
  assert.ok(fr.ok, fr.reason);
  assert.equal(s.creatures.length, 1);
  assert.ok(s.creatures[0].fusionName, 'fusion creature gets a name');
  assert.ok(buyUpgrade(s, 'magnet').ok);
  s.stats.produced = 1;
  assert.ok(checkAchievements(s).some((a) => a.id === 'erster_haufen'));
  assert.equal(recordHighscore(s, { score: 50, species: 'x' }), 1);
  assert.ok(dexProgress(s).found >= 2);
});

test('fusion chances, recipes, atomic failure and unique names', () => {
  const s = defaultSave();
  const a = createCreature(1, 'mini_kack', { level: 20 });
  const b = createCreature(2, 'lava_kack', { level: 20 });
  s.creatures.push(a, b);
  const base = fusionChances(s, a, b);
  assert.equal(Math.round(base.tiers.reduce((x, t) => x + t.chance, 0)), 100);
  const boosted = fusionChances(s, a, b, { crystals: 3 });
  assert.ok(boosted.tiers[4].chance > base.tiers[4].chance, 'crystals improve chances');
  s.inventory.toilettenessenz = 1;
  const g = fusionChances(s, a, b, { catalysts: ['toilettenessenz'] });
  assert.equal(g.tiers[0].chance + g.tiers[1].chance + g.tiers[2].chance, 0, 'essence guarantees epic+');
  s.currency = 0;
  const before = JSON.stringify(s);
  assert.equal(fuse(s, 1, 2).ok, false);
  assert.equal(JSON.stringify(s), before, 'failed fusion changes nothing');
  s.currency = 500;
  const r = fuse(s, 1, 2, {}, () => 0.5);
  assert.ok(r.ok);
  assert.equal(r.creature.speciesId, 'lavabrut', 'recipe is guaranteed');
  assert.equal(s.creatures.length, 1);
  assert.ok(s.kackdex.discovered.lavabrut);
  assert.equal(s.fusion.history.length, 1);
  const used = [];
  for (let i = 0; i < 60; i++) used.push(generateFusionName({ element: 'feuer', mutations: [] }, { element: 'gift', mutations: [] }, 'common', used));
  assert.equal(new Set(used.map((n) => n.toLowerCase())).size, used.length, 'names never repeat');
  const myth = generateFusionName({ element: 'kosmos', mutations: ['salmonellen'] }, { element: 'gold', mutations: [] }, 'mythical', []);
  assert.ok(myth.includes(','), 'mythical names carry a title');
  assert.equal(FUSION_TIERS.reduce((x, t) => x + t.chance, 0), 100);
});

test('shop: buy, stock, currency checks, sell, free reward', () => {
  const s = defaultSave();
  const now = Date.UTC(2026, 11, 18, 12);
  s.currency = 0;
  assert.equal(buy(s, { key: 'item:normales_essen' }, now).ok, false, 'no money, no buy');
  s.currency = 1000;
  const n0 = s.inventory.normales_essen;
  assert.ok(buy(s, { key: 'item:normales_essen' }, now).ok);
  assert.equal(s.inventory.normales_essen, n0 + 1);
  assert.ok(s.currency < 1000);
  const offers = currentOffers(now);
  const o = offers.special[0];
  s.currency = 100000; s.crystals = 1000;
  assert.ok(buy(s, { offerId: o.id }, now).ok);
  assert.equal(buy(s, { offerId: o.id }, now).reason, 'Ausverkauft');
  assert.ok(buy(s, { key: 'creature:mini_kack' }, now).ok);
  assert.ok(s.creatures.length === 1 && s.kackdex.discovered.mini_kack);
  assert.ok(buy(s, { key: 'skin:neon' }, now).ok);
  assert.equal(buy(s, { key: 'skin:neon' }, now).ok, false);
  const coins = s.currency;
  assert.ok(sell(s, 'dosenbohnen', 1).ok);
  assert.ok(s.currency > coins);
  assert.ok(claimFreeReward(s, now).ok);
  assert.equal(claimFreeReward(s, now).ok, false, 'once per day');
  assert.ok(claimFreeReward(s, now + 86400000).ok);
  assert.ok(CATALOG.filter((e) => inAssortment(e, now)).length > 40);
});

test('quests and player level', () => {
  const s = defaultSave();
  const now = Date.UTC(2026, 11, 18, 12);
  assert.ok(refreshQuests(s, now));
  assert.equal(s.quests.daily.length, 3);
  assert.equal(s.quests.weekly.length, 2);
  assert.equal(refreshQuests(s, now), false);
  const q = s.quests.daily[0];
  const p0 = questProgress(s, q);
  assert.equal(claimQuest(s, q.id).ok, false);
  s.stats[p0.def.stat] += p0.def.target;
  assert.ok(claimQuest(s, q.id).ok);
  assert.equal(claimQuest(s, q.id).ok, false);
  assert.ok(addPlayerXp(s, 5000) > 0);
  assert.ok(s.player.level > 1);
});

test('arena biomes: data, boss rotation, unlocking', async () => {
  const { BIOMES, BIOME_ORDER, bossForWave, recordBiomeRun, bossReward } = await import('../src/arena/ArenaBiomeDatabase.js');
  const { BIOME_ENEMY_TYPES } = await import('../src/arena/BiomeEnemies.js');
  const known = new Set(['ratte', 'buerste', 'seife', 'duftbombe', 'roboter', ...Object.keys(BIOME_ENEMY_TYPES)]);
  const bosses = new Set(['kloschuessel', 'desinfektor', 'puempel', 'kloakenkoenig', 'lava_darmzerstoerer', 'salmonellen_satan', 'haemorrhoiden_colossus', 'abortgott']);
  assert.equal(BIOME_ORDER.length, 5);
  for (const id of BIOME_ORDER) {
    const b = BIOMES[id];
    for (const e of Object.keys(b.enemies)) assert.ok(known.has(e), `${id}: unknown enemy ${e}`);
    for (const k of [b.boss, ...b.extraBosses]) assert.ok(bosses.has(k), `${id}: unknown boss ${k}`);
    assert.equal(bossForWave(id, 5), b.boss, 'first boss wave = biome boss');
  }
  const s = defaultSave();
  let r = recordBiomeRun(s, 'kloake', { wave: 6, score: 900, mainBossKilled: false, bossKills: 0 });
  assert.equal(r.unlocked, null);
  r = recordBiomeRun(s, 'kloake', { wave: 6, score: 500, mainBossKilled: true, bossKills: 1 });
  assert.ok(r.completedNow);
  assert.equal(r.unlocked, 'gift');
  assert.deepEqual(s.arena.unlocked, ['kloake', 'gift']);
  assert.equal(s.arena.best.kloake, 900);
  assert.equal(recordBiomeRun(s, 'kloake', { wave: 1, score: 1, mainBossKilled: true, bossKills: 1 }).completedNow, false);
  assert.ok(bossReward('galaxie', true).crystals > bossReward('kloake', true).crystals);
});

test('old saves: completed biome unlocks the next one in the new order', () => {
  const old = defaultSave();
  old.arena.unlocked = ['kloake', 'lava'];
  old.arena.completed = { kloake: true };
  const s = deserialize(serialize(old));
  assert.ok(s.arena.unlocked.includes('gift'));
  assert.ok(s.arena.unlocked.includes('lava'));
});

test('kackdex filter/sort works on the real save.creatures', async () => {
  const { dexList, isDivine } = await import('../src/ui/KackdexUI.js');
  const s = defaultSave();
  const a = createCreature(1, 'mini_kack', { mutations: ['feuer'] }); a.level = 5;
  const b = createCreature(2, 'lava_kack'); b.level = 20;
  s.creatures.push(a, b);
  s.kackdex.discovered.mini_kack = { count: 1, bestLevel: 5 };
  s.kackdex.discovered.lava_kack = { count: 1, bestLevel: 20 };
  const byLevel = dexList(SPECIES_LIST, s, { sort: 'level' });
  assert.equal(byLevel[0].id, 'lava_kack');
  assert.equal(byLevel[1].id, 'mini_kack');
  assert.deepEqual(dexList(SPECIES_LIST, s, { mutation: 'feuer' }).map((x) => x.id), ['mini_kack']);
  assert.ok(dexList(SPECIES_LIST, s, { search: 'lava' }).every((x) => s.kackdex.discovered[x.id]));
  assert.ok(dexList(SPECIES_LIST, s, { rarity: 'divine' }).every(isDivine));
  assert.ok(dexList(SPECIES_LIST, s, { rarity: 'secret' }).length > 0);
});

test('creature size follows the rarity tier only (never overlaps between tiers)', async () => {
  const { rarityTier, TIER_KEYS } = await import('../src/creatures/CreatureDatabase.js');
  const range = {};
  for (const sp of SPECIES_LIST) {
    const t = rarityTier(sp);
    for (const [lvl, bonus] of [[1, 0], [50, 1.2]]) {
      const c = createCreature(1, sp.id); c.level = lvl; c.bonus.size = bonus;
      const s = computeStats(c).size;
      range[t] = [Math.min(range[t]?.[0] ?? 9, s), Math.max(range[t]?.[1] ?? 0, s)];
    }
  }
  const present = TIER_KEYS.filter((k) => range[k]);
  assert.ok(present.includes('divine') && present.includes('secret'));
  for (let i = 1; i < present.length; i++) assert.ok(range[present[i]][0] > range[present[i - 1]][1], `${present[i]} bigger than ${present[i - 1]}`);
});

test('elements: ring is balanced, matchups both ways', async () => {
  const { RING, BEATS, matchup, creatureElements, teamSynergies } = await import('../src/creatures/ElementSystem.js');
  for (const el of RING) {
    assert.equal(BEATS[el].length, 2);
    assert.equal(RING.filter((o) => BEATS[o].includes(el)).length, 2, `${el} beaten by 2`);
  }
  assert.equal(matchup('wasser', 'feuer'), 1.4);
  assert.equal(matchup('feuer', 'wasser'), 0.7);
  assert.equal(matchup('feuer', 'feuer'), 1);
  const c = createCreature(1, 'mini_kack', { mutations: ['feuer'] });
  assert.deepEqual(creatureElements(c), ['erde', 'feuer']);
  const t = teamSynergies([c, createCreature(2, 'mini_kack'), createCreature(3, 'lava_kack')]);
  assert.ok(t.list.some((s) => s.id === 'gleich'));
});

test('team: three unique slots, leader = active creature', async () => {
  const { teamOf, setTeamSlot, removeFromTeam } = await import('../src/progression/TeamSystem.js');
  const s = defaultSave();
  for (let i = 1; i <= 4; i++) s.creatures.push(createCreature(i, 'mini_kack'));
  s.activeCreature = 1;
  assert.deepEqual(teamOf(s).map((c) => c.uid), [1]);
  setTeamSlot(s, 1, 2); setTeamSlot(s, 2, 3);
  assert.deepEqual(s.team, [1, 2, 3]);
  setTeamSlot(s, 0, 3); // swap leader
  assert.deepEqual(s.team, [3, 2, 1]);
  assert.equal(s.activeCreature, 3);
  removeFromTeam(s, 2);
  assert.deepEqual(s.team, [3, 1]);
  s.creatures = s.creatures.filter((c) => c.uid !== 1);
  assert.deepEqual(teamOf(s).map((c) => c.uid), [3]);
});

test('training: costs, real time, points capped, item effects', async () => {
  const T = await import('../src/progression/TrainingSystem.js');
  const { Inventory } = await import('../src/inventory/Inventory.js');
  const s = defaultSave(); s.currency = 1000; s.crystals = 5;
  const c = createCreature(1, 'mini_kack'); s.creatures.push(c);
  const before = computeStats(c).atk;
  assert.equal(T.startTraining(s, c, 'atk', 'normal', 1000), null);
  assert.equal(s.currency, 880);
  assert.ok(T.startTraining(s, c, 'hp', 'kurz', 1000)); // already training
  assert.equal(T.collectTraining(s, s.training.slots[0], 2000), null); // not done
  const inv = new Inventory(s); inv.add('turbo_pflaume', 1);
  assert.equal(T.useTrainingItem(s, inv, s.training.slots[0], 'turbo_pflaume', 2000), null);
  const r = T.collectTraining(s, s.training.slots[0], 2000);
  assert.equal(r.points, 3);
  assert.ok(computeStats(c).atk > before);
  c.train.def = 39;
  assert.equal(T.startTraining(s, c, 'def', 'intensiv', 5000), null);
  T.collectTraining(s, s.training.slots[0], 5000 + 1200 * 1000);
  assert.equal(c.train.def, T.MAX_POINTS);
  assert.ok(computeStats(c).armor < 1);
});

test('eggs: incubate, hatch after time, never secret species', async () => {
  const E = await import('../src/progression/EggSystem.js');
  const s = defaultSave();
  E.addEgg(s, 'mythisch', 3);
  assert.equal(E.incubate(s, 1, 0), null);
  assert.equal(E.incubate(s, 2, 0), null);
  assert.ok(E.incubate(s, 3, 0)); // only 2 incubators
  assert.equal(E.hatch(s, 1, 1000), null); // too early
  const r = E.hatch(s, 1, 1800 * 1000);
  assert.ok(r.c && !getSpecies(r.c.speciesId).secret);
  assert.equal(s.creatures.length, 1);
  assert.ok(E.hatchPool(E.EGG_TIERS.mythisch.weights).every((sp) => !sp.secret));
});

test('daily login: once per day, streak, clock rollback blocked; wheel limits', async () => {
  const D = await import('../src/progression/DailyRewards.js');
  const s = defaultSave(); s.currency = 1000;
  const day = 24 * 3600 * 1000;
  const t0 = Date.UTC(2026, 11, 10, 12);
  assert.ok(D.claimLogin(s, t0).text);
  assert.ok(D.claimLogin(s, t0 + 1000).error); // same day
  assert.ok(D.claimLogin(s, t0 + day).text);
  assert.equal(s.daily.streak, 2);
  assert.ok(D.claimLogin(s, t0 - 5 * day).error); // clock set back
  assert.ok(D.claimLogin(s, t0 + 2 * day).text);
  // wheel: 1 free + 5 paid, then nothing
  let paid = 0;
  for (let i = 0; i < 8; i++) { const r = D.spinWheel(s, t0 + 2 * day, () => 0.01); if (!r.error && i > 0) paid++; }
  assert.equal(paid, D.WHEEL_PAID_MAX);
  assert.ok(D.spinWheel(s, t0 + 2 * day).error);
});

test('skill tree: points from level, requirements, effects, mutation and rarity nodes', async () => {
  const { skillTree, pointsFree, learn, canLearn, skillMods, resetSkills } = await import('../src/creatures/SkillTree.js');
  const c = createCreature(1, 'mini_kack', { level: 9 });
  assert.equal(pointsFree(c), 3);
  assert.ok(canLearn(c, 'k2'), 'k2 needs k1');
  assert.equal(learn(c, 'k1'), null);
  assert.equal(learn(c, 'k2'), null);
  assert.equal(pointsFree(c), 1);
  assert.ok(learn(c, 'k3'), 'k3 costs 2');
  const m = skillMods(c);
  assert.ok(Math.abs(m.atk - 0.1) < 1e-9 && Math.abs(m.crit - 0.08) < 1e-9);
  // element strike is an active skill on Q
  c.level = 15; c.mutations = ['feuer', 'eis'];
  const ids = skillTree(c).map((n) => n.id);
  assert.ok(ids.some((id) => id.startsWith('e_')) && ids.includes('m_feuer') && ids.some((id) => id.startsWith('c_feuer_eis')));
  const el = ids.find((id) => id.startsWith('e_'));
  assert.equal(learn(c, el), null);
  assert.equal(skillMods(c).active.id, el);
  resetSkills(c);
  assert.equal(pointsFree(c), 5);
  // rare creatures get rarity nodes, common ones don't
  const rare = SPECIES_LIST.find((s) => s.rarity === 'legendary' && !s.secret);
  assert.ok(skillTree(createCreature(2, rare.id)).some((n) => n.id === 'r_legendary'));
  assert.ok(!skillTree(c).some((n) => n.branch === 'Seltenheit'));
});

test('dungeon: room plan ends in boss, death rule halves chest loot, challenges pay once', async () => {
  const D = await import('../src/progression/DungeonSystem.js');
  const rooms = D.planRooms('schwer', () => 0.3);
  assert.equal(rooms.length, 8);
  assert.equal(rooms.at(-1), 'boss');
  assert.equal(rooms[0], 'kampf');
  assert.ok(D.enemyScale('normal', 5).hp > D.enemyScale('normal', 0).hp);
  const boss = D.rollChest('albtraum', 9, () => 0.5, { boss: true });
  assert.equal(boss.eggs.mythisch, 1);
  const kept = D.payout({ coins: 101, crystals: 4, items: { mutagen_feuer: 3, entwicklungskern: 2 }, eggs: { selten: 1 } }, true);
  assert.deepEqual(kept, { coins: 50, crystals: 0, items: { mutagen_feuer: 1 }, eggs: {} });
  const s = defaultSave();
  const ch = D.dailyChallenge();
  const r1 = D.recordDungeon(s, { diff: 'normal', biome: ch.biome, rooms: 6, cleared: true, died: false, chests: 6, challenge: ch });
  assert.ok(r1.reward && r1.unlocked === 'schwer');
  const r2 = D.recordDungeon(s, { diff: 'normal', biome: ch.biome, rooms: 6, cleared: true, died: false, chests: 6, challenge: ch });
  assert.equal(r2.reward, null);
  assert.equal(s.dungeon.best.normal, 6);
});

test('raid: records best time, crystals once per boss per day, first heroic win gives skin', async () => {
  const R = await import('../src/progression/RaidSystem.js');
  const s = defaultSave();
  assert.ok(!R.raidUnlocked(s, 'abortgott', 'heroisch'));
  const w1 = R.recordRaid(s, { boss: 'abortgott', diff: 'normal', won: true, time: 100, day: 5 });
  assert.equal(w1.reward.crystals, 2);
  assert.ok(R.raidUnlocked(s, 'abortgott', 'heroisch'));
  const w2 = R.recordRaid(s, { boss: 'abortgott', diff: 'normal', won: true, time: 90, day: 5 });
  assert.equal(w2.reward.crystals, undefined);
  assert.equal(s.raid.best['abortgott:normal'], 90);
  const h = R.recordRaid(s, { boss: 'abortgott', diff: 'heroisch', won: true, time: 200, day: 6 });
  assert.equal(h.reward.skin, 'raid_sternenstaub');
  assert.equal(R.recordRaid(s, { boss: 'abortgott', diff: 'heroisch', won: false, time: 30, day: 6 }).reward, null);
});

test('secrets: found once with reward, secret recipe, all rooms wake the hidden boss', async () => {
  const S = await import('../src/progression/SecretSystem.js');
  const s = defaultSave();
  const c0 = s.crystals;
  assert.ok(S.discoverSecret(s, 'codewort'));
  assert.equal(S.discoverSecret(s, 'codewort'), null);
  assert.equal(s.crystals, c0 + 2);
  assert.equal(S.secretRecipe(['schimmelkaese', 'pilzpfanne', 'schattenpilz']).species, 'kackchimaere');
  assert.equal(S.secretRecipe(['schimmelkaese', 'pilzpfanne', 'pilzpfanne']), null);
  for (const id of ['kloake', 'gift', 'lava', 'daemon']) S.discoverSecret(s, `raum_${id}`);
  assert.ok(!s.secrets.urkacker);
  S.discoverSecret(s, 'raum_galaxie');
  assert.ok(s.secrets.urkacker);
  const n = s.creatures.length;
  S.discoverSecret(s, 'urkacker_sieg');
  assert.equal(s.creatures.length, n + 1);
  assert.equal(s.creatures.at(-1).speciesId, 'ur_haufen');
});

test('mastery and prestige: levels grant once, prestige keeps everything but player level', async () => {
  const M = await import('../src/progression/MasterySystem.js');
  const s = defaultSave();
  s.stats.kills = M.threshold('arena', 3);
  const ups = M.checkMastery(s);
  assert.equal(ups.filter((u) => u.track === 'arena').length, 3);
  assert.equal(M.checkMastery(s).length, 0);
  assert.ok(M.unlockedTitles(s).includes('Kanal-Kämpfer'));
  s.creatures.push(createCreature(s.nextUid++, 'mini_kack'));
  s.inventory.fusionskern = 2;
  s.player.level = 10;
  assert.ok(M.doPrestige(s, 'PRESTIGE'), 'level too low');
  s.player.level = 31;
  assert.ok(M.doPrestige(s, 'ja'), 'needs typed word');
  const coins = s.currency;
  assert.equal(M.doPrestige(s, 'prestige'), null);
  assert.equal(s.player.level, 1);
  assert.equal(s.prestige, 1);
  assert.equal(s.creatures.length, 1);
  assert.equal(s.inventory.fusionskern, 2);
  assert.equal(s.currency, coins);
  assert.ok(Math.abs(M.prestigeBonus(s) - 1.05) < 1e-9);
  assert.equal(M.creatureStars({ kills: 120 }), 2);
});

test('base: upgrade, buildings with effects, machine capped and clock-safe', async () => {
  const B = await import('../src/progression/BaseSystem.js');
  const { incubatorCount } = await import('../src/progression/EggSystem.js');
  const { trainingSlots } = await import('../src/progression/TrainingSystem.js');
  const s = defaultSave();
  s.currency = 100000; s.crystals = 50;
  assert.ok(B.build(s, 'brut'), 'needs level 2');
  assert.equal(B.upgradeBase(s), null);
  assert.equal(B.build(s, 'brut'), null);
  assert.equal(incubatorCount(s), 3);
  for (let i = 0; i < 2; i++) B.upgradeBase(s);
  assert.equal(B.build(s, 'training'), null);
  assert.equal(trainingSlots(s), 3);
  assert.equal(B.build(s, 'maschine'), null);
  for (let i = 0; i < 4; i++) s.creatures.push(createCreature(s.nextUid++, 'mini_kack'));
  const t0 = s.base.machineAt;
  assert.equal(B.machineStored(s, t0 + 3600000), 24);
  assert.equal(B.machineStored(s, t0 + 100 * 3600000), 24 * 12);
  assert.equal(B.machineStored(s, t0 - 3600000), 0);
  assert.equal(B.placeDecor(s, 0, 'statue'), null);
  assert.ok(B.placeDecor(s, 99, 'statue'));
  assert.equal(B.labReady(s), false);
});
