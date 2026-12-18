// The five arena biomes: look, lighting, music, hazards, enemies and bosses.
// river.kind decides what the river does: sewage (slow + small dmg), lava / acid / blood (dmg), void (fall + respawn).

export const BIOMES = {
  kloake: {
    name: 'KLOAKEN-KATAKOMBEN', icon: '🕳️', accent: '#8ac83a',
    desc: 'Feuchte Abwasserkanäle voller Ratten. Hier fing alles an.',
    sky: '#2a3018', fog: [26, 70],
    hemi: ['#d8e0b0', '#4a3a1a', 1.7], sun: '#fff0d0', sunI: 1.6,
    lights: ['#5aff3a', '#5aff3a', '#ffaa5a', '#ffd23f'],
    floor: ['#6a6a52', '#5a5a44'], wall: ['#4a5a4a', ['#2a3a1a', '#5a4a2a', '#1a2a1a']], pillar: ['#8a8a72', '#7a7a62'],
    pool: { color: '#5aff2a', emissive: '#1a6a0a', kind: 'slime' },
    river: { color: '#5a6a2a', emissive: '#1a2a0a', kind: 'sewage', dps: 6 },
    ambient: { color: ['#8ac83a', '#5a7a3a'], gravity: -0.4 },
    music: 'kloake',
    enemies: { ratte: 5, buerste: 3, seife: 2.5, duftbombe: 2, roboter: 1.6, riesenratte: 2 },
    boss: 'kloakenkoenig', extraBosses: ['kloschuessel', 'puempel'],
    reward: 1, gravity: 1,
  },
  lava: {
    name: 'LAVA-TOILETTE', icon: '🌋', accent: '#ff5a1f',
    desc: 'Glühende Porzellanbecken über einem Fluss aus flüssigem Durchfall.',
    sky: '#3a0e04', fog: [20, 62],
    hemi: ['#ffb070', '#5a1000', 1.5], sun: '#ff9a5a', sunI: 1.4,
    lights: ['#ff4a00', '#ff8a00', '#ff2a00', '#ffd23f'],
    floor: ['#4a2a22', '#3a1e18'], wall: ['#5a2a1a', ['#2a0a00', '#8a2a00', '#1a0500']], pillar: ['#6a3a2a', '#4a2a1a'],
    pool: { color: '#ff5a00', emissive: '#ff2a00', kind: 'lava' },
    river: { color: '#ff4a00', emissive: '#ff2a00', kind: 'lava', dps: 22 },
    ambient: { color: ['#ff8a00', '#ffd000', '#ff3a00'], gravity: -1.2 },
    music: 'lava',
    enemies: { ratte: 2, buerste: 2, lavaklumpen: 4, imp: 2, duftbombe: 2, roboter: 1.2 },
    boss: 'lava_darmzerstoerer', extraBosses: ['kloschuessel', 'desinfektor'],
    reward: 1.25, gravity: 1,
  },
  gift: {
    name: 'GIFT-SUMPF', icon: '☣️', accent: '#b6ff00',
    desc: 'Ein brodelnder Sumpf voller Bakterien, Sporen und Salmonellen.',
    sky: '#1a2a08', fog: [14, 52],
    hemi: ['#c8ff7a', '#1a3a0a', 1.4], sun: '#e0ffa0', sunI: 1.1,
    lights: ['#b6ff00', '#7aff00', '#c8ff5a', '#9b4dd1'],
    floor: ['#3a4a1a', '#2e3c14'], wall: ['#3a4a2a', ['#1a2a0a', '#5a6a1a', '#2a1a3a']], pillar: ['#5a6a3a', '#4a5a2a'],
    pool: { color: '#9b4dd1', emissive: '#3a0a5a', kind: 'poison' },
    river: { color: '#9aff3a', emissive: '#2a6a00', kind: 'acid', dps: 14 },
    ambient: { color: ['#b6ff00', '#9b4dd1'], gravity: -0.3 },
    music: 'gift',
    enemies: { bakterie: 5, ratte: 2, seife: 2.5, duftbombe: 2.5, riesenratte: 1.5 },
    boss: 'salmonellen_satan', extraBosses: ['desinfektor', 'puempel'],
    reward: 1.5, gravity: 1,
  },
  daemon: {
    name: 'DÄMONEN-DARM', icon: '😈', accent: '#ff2a6a',
    desc: 'Pulsierende Darmwände, Blutflüsse und kichernde Imps.',
    sky: '#2a0410', fog: [16, 58],
    hemi: ['#ff7a9a', '#3a0010', 1.4], sun: '#ff5a7a', sunI: 1.2,
    lights: ['#ff1a4a', '#c41a1a', '#ff5a00', '#ff2aaa'],
    floor: ['#6a2a32', '#5a1e28'], wall: ['#7a2a3a', ['#4a0a1a', '#a03a4a', '#2a0010']], pillar: ['#8a3a4a', '#6a2a3a'],
    pool: { color: '#c41a2a', emissive: '#4a0008', kind: 'blood' },
    river: { color: '#a8001a', emissive: '#5a0010', kind: 'blood', dps: 16 },
    ambient: { color: ['#ff2a4a', '#ff8a00'], gravity: -0.8 },
    music: 'daemon',
    enemies: { imp: 5, ratte: 1.5, buerste: 2.5, bakterie: 2, roboter: 1.5, lavaklumpen: 1.5 },
    boss: 'haemorrhoiden_colossus', extraBosses: ['puempel', 'kloschuessel'],
    reward: 1.75, gravity: 1,
  },
  galaxie: {
    name: 'GALAKTISCHER ABORT', icon: '🌌', accent: '#8a6aff',
    desc: 'Eine schwebende Weltraumtoilette. Geringe Schwerkraft, Schwarze Löcher, Aliens.',
    sky: '#06041a', fog: [30, 90],
    hemi: ['#a0a0ff', '#1a0a3a', 1.3], sun: '#c0b0ff', sunI: 1.3,
    lights: ['#6a4dff', '#ff8aff', '#4ac8ff', '#ffffff'],
    floor: ['#2a2a4a', '#1e1e3a'], wall: ['#2a2a5a', ['#0a0a2a', '#4a3a8a', '#1a0a3a']], pillar: ['#4a4a7a', '#3a3a6a'],
    pool: { color: '#4ac8ff', emissive: '#1a3a8a', kind: 'slime' },
    river: { color: '#000000', emissive: '#2a0a5a', kind: 'void', dps: 0 },
    ambient: { color: ['#ffffff', '#8a8aff', '#ff8aff'], gravity: 0.2 },
    music: 'galaxie',
    enemies: { alien: 5, roboter: 2.5, seife: 2, imp: 1.5, bakterie: 1.5 },
    boss: 'abortgott', extraBosses: ['desinfektor', 'kloschuessel'],
    reward: 2.2, gravity: 0.62,
  },
};

export const BIOME_ORDER = ['kloake', 'lava', 'gift', 'daemon', 'galaxie'];

export const getBiome = (id) => BIOMES[id] || BIOMES.kloake;

// The boss for a boss wave: the biome's own boss first, then a rotation with older bosses.
export function bossForWave(biomeId, wave) {
  const b = getBiome(biomeId);
  const n = Math.floor(wave / 5) - 1;
  const list = [b.boss, ...b.extraBosses];
  return n === 0 ? b.boss : list[n % list.length];
}

// Records a finished run in save.arena; returns { completedNow, unlocked } for the result screen.
export function recordBiomeRun(save, biomeId, { wave, score, mainBossKilled, bossKills }) {
  const ar = save.arena;
  const out = { completedNow: false, unlocked: null };
  ar.best[biomeId] = Math.max(ar.best[biomeId] || 0, score);
  ar.bossKills[biomeId] = (ar.bossKills[biomeId] || 0) + bossKills;
  if (mainBossKilled && !ar.completed[biomeId]) {
    ar.completed[biomeId] = Date.now();
    out.completedNow = true;
    const next = BIOME_ORDER[BIOME_ORDER.indexOf(biomeId) + 1];
    if (next && !ar.unlocked.includes(next)) {
      ar.unlocked.push(next);
      out.unlocked = next;
    }
  }
  if (!ar.waveBest) ar.waveBest = {};
  ar.waveBest[biomeId] = Math.max(ar.waveBest[biomeId] || 0, wave);
  return out;
}

// Boss rewards: first kill of the biome boss pays extra.
export function bossReward(biomeId, first) {
  const b = getBiome(biomeId);
  return { crystals: Math.round((first ? 5 : 1) * b.reward), coins: Math.round((first ? 150 : 40) * b.reward) };
}
