// Creature skins and accessories (bought in the shop or earned through achievements).

// body color overrides; anim: rainbow (hue cycles) | pulse (emissive pulses)
export const SKINS = {
  pastell:    { name: 'Pastell', color: '#ffb6d9', rarity: 'uncommon', price: { coins: 220 } },
  tarn:       { name: 'Tarnfleck', color: '#4a5a2a', rarity: 'uncommon', price: { coins: 220 } },
  neon:       { name: 'Neon', color: '#39ff14', emissive: '#1a8a00', rarity: 'rare', price: { coins: 380 } },
  chrom:      { name: 'Chrom', color: '#d0d0e0', shiny: true, rarity: 'rare', price: { coins: 450 } },
  lava:       { name: 'Lavastrom', color: '#3a0a00', emissive: '#ff4a00', anim: 'pulse', rarity: 'epic', price: { coins: 700 } },
  gold:       { name: 'Echtgold', color: '#ffd23f', emissive: '#4a3000', shiny: true, rarity: 'legendary', price: { coins: 1100 } },
  diamant:    { name: 'Diamant', color: '#bff8ff', emissive: '#205a6a', shiny: true, rarity: 'legendary', price: { crystals: 8 } },
  nacht:      { name: 'Nachtschatten', color: '#1a1030', emissive: '#4a1a8a', anim: 'pulse', rarity: 'epic', exclusive: true },
  regenbogen: { name: 'Regenbogen', color: '#ff4a4a', anim: 'rainbow', shiny: true, rarity: 'mythical', price: { crystals: 15 } },
};

// extra: a model part from CreatureModel
export const ACCESSORIES = {
  sonnenbrille:    { name: 'Sonnenbrille', icon: '🕶️', extra: 'sunglasses', rarity: 'uncommon', price: { coins: 180 } },
  partyhut:        { name: 'Partyhut', icon: '🥳', extra: 'partyhat', rarity: 'uncommon', price: { coins: 160 } },
  fliege:          { name: 'Fliege', icon: '🎀', extra: 'bowtie', rarity: 'uncommon', price: { coins: 150 } },
  schal:           { name: 'Schal', icon: '🧣', extra: 'scarf', rarity: 'common', price: { coins: 100 } },
  zylinder:        { name: 'Zylinder', icon: '🎩', extra: 'hat', rarity: 'rare', price: { coins: 300 } },
  helm:            { name: 'Ritterhelm', icon: '⛑️', extra: 'helmet', rarity: 'rare', price: { coins: 320 } },
  monokel:         { name: 'Monokel', icon: '🧐', extra: 'monocle', rarity: 'rare', price: { coins: 280 } },
  kopfhoerer:      { name: 'Gamer-Kopfhörer', icon: '🎧', extra: 'headphones', rarity: 'epic', price: { coins: 520 } },
  krone:           { name: 'Krone', icon: '👑', extra: 'crown', rarity: 'legendary', price: { crystals: 6 } },
  heiligenschein:  { name: 'Heiligenschein', icon: '😇', extra: 'halo', rarity: 'legendary', price: { crystals: 6 } },
};
