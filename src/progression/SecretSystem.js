// Secrets and easter eggs. Found secrets are stored with a timestamp; hints are only shown for some of them,
// the rest must be discovered by the player.
import { grantReward } from '../systems/ProgressionSystem.js';
import { BIOMES, BIOME_ORDER } from '../arena/ArenaBiomeDatabase.js';

export const SECRETS = {
  rezept_chimaere: { name: 'Das Schimmel-Rezept', hint: 'Käse, Pilze und Schatten ergeben zusammen etwas Lebendiges.', reward: { crystals: 3 } },
  rezept_kosmos: { name: 'Kosmisches Festmahl', reward: { crystals: 5 } },
  poster: { name: 'Posterfan', hint: 'Das Poster an der Wand will beachtet werden.', reward: { coins: 300 } },
  kuehlschrank: { name: 'Kühlschrank-Plünderer', reward: { items: { omas_eintopf: 1 } } },
  codewort: { name: 'Das Codewort', hint: 'Tippe in der Lobby das Lieblingswort jeder Kackwurst.', reward: { crystals: 2 } },
  kalle: { name: 'Kalles Erbe', reward: { accessory: 'krone' } },
  opa: { name: 'Opa Rattes Wunsch', hint: 'Manchmal sitzt ein alter Kauz in der Kanalisation.', reward: { items: { entwicklungskern: 2 } } },
  ...Object.fromEntries(BIOME_ORDER.map((id) => [`raum_${id}`, { name: `Geheimraum: ${BIOMES[id].name}`, hint: id === 'kloake' ? 'Eine Wand im Hauptkanal klingt hohl.' : null, reward: { crystals: 1 } }])),
  urkacker: { name: 'Das Uralte erwacht', reward: { coins: 500 } },
  urkacker_sieg: { name: 'Bezwinger des Ur-Kackers', reward: { creature: 'ur_haufen' } },
};
export const SECRET_COUNT = Object.keys(SECRETS).length;

// food combinations that produce a secret species instead of the forecast
export const SECRET_RECIPES = [
  { foods: ['pilzpfanne', 'schattenpilz', 'schimmelkaese'], species: 'kackchimaere', secret: 'rezept_chimaere' },
  { foods: ['einhorn_muesli', 'schwarzes_loch_burrito', 'sternenstaub_keks'], species: 'galaktischer_kackkoenig', secret: 'rezept_kosmos' },
];
export function secretRecipe(foodIds) {
  const key = [...foodIds].sort().join(',');
  return SECRET_RECIPES.find((r) => r.foods.join(',') === key) || null;
}

export const CODEWORD = 'kacka';
export const isFound = (save, id) => !!save.secrets[id];
export const foundCount = (save) => Object.keys(SECRETS).filter((id) => save.secrets[id]).length;
// the hidden raid boss wakes once every secret room was found
export const urkackerAwake = (save) => BIOME_ORDER.every((id) => save.secrets[`raum_${id}`]);

// marks a secret as found and grants its reward once; returns { def, text } or null
export function discoverSecret(save, id, now = Date.now()) {
  const def = SECRETS[id];
  if (!def || save.secrets[id]) return null;
  save.secrets[id] = now;
  save.stats.secretsDiscovered = (save.stats.secretsDiscovered || 0) + 1;
  const text = grantReward(save, def.reward);
  // finding the last secret room wakes the Ur-Kacker
  const extra = id.startsWith('raum_') && urkackerAwake(save) ? discoverSecret(save, 'urkacker', now) : null;
  return { def, text: extra ? `${text} · ${extra.def.name}!` : text };
}
