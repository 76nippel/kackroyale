// Panel: put food into the slots and start the production.
import { ITEMS, RARITIES, ELEMENTS } from '../inventory/FoodDatabase.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { isDiscovered } from '../creatures/Kackdex.js';
import { forecast } from '../lobby/FeedingSystem.js';
import { feedSlots } from '../systems/ProgressionSystem.js';
import { esc } from './dom.js';

export class FeedPanel {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'feed';
  }

  // how many of an item are still free (not already in a slot)
  free(id) {
    return this.game.inventory.count(id) - this.lui.feed.filter((x) => x === id).length;
  }

  render(root) {
    const save = this.game.save;
    const slots = feedSlots(save);
    const feed = this.lui.feed;
    // drop selections that are no longer owned
    for (let i = feed.length - 1; i >= 0; i--) if (this.free(feed[i]) < 0) feed.splice(i, 1);
    feed.length = Math.min(feed.length, slots);
    const foods = this.game.inventory.list({ category: 'food', sort: 'rarity' });
    const fc = forecast(feed);
    const sp = getSpecies(fc.speciesId);
    const known = isDiscovered(save, sp.id);
    const els = Object.entries(fc.elements).sort((a, b) => b[1] - a[1]);
    const muts = Object.entries(fc.mutChance).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]);

    root.innerHTML = `
      <h2>Füttern &amp; Produzieren</h2>
      <p class="muted">Lege bis zu ${slots} Lebensmittel in die Futterplätze. Mehr Plätze gibt's unter Upgrades.</p>
      <div class="slots">${Array.from({ length: slots }, (_, i) => {
        const it = ITEMS[feed[i]];
        return it ? `<button class="slot full" data-slot="${i}" style="border-color:${RARITIES[it.rarity].color}" title="Entfernen">${it.icon}<small>${esc(it.name)}</small></button>`
          : '<div class="slot">leer</div>';
      }).join('')}</div>
      <div class="forecast">
        <h3>Prognose</h3>
        ${feed.length ? `
          <div>Voraussichtliche Art: <b>${known ? esc(sp.name) : '??? (unentdeckt)'}</b></div>
          <div class="tags">${els.map(([e, w]) => `<span class="tag" style="background:${ELEMENTS[e].color}">${ELEMENTS[e].name} ${w}</span>`).join('')}</div>
          <div class="small">Bonus: LP +${fc.bonus.hp.toFixed(0)} · ANG +${fc.bonus.atk.toFixed(0)} · TEMPO +${fc.bonus.spd.toFixed(1)} · GRÖSSE +${fc.bonus.size.toFixed(2)} (±15 % Zufall)</div>
          <div class="small">Mutationschancen: ${muts.length ? muts.map(([m, p]) => `<span style="color:${MUTATIONS[m].color}">${MUTATIONS[m].name} ${Math.round(p * 100)}%</span>`).join(' · ') : 'keine (4 % Spontanmutation)'}</div>
          <div class="small muted">Zwei passende Mutationen gleichzeitig ergeben eine geheime Spezialform.</div>
        ` : '<div class="muted">Wähle unten Essen aus.</div>'}
      </div>
      <button class="btn big go wide" data-act="produce" ${feed.length ? '' : 'disabled'}>💩 PRODUZIEREN</button>
      <h3>Dein Essen</h3>
      <div class="grid">${foods.map(({ item, count }) => {
        const free = this.free(item.id);
        return `<button class="item" data-add="${item.id}" ${free <= 0 || feed.length >= slots ? 'disabled' : ''} style="--rar:${RARITIES[item.rarity].color}" title="${esc(item.name)}: ${esc(item.description)}">
          <span class="ico">${item.icon}</span><span class="cnt">${free}</span><small>${esc(item.name)}</small></button>`;
      }).join('') || '<p class="muted">Kein Essen im Inventar. Sammle welches in der Arena!</p>'}</div>`;

    root.onclick = (e) => {
      const add = e.target.closest('[data-add]');
      if (add && !add.disabled) {
        feed.push(add.dataset.add);
        this.game.audio.play('chomp');
        this.lui.refresh();
        return;
      }
      const slot = e.target.closest('[data-slot]');
      if (slot) {
        feed.splice(Number(slot.dataset.slot), 1);
        this.game.audio.play('click');
        this.lui.refresh();
        return;
      }
      if (e.target.closest('[data-act="produce"]') && feed.length) {
        const ids = [...feed];
        this.lui.feed = [];
        this.game.produce(ids);
      }
    };
  }
}
