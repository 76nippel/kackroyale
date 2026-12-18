// Versioned, defensive localStorage save system with backup and migration.

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'kackroyale_save';
export const BACKUP_KEY = 'kackroyale_save_backup';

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
    currency: 25,
    highscores: [],
    achievements: {},
    stats: { runs: 0, kills: 0, bossKills: 0, produced: 0, evolutions: 0, itemsCollected: 0, secretsFound: 0, fusions: 0, bestWave: 0, playTime: 0 },
    settings: { volume: 0.7, music: 0.45, pixel: true, sensitivity: 1, invertY: false },
    nextUid: 1,
    tutorialSeen: false,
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
    }));
  const maxUid = d.creatures.reduce((m, c) => Math.max(m, c.uid), 0);
  d.nextUid = Math.max(d.nextUid, maxUid + 1);
  if (!d.creatures.some((c) => c.uid === d.activeCreature)) d.activeCreature = d.creatures[0]?.uid ?? null;
  d.currency = Math.max(0, Math.floor(+d.currency || 0));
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
    if (storage.memoryOnly) this.lastError = 'Browser-Speicher nicht verfügbar: Fortschritt geht beim Schließen verloren.';
    this.lastError = null;
  }

  load() {
    for (const key of [SAVE_KEY, BACKUP_KEY]) {
      try {
        const raw = this.storage?.getItem(key);
        if (!raw) continue;
        return deserialize(raw);
      } catch (err) {
        this.lastError = `${key}: ${err.message}`;
        console.warn('[Save] konnte nicht laden', key, err);
      }
    }
    return defaultSave();
  }

  save(data) {
    try {
      const prev = this.storage.getItem(SAVE_KEY);
      if (prev) this.storage.setItem(BACKUP_KEY, prev);
      this.storage.setItem(SAVE_KEY, serialize(data));
      return true;
    } catch (err) {
      this.lastError = err.message;
      console.warn('[Save] Speichern fehlgeschlagen', err);
      return false;
    }
  }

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
