// Glücks-Klo opening: the player flushes three times, the bowl shakes harder each time and glows in the
// colour of the best item inside, then a water geyser shoots the items out one by one.
import { ITEMS, RARITIES } from '../inventory/FoodDatabase.js';
import { pixelEmoji } from '../ui/PixelEmoji.js';
import { esc } from '../ui/dom.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ord = (id) => RARITIES[ITEMS[id].rarity].order;

export function playKloOpening(ui, audio, got) {
  const ids = Object.entries(got || {}).flatMap(([id, n]) => Array(n).fill(id)).sort((a, b) => ord(a) - ord(b));
  const best = ids.length ? RARITIES[ITEMS[ids[ids.length - 1]].rarity] : RARITIES.common;
  const el = document.createElement('div');
  el.className = 'klo-open';
  el.style.setProperty('--glow', best.color);
  el.innerHTML = `<div class="klo-rays"></div><div class="klo-stage"><div class="klo-geyser"></div><img class="klo-toilet" alt="Glücks-Klo" src="${pixelEmoji('🚽')}"></div>
    <div class="klo-items"></div><p class="klo-hint">Drück 3× auf die Spülung!</p><button class="btn go klo-done hidden">Einsammeln</button>`;
  ui.root.appendChild(el);
  const toilet = el.querySelector('.klo-toilet');
  const hint = el.querySelector('.klo-hint');
  audio.play('gurgle');
  return new Promise((resolve) => {
    let presses = 0;
    const press = async () => {
      if (presses >= 3) return;
      presses++;
      el.dataset.stage = presses;
      toilet.classList.remove('shake');
      void toilet.offsetWidth;
      toilet.classList.add('shake');
      audio.play(presses < 3 ? 'bubble' : 'flush');
      hint.textContent = presses < 3 ? `Noch ${3 - presses}× …` : '';
      if (presses < 3) return;
      // the flush: geyser, flash, rays in the best rarity colour, then the items fly out
      el.removeEventListener('click', press);
      await wait(500);
      el.classList.add('flushed');
      ui.flash(best.color, 0.7);
      audio.play('explosion');
      await wait(350);
      const list = el.querySelector('.klo-items');
      for (const [i, id] of ids.entries()) {
        const it = ITEMS[id];
        const r = RARITIES[it.rarity];
        const card = document.createElement('div');
        card.className = 'klo-item';
        card.style.setProperty('--c', r.color);
        card.style.setProperty('--dx', `${(i - (ids.length - 1) / 2) * 40}px`);
        card.innerHTML = `<span class="ki-icon"><img class="pxe" alt="" src="${pixelEmoji(it.icon)}"></span><b>${esc(it.name)}</b><small>${esc(r.de)}</small>`;
        list.appendChild(card);
        audio.play(r.order >= 4 ? 'fusionLegendary' : r.order >= 2 ? 'rareBuy' : 'coin');
        if (r.order >= 4) ui.bigText(r.de.toUpperCase() + '!', 'gold');
        await wait(r.order >= 3 ? 800 : 500);
      }
      if (!ids.length) list.innerHTML = '<p>Das Klo war verstopft … dein Inventar ist voll.</p>';
      el.querySelector('.klo-done').classList.remove('hidden');
    };
    el.addEventListener('click', press);
    el.querySelector('.klo-done').addEventListener('click', (e) => {
      e.stopPropagation();
      el.remove();
      resolve();
    });
  });
}
