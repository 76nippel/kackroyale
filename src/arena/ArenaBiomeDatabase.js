// The five sewer biomes: look, lighting, music, hazards, enemies and bosses.
// river.kind decides what the canal does: sewage (slow + small dmg), lava / acid / blood (dmg), void (fall + respawn).
// sewer: the style SewerEnvironment builds the map from (textures, lamps, props, vault height).
// Ids stay the same as before so old saves keep their progress.

export const BIOMES = {
  kloake: {
    name: 'DER ALTE HAUPTKANAL', icon: '🕳️', accent: '#8ac83a',
    desc: 'Riesige Backsteintunnel, rostige Rohre, dunkles Wasser und verfallene Wartungswege.',
    sky: '#050604', fog: [14, 52],
    hemi: ['#a8b090', '#2a2010', 0.75], sun: '#c8d0a0', sunI: 0.35,
    floor: ['#4a4a3e', '#3e3e34'], pillar: ['#5a3a2a', '#4a2e22'],
    pool: { color: '#5aff2a', emissive: '#1a6a0a', kind: 'slime' },
    river: { color: '#3a3a1a', emissive: '#14200a', kind: 'sewage', dps: 6, foam: '#8a8a5a' },
    ambient: { color: ['#8a8a6a', '#5a6a3a'], gravity: -0.2 },
    sewer: {
      brick: '#6a3a28', mortar: '#2a2018', moss: '#3a5a1a', concrete: '#4a4a40', stain: '#2a2a10',
      metal: '#5a5a5a', rust: '#7a3a12', pipe: '#6a5a4a', lamp: '#ffd27a', lamps: ['#ffd27a', '#7aff5a', '#ff3a1a'],
      vault: 8, props: ['rubble', 'brokenBridge', 'trash'], gas: '#c8d0a0',
    },
    music: 'kloake',
    enemies: { ratte: 5, buerste: 3, seife: 2.5, duftbombe: 2, roboter: 1.6, riesenratte: 2, panzerkaefer: 1.6, kloakenfliege: 1.6 },
    boss: 'kloakenkoenig', extraBosses: ['kloschuessel', 'puempel'],
    reward: 1, gravity: 1,
  },
  gift: {
    name: 'DIE GIFTGRUBE', icon: '☣️', accent: '#b6ff00',
    desc: 'Giftgrüne Brühe, Schleim an jeder Wand, giftige Dämpfe und leuchtende Pilze.',
    sky: '#040a02', fog: [10, 44],
    hemi: ['#b6ff7a', '#0a2000', 0.7], sun: '#c8ff8a', sunI: 0.3,
    floor: ['#2e3a1a', '#263214'], pillar: ['#3a4a2a', '#2a3a1a'],
    pool: { color: '#9b4dd1', emissive: '#3a0a5a', kind: 'poison' },
    river: { color: '#6aff1a', emissive: '#2a8a00', kind: 'acid', dps: 14, foam: '#e8ffa0' },
    ambient: { color: ['#b6ff00', '#9b4dd1'], gravity: -0.3 },
    sewer: {
      brick: '#3a4a2a', mortar: '#141c0a', moss: '#7aff2a', concrete: '#36402a', stain: '#4a6a00',
      metal: '#4a5a4a', rust: '#5a6a1a', pipe: '#4a5a3a', lamp: '#b6ff00', lamps: ['#b6ff00', '#7aff00', '#c8ff5a'],
      vault: 7, props: ['mushrooms', 'slime', 'toxicBarrels', 'trash'], gas: '#9aff3a', glow: '#b6ff00',
    },
    music: 'gift',
    enemies: { bakterie: 5, ratte: 2, seife: 2.5, duftbombe: 2.5, riesenratte: 1.5, kloakenfliege: 2, schleimmoerser: 1.6 },
    boss: 'salmonellen_satan', extraBosses: ['desinfektor', 'puempel'],
    reward: 1.5, gravity: 1,
  },
  lava: {
    name: 'DIE INDUSTRIE-KANALISATION', icon: '⚙️', accent: '#ff8a1a',
    desc: 'Große Maschinen, Metallplattformen, Zahnräder, Druckleitungen und heißes Industrieabwasser.',
    sky: '#0a0503', fog: [14, 52],
    hemi: ['#ffc890', '#2a1000', 0.7], sun: '#ffb070', sunI: 0.35,
    floor: ['#4a4a50', '#3a3a40'], pillar: ['#5a5a60', '#4a4a50'],
    pool: { color: '#ff7a00', emissive: '#ff3a00', kind: 'lava' },
    river: { color: '#ff6a00', emissive: '#ff3a00', kind: 'lava', dps: 20, foam: '#ffd000' },
    ambient: { color: ['#ff8a00', '#ffd000', '#888888'], gravity: -0.9 },
    sewer: {
      brick: '#4a4a52', mortar: '#1a1a1e', moss: null, concrete: '#4a4a4e', stain: '#2a1a0a', metalFloor: true,
      metal: '#6a6a72', rust: '#8a4a12', pipe: '#c8a01a', lamp: '#ff8a1a', lamps: ['#ff8a1a', '#ff2a1a', '#ffd000'],
      vault: 8, props: ['machines', 'gears', 'trash'], gas: '#e0e0e0',
    },
    music: 'lava',
    enemies: { ratte: 2, buerste: 2, lavaklumpen: 4, imp: 2, duftbombe: 2, roboter: 2.5, panzerkaefer: 2, schleimmoerser: 1.6 },
    boss: 'lava_darmzerstoerer', extraBosses: ['kloschuessel', 'desinfektor'],
    reward: 1.25, gravity: 1,
  },
  daemon: {
    name: 'DER VERGESSENE UNTERGRUND', icon: '🗿', accent: '#c46bff',
    desc: 'Alte Ruinen, überwucherte Mauern, leuchtende Symbole und versteckte Räume.',
    sky: '#05030a', fog: [12, 48],
    hemi: ['#b0a0d0', '#100a20', 0.65], sun: '#c0a0ff', sunI: 0.3,
    floor: ['#3a3640', '#302c36'], pillar: ['#5a5460', '#4a4450'],
    pool: { color: '#5a1a6a', emissive: '#2a0a3a', kind: 'blood' },
    river: { color: '#2a1030', emissive: '#4a1a6a', kind: 'blood', dps: 14, foam: '#a06ad0' },
    ambient: { color: ['#c46bff', '#7aff9a'], gravity: -0.4 },
    sewer: {
      brick: '#5a5460', mortar: '#1a1620', moss: '#2a6a2a', concrete: '#46424c', stain: '#1a2a1a',
      metal: '#4a4a52', rust: '#5a3a2a', pipe: '#5a5a52', lamp: '#c46bff', lamps: ['#c46bff', '#7aff9a', '#ff5aaa'],
      vault: 9, props: ['ruins', 'vines', 'runes', 'mushrooms'], gas: '#a07ad0', glow: '#7aff9a', rune: '#c46bff', vine: '#2a5a1a',
    },
    music: 'daemon',
    enemies: { imp: 5, ratte: 1.5, buerste: 2.5, bakterie: 2, roboter: 1.5, lavaklumpen: 1.5, panzerkaefer: 1.8, kloakenfliege: 1.8, schleimmoerser: 1.5 },
    boss: 'haemorrhoiden_colossus', extraBosses: ['puempel', 'kloschuessel'],
    reward: 1.75, gravity: 1,
  },
  galaxie: {
    name: 'DER KÖNIGSSCHACHT', icon: '👑', accent: '#ff3a5a',
    desc: 'Die gewaltige Boss-Halle tief unter der Stadt: Riesenrohre, Wasserfälle und ein bodenloser Abgrund.',
    sky: '#030206', fog: [18, 70],
    hemi: ['#d0a0c0', '#100410', 0.7], sun: '#ff9ab0', sunI: 0.35,
    floor: ['#3a3236', '#2e282c'], pillar: ['#6a3a3a', '#5a2e2e'],
    pool: { color: '#4ac8ff', emissive: '#1a3a8a', kind: 'slime' },
    river: { color: '#000000', emissive: '#3a0a2a', kind: 'void', dps: 0, foam: '#ff3a5a' },
    ambient: { color: ['#ff5a7a', '#ffd23f', '#ffffff'], gravity: -0.3 },
    sewer: {
      brick: '#5a2a2a', mortar: '#1a0a0a', moss: '#3a4a1a', concrete: '#3e3438', stain: '#2a0a0a',
      metal: '#5a4a4a', rust: '#8a3a1a', pipe: '#7a5a3a', lamp: '#ff3a5a', lamps: ['#ff3a5a', '#ffd23f', '#c46bff'],
      vault: 13, props: ['giantPipes', 'waterfalls', 'rubble', 'trash'], gas: '#ffb0c0',
    },
    music: 'galaxie',
    enemies: { alien: 2, roboter: 2.5, seife: 2, imp: 2.5, bakterie: 1.5, riesenratte: 2, panzerkaefer: 2, kloakenfliege: 2, schleimmoerser: 2 },
    boss: 'abortgott', extraBosses: ['desinfektor', 'kloschuessel'],
    reward: 2.2, gravity: 1,
  },
};

export const BIOME_ORDER = ['kloake', 'gift', 'lava', 'daemon', 'galaxie'];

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
