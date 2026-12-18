import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, serialize, SaveSystem, SAVE_KEY, BACKUP_KEY, SNAP_EVERY } from '../src/systems/SaveSystem.js';
import { Inventory } from '../src/inventory/Inventory.js';
import { ITEMS } from '../src/inventory/FoodDatabase.js';
import { itemSources } from '../src/inventory/ItemSources.js';
import { sell } from '../src/shop/Shop.js';
import { refreshQuests, claimQuest, questProgress, setState, claimSet, CHAINS, chainState, claimChain, claimableCount } from '../src/progression/DailyQuestSystem.js';
import { effectiveGfx } from '../src/systems/Settings.js';
import { startTutorial, checkTutorial, tutorialFlag, currentStep, TUTORIAL_STEPS } from '../src/progression/TutorialSystem.js';
import { valuableReason } from '../src/progression/TeamSystem.js';
import { rarityTier } from '../src/creatures/CreatureDatabase.js';
import { createCreature } from '../src/creatures/Creature.js';

const memStorage = () => {
  const mem = new Map();
  return { mem, getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
};

test('inventory: favourites first, locked items cannot be sold, capacity, sources', () => {
  const s = defaultSave();
  const inv = new Inventory(s);
  inv.add('normales_essen', 5);
  inv.add('dosenbohnen', 99);
  inv.toggleMeta('fav', 'normales_essen');
  assert.equal(inv.list({ sort: 'value' })[0].item.id, 'normales_essen');
  assert.deepEqual(inv.list({ category: 'fav' }).map((r) => r.item.id), ['normales_essen']);
  inv.toggleMeta('lock', 'dosenbohnen');
  assert.equal(sell(s, 'dosenbohnen', 1).ok, false);
  assert.equal(inv.count('dosenbohnen'), 99);
  inv.toggleMeta('lock', 'dosenbohnen');
  assert.ok(sell(s, 'dosenbohnen', 1).ok);
  inv.add('dosenbohnen', 1);
  const cap = inv.capacity();
  assert.ok(cap.kinds >= 2);
  assert.ok(cap.full.includes('dosenbohnen'));
  const erde = inv.list({ element: 'erde' });
  assert.ok(erde.length >= 2 && erde.every((r) => r.item.element.erde > 0));
  for (const id of Object.keys(ITEMS)) assert.ok(itemSources(id).length >= 2, id);
});

test('quests: set bonus, event quests, chains count only from their start', () => {
  const s = defaultSave();
  const now = Date.UTC(2026, 11, 18, 12);
  refreshQuests(s, now);
  assert.equal(s.quests.event.list.length, 3);
  assert.equal(claimSet(s, 'daily').ok, false);
  for (const q of s.quests.daily) s.stats[questProgress(s, q).def.stat] += 1000;
  for (const q of s.quests.daily) assert.ok(claimQuest(s, q.id).ok);
  assert.ok(setState(s, 'daily').done);
  const crystals = s.crystals;
  assert.ok(claimSet(s, 'daily').ok);
  assert.ok(s.crystals > crystals);
  assert.equal(claimSet(s, 'daily').ok, false, 'set bonus only once');
  // event quests are claimable like normal ones
  const eq = s.quests.event.list[0];
  s.stats[questProgress(s, eq).def.stat] += 1000;
  assert.ok(claimQuest(s, eq.id).ok);
  // chain: step 1 was already met by the stats above? no — chains started before, so it counts
  const ch = CHAINS[0];
  s.quests.chains[ch.id] = { step: 0, base: s.stats[ch.steps[0].stat] };
  assert.equal(claimChain(s, ch.id).ok, false);
  for (let i = 0; i < ch.steps.length; i++) {
    const st = chainState(s, ch);
    assert.equal(st.step, i);
    s.stats[st.def.stat] += st.def.target;
    const r = claimChain(s, ch.id);
    assert.ok(r.ok);
    assert.equal(r.last, i === ch.steps.length - 1);
  }
  assert.ok(chainState(s, ch).finished);
  assert.equal(typeof claimableCount(s), 'number');
});

test('settings: performance mode overrides heavy options', () => {
  const st = defaultSave().settings;
  assert.equal(effectiveGfx(st).shadowSize, 0);
  const hi = effectiveGfx({ ...st, pixel: false, quality: 'hoch', shadows: 'hoch', particles: 1 }, 2);
  assert.equal(hi.pixelRatio, 2);
  assert.equal(hi.shadowSize, 2048);
  const perf = effectiveGfx({ ...st, quality: 'hoch', shadows: 'hoch', perfMode: true });
  assert.equal(perf.quality, 'niedrig');
  assert.equal(perf.shadowSize, 0);
  assert.equal(perf.fpsLimit, 30);
  assert.ok(perf.particles <= 0.35);
});

test('save: snapshots, recovery from a broken save and backup, no duplicate uids', () => {
  const st = memStorage();
  const sys = new SaveSystem(st);
  const s = defaultSave();
  s.currency = 111;
  const t0 = Date.UTC(2026, 11, 18);
  sys.save(s, t0);
  assert.equal(sys.snapshots().length, 1, 'first save makes a snapshot');
  s.currency = 222;
  sys.save(s, t0 + 1000);
  assert.equal(sys.snapshots().length, 1, 'not again within 15 min');
  sys.save(s, t0 + SNAP_EVERY + 1);
  assert.equal(sys.snapshots().length, 2);
  st.mem.set(SAVE_KEY, '{broken');
  st.mem.set(BACKUP_KEY, 'also broken');
  const fresh = new SaveSystem(st);
  assert.equal(fresh.load().currency, 222, 'newest snapshot rescues the game');
  assert.ok(fresh.recovered);
  assert.equal(fresh.restoreSnapshot(t0).currency, 111);
  const dup = defaultSave();
  dup.creatures.push(createCreature(1, 'mini_kack'), createCreature(1, 'mini_kack'));
  st.mem.set(SAVE_KEY, serialize(dup));
  assert.equal(new SaveSystem(st).load().creatures.length, 1);
});

test('tutorial: steps need real actions after the start, rewards only once', () => {
  const s = defaultSave();
  s.stats.produced = 4; // old player: earlier actions do not count
  startTutorial(s);
  assert.equal(checkTutorial(s).length, 0);
  assert.equal(currentStep(s).id, 'produce');
  s.stats.produced++;
  s.creatures.push(createCreature(1, 'mini_kack'));
  const coins = s.currency;
  assert.equal(checkTutorial(s).length, 1);
  assert.ok(s.currency > coins);
  assert.ok(tutorialFlag(s, 'tab_kollektion'));
  assert.equal(checkTutorial(s)[0].step.id, 'creature');
  startTutorial(s); // restart: everything again, no second reward
  assert.equal(currentStep(s).id, 'produce');
  s.stats.produced++;
  const c2 = s.currency;
  checkTutorial(s);
  assert.equal(s.currency, c2);
  assert.equal(TUTORIAL_STEPS.length, 10);
});

test('valuable creatures are recognised', () => {
  const s = defaultSave();
  const c = createCreature(1, 'mini_kack');
  assert.equal(valuableReason(s, c, rarityTier), '');
  c.level = 25;
  assert.match(valuableReason(s, c, rarityTier), /Level/);
  s.team = [1];
  c.level = 1;
  assert.match(valuableReason(s, c, rarityTier), /Team/);
});
