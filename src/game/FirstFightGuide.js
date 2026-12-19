// Guided first arena fight: each hint stays until the player really did it.
export const GUIDE_STEPS = [
  { id: 'move', text: 'Bewege dich mit WASD (Handy: linker Stick).', done: (g) => g.moved > 4 },
  { id: 'hit', text: 'Hau zu: Linksklick (Handy: HAU). Triff einen Gegner!', done: (g) => g.damage > 0 },
  { id: 'roll', text: 'Weiche aus: C (Handy: ROLLE). Beim Rollen bist du kurz unverwundbar.', done: (g) => g.rolled },
  { id: 'combo', text: 'Triff mehrmals schnell hintereinander: ab ×3 gibt es COMBO-Punkte.', done: (g) => g.combo >= 3 },
  { id: 'special', text: 'Spezialangriff: E (Handy: E), sobald die Spezial-Leiste voll ist.', done: (g) => g.specials > 0 },
  { id: 'wave', text: 'Besiege alle Gegner der ersten Welle!', done: (g) => g.wave >= 2 },
];

// index of the first step not yet done (steps done early count too)
export const guideIndex = (g) => {
  const i = GUIDE_STEPS.findIndex((s) => !s.done(g));
  return i < 0 ? GUIDE_STEPS.length : i;
};
