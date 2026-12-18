// Versioned, defensive localStorage save system with backup and migration.
import { BIOME_ORDER } from '../arena/ArenaBiomeDatabase.js';

export const SAVE_VERSION = 3;
export const SAVE_KEY = 'kackroyale_save';
export const BACKUP_KEY = 'kackroyale_save_backup';
export const SNAP_KEY = 'kackroyale_snapshots';
export const SNAP_MAX = 5;
export const SNAP_EVERY = 15 * 60 * 1000; // automatic snapshot at most every 15 minutes

export const DEFAULT_HUMAN = {
  name: 'Horst',
  head: 'rund',
  face: 'pickel',
  eyes: 'glubsch',
  nose: 'knolle',
  mouth: 'grinsen',
  hair: 'vokuhila',
  beard: 'schnauzer',
  clothing: 'unterhemd',
  shoes: 'socken_sandalen',
  accessory: 'keins',
  height: 1.0,
  belly: 1.0,
  skinColor: '#f0b48c',
  hairColor: '#4a2a10',
  shirtColor: '#e8e8d8',
  pantsColor: '#3a4a7a',
  shoeColor: '#7a4a20',
  eyeColor: '#3a7a2a',
};

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    human: { ...DEFAULT_HUMAN },
    inventory: {
      normales_essen: 3, dosenbohnen: 2, verdorbene_pizza: 2, schimmelkaese: 1,
      chili_schote: 1, matschbanane: 2, ballaststoff: 2,
    },
    creatures: [],
    activeCreature: null,
    kackdex: { discovered: {}, mutationsSeen: [] },
    upgrades: {},
    currency: 25, // Kackcoins
    crystals: 3, // Mutationskristalle
    player: { level: 1, xp: 0 },
    highscores: [],
    achievements: {},
    stats: {
      runs: 0, kills: 0, bossKills: 0, produced: 0, evolutions: 0, itemsCollected: 0, secretsFound: 0, fusions: 0, bestWave: 0, playTime: 0,
      eliteKills: 0, shopBuys: 0, coinsEarned: 0, crystalsEarned: 0, legendaryFusions: 0, questsDone: 0, eventsSeen: 0,
      trainings: 0, eggsHatched: 0, wheelSpins: 0, loginDays: 0, teamSwitches: 0,
      arenaWins: 0, arenaLosses: 0, damageDealt: 0, raidWins: 0, dungeonClears: 0, secretsDiscovered: 0, skillsLearned: 0, baseCoins: 0, mutationsApplied: 0,
    },
    shop: { bought: {}, lastFree: -1 },
    fusion: { names: [], history: [] },
    quests: { day: -1, week: -1, daily: [], weekly: [], dailyBonus: -1, weeklyBonus: -1, event: { id: -1, list: [], bonus: false }, chains: {} },
    arena: { selected: 'kloake', unlocked: ['kloake'], completed: {}, best: {}, bossKills: {}, waveBest: {} },
    cosmetics: { skins: [], accessories: [] },
    boosters: { coins: 0, xp: 0, luck: 0, elite: 0 },
    settings: { volume: 0.7, music: 0.45, pixel: true, sensitivity: 1, invertY: false, quality: 'mittel', particles: 1, shadows: 'aus', fpsLimit: 0, camDist: 1, perfMode: false },
    nextUid: 1,
    tutorialSeen: false,
    tutorial: { active: false, skipped: false, started: false, base: {}, flags: {}, done: {}, rewarded: {} },
    itemMeta: { fav: {}, lock: {} },
    team: [], // up to 3 creature uids, [0] = leader (= activeCreature)
    dungeon: { unlocked: ['leicht'], best: {}, clears: {}, runs: 0, deaths: 0, rooms: 0, chests: 0, dailyDone: -1, weeklyDone: -1 },
    raid: { best: {}, wins: {}, attempts: {}, crystalDay: {}, unlocked: {} },
    secrets: {}, // id -> timestamp
    mastery: { levels: {}, title: null },
    prestige: 0,
    base: { level: 1, buildings: [], decor: [], floor: 'fliesen', floors: ['fliesen'], machineAt: 0, labDay: -1 },
    training: { slots: [] }, // { uid, station, mode, start, end, boost }
    eggs: [], // { id, tier, start, end, slot } – slot null = in storage
    nextEggId: 1,
    daily: { streak: 0, lastDay: -1, total: 0, maxSeen: 0, wheelDay: -1, wheelFree: 0, wheelPaid: 0 },
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Recursively fill missing keys from defaults and drop values of the wrong type.
function mergeDefaults(def, val) {
  if (!isObj(def)) {
    if (Array.isArray(def)) return Array.isArray(val) ? val : def;
    return typeof val === typeof def ? val : def;
  }
  if (!isObj(val)) return structuredClone(def);
  const out = { ...val };
  for (const k of Object.keys(def)) out[k] = mergeDefaults(def[k], val[k]);
  return out;
}

function sanitize(data) {
  const d = mergeDefaults(defaultSave(), data);
  d.activeCreature = typeof data?.activeCreature === 'number' ? data.activeCreature : null;
  d.mastery.title = typeof data?.mastery?.title === 'string' ? data.mastery.title.slice(0, 40) : null;
  // inventory: only non-negative integer counts
  for (const [k, v] of Object.entries(d.inventory)) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) delete d.inventory[k];
    else d.inventory[k] = Math.floor(v);
  }
  d.creatures = d.creatures.filter((c) => isObj(c) && typeof c.uid === 'number' && typeof c.speciesId === 'string')
    .map((c) => ({
      uid: c.uid, speciesId: c.speciesId, nickname: typeof c.nickname === 'string' ? c.nickname.slice(0, 24) : null,
      level: Math.max(1, Math.min(50, Math.floor(+c.level || 1))), xp: Math.max(0, +c.xp || 0),
      mutations: Array.isArray(c.mutations) ? c.mutations.filter((m) => typeof m === 'string').slice(0, 3) : [],
      traits: Array.isArray(c.traits) ? c.traits.filter((m) => typeof m === 'string') : [],
      bonus: mergeDefaults({ hp: 0, atk: 0, spd: 0, size: 0 }, c.bonus),
      fed: isObj(c.fed) ? c.fed : {}, kills: +c.kills || 0, born: +c.born || Date.now(),
      fusionName: typeof c.fusionName === 'string' ? c.fusionName.slice(0, 48) : null,
      fusionTier: typeof c.fusionTier === 'string' ? c.fusionTier : null,
      fusionCount: Math.max(0, Math.floor(+c.fusionCount || 0)),
      parents: Array.isArray(c.parents) ? c.parents.filter((x) => typeof x === 'string').slice(0, 2) : null,
      variant: Math.max(0, Math.min(5, Math.floor(+c.variant || 0))),
      skin: typeof c.skin === 'string' ? c.skin : null,
      accessory: typeof c.accessory === 'string' ? c.accessory : null,
      train: mergeDefaults({ atk: 0, hp: 0, spd: 0, def: 0 }, c.train),
      locked: c.locked === true,
      skills: Array.isArray(c.skills) ? c.skills.filter((x) => typeof x === 'string') : [],
      activeSkill: typeof c.activeSkill === 'string' ? c.activeSkill : null,
      devPoints: Math.max(0, Math.floor(Number(c.devPoints) || 0)),
    }))
    // never two creatures with the same uid (a broken save must not duplicate creatures)
    .filter((c, i, all) => all.findIndex((x) => x.uid === c.uid) === i);
  const maxUid = d.creatures.reduce((m, c) => Math.max(m, c.uid), 0);
  d.nextUid = Math.max(d.nextUid, maxUid + 1);
  if (!d.creatures.some((c) => c.uid === d.activeCreature)) d.activeCreature = d.creatures[0]?.uid ?? null;
  // arena team: valid, unique uids; the leader is the active creature
  const owned = new Set(d.creatures.map((c) => c.uid));
  d.team = [...new Set(d.team.filter((u) => owned.has(u)))].slice(0, 3);
  if (d.activeCreature != null) d.team = [d.activeCreature, ...d.team.filter((u) => u !== d.activeCreature)].slice(0, 3);
  d.training.slots = d.training.slots.filter((t) => isObj(t) && owned.has(t.uid) && typeof t.end === 'number');
  d.eggs = d.eggs.filter((e) => isObj(e) && typeof e.tier === 'string' && typeof e.id === 'number');
  d.nextEggId = Math.max(d.nextEggId, ...d.eggs.map((e) => e.id + 1), 1);
  d.currency = Math.max(0, Math.floor(+d.currency || 0));
  d.crystals = Math.max(0, Math.floor(+d.crystals || 0));
  d.player.level = Math.max(1, Math.floor(+d.player.level || 1));
  if (!d.arena.unlocked.includes('kloake')) d.arena.unlocked.unshift('kloake');
  // the biome order changed with the sewer update: a finished biome always unlocks the one after it
  BIOME_ORDER.forEach((id, i) => {
    const next = BIOME_ORDER[i + 1];
    if (next && d.arena.completed[id] && !d.arena.unlocked.includes(next)) d.arena.unlocked.push(next);
  });
  d.fusion.names = d.fusion.names.filter((n) => typeof n === 'string').slice(-500);
  d.fusion.history = d.fusion.history.filter(isObj).slice(-100);
  d.highscores = d.highscores.filter(isObj).slice(0, 10);
  d.version = SAVE_VERSION;
  return d;
}

// version migrations: each takes data of version n and returns version n+1
const MIGRATIONS = {
  1: (d) => {
    // v1 stored currency as "klopapier"
    if (d.klopapier !== undefined && d.currency === undefined) d.currency = d.klopapier;
    delete d.klopapier;
    d.version = 2;
    return d;
  },
  2: (d) => {
    // v3: Klopapier became Kackcoins (same field), new Mutationskristalle; old players get a welcome gift
    d.crystals = 5;
    d.version = 3;
    return d;
  },
};

export function migrate(data) {
  let d = data;
  let v = typeof d.version === 'number' ? d.version : 1;
  while (v < SAVE_VERSION && MIGRATIONS[v]) {
    d = MIGRATIONS[v](d);
    v++;
  }
  return d;
}

function checksum(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function serialize(data) {
  const body = JSON.stringify(data);
  return JSON.stringify({ v: SAVE_VERSION, sum: checksum(body), body });
}

// Returns parsed data or throws.
export function deserialize(raw) {
  const wrapper = JSON.parse(raw);
  if (!isObj(wrapper) || typeof wrapper.body !== 'string') throw new Error('Ungültiges Format');
  if (checksum(wrapper.body) !== wrapper.sum) throw new Error('Prüfsumme falsch');
  const data = JSON.parse(wrapper.body);
  if (!isObj(data)) throw new Error('Ungültige Daten');
  if (typeof data.version === 'number' && data.version > SAVE_VERSION) throw new Error('Spielstand ist neuer als das Spiel');
  return sanitize(migrate(data));
}

// localStorage can be missing or throw (private mode, sandboxed frames): fall back to memory
function defaultStorage() {
  try {
    const s = globalThis.localStorage;
    const k = '__kackroyale_probe';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    const mem = new Map();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), memoryOnly: true };
  }
}

export class SaveSystem {
  constructor(storage = defaultStorage()) {
    this.storage = storage;
    this.lastError = storage.memoryOnly ? 'Browser-Speicher nicht verfügbar: Fortschritt geht beim Schließen verloren.' : null;
  }

  // main save → backup (previous save) → newest working snapshot. recovered tells the game to warn the player.
  load() {
    this.recovered = null;
    const sources = [[SAVE_KEY, () => this.storage?.getItem(SAVE_KEY)], [BACKUP_KEY, () => this.storage?.getItem(BACKUP_KEY)],
      ...this.readSnaps().reverse().map((x) => [`Sicherung ${new Date(x.at).toLocaleString('de-DE')}`, () => x.raw])];
    let failed = false;
    for (const [key, get] of sources) {
      try {
        const raw = get();
        if (!raw) continue;
        const d = deserialize(raw);
        if (failed) this.recovered = key === BACKUP_KEY ? 'letzte Sicherung' : key;
        return d;
      } catch (err) {
        failed = true;
        this.lastError = `${key}: ${err.message}`;
        console.warn('[Save] konnte nicht laden', key, err);
      }
    }
    return defaultSave();
  }

  readSnaps() {
    try {
      const list = JSON.parse(this.storage?.getItem(SNAP_KEY) || '[]');
      return Array.isArray(list) ? list.filter((x) => x && typeof x.raw === 'string' && typeof x.at === 'number') : [];
    } catch {
      return [];
    }
  }

  // list for the UI: { at, label, ok, level, creatures }
  snapshots() {
    return this.readSnaps().map((x) => {
      try {
        const d = deserialize(x.raw);
        return { at: x.at, label: x.label, ok: true, level: d.player.level, creatures: d.creatures.length };
      } catch {
        return { at: x.at, label: x.label, ok: false };
      }
    });
  }

  snapshot(data, label = 'Manuell', now = Date.now()) {
    const list = [...this.readSnaps(), { at: now, label, raw: serialize(data) }];
    // oldest go first; if the storage is full, drop more until it fits
    while (list.length) {
      try {
        this.storage.setItem(SNAP_KEY, JSON.stringify(list.slice(-SNAP_MAX)));
        this.lastSnapAt = now;
        return true;
      } catch {
        list.shift();
      }
    }
    return false;
  }

  restoreSnapshot(at) {
    const x = this.readSnaps().find((s) => s.at === at);
    if (!x) throw new Error('Sicherung nicht gefunden');
    return deserialize(x.raw);
  }

  save(data, now = Date.now()) {
    try {
      const prev = this.storage.getItem(SAVE_KEY);
      if (prev) this.storage.setItem(BACKUP_KEY, prev);
      this.storage.setItem(SAVE_KEY, serialize(data));
      this.lastSaved = now;
      this.lastSnapAt ??= this.readSnaps().at(-1)?.at ?? 0; // cached: parsing all snapshots on every save is slow
      if (now - this.lastSnapAt >= SNAP_EVERY) this.snapshot(data, 'Automatisch', now);
      return true;
    } catch (err) {
      this.lastError = err.message;
      console.warn('[Save] Speichern fehlgeschlagen', err);
      return false;
    }
  }

  // snapshots stay on purpose: "Alles löschen" can be undone from the backup list
  reset() {
    this.storage.removeItem(SAVE_KEY);
    this.storage.removeItem(BACKUP_KEY);
    return defaultSave();
  }

  exportString(data) {
    return serialize(data);
  }

  importString(raw) {
    return deserialize(raw.trim());
  }
}
