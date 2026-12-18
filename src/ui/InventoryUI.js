// Panel: inventory with filters, sorting, search, details, selling.
import { RARITIES, RARITY_KEYS, CATEGORIES, ELEMENTS, ITEMS } from '../inventory/FoodDatabase.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { feedSlots } from '../systems/ProgressionSystem.js';
import { sell } from '../shop/Shop.js';
import { esc } from './dom.js';

export class InventoryUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'overview';
    this.filter = { category: 'all', rarity: 'all', search: '', sort: 'rarity' };
    this.selected = null;
  }

  detail(it, count) {
    const props = [];
    for (const [k, label] of [['hp', 'LP'], ['atk', 'ANG'], ['spd', 'TEMPO'], ['size', 'GRÖSSE']]) if (it.props[k]) props.push(`${label} +${it.props[k]}`);
    const els = Object.entries(it.element).map(([e, w]) => `<span class="tag" style="background:${ELEMENTS[e].color}">${ELEMENTS[e].name} ${w}</span>`).join('');
    const muts = Object.entries(it.mutation).map(([m, p]) => `<span style="color:${MUTATIONS[m].color}">${MUTATIONS[m].name} ${Math.round(p * 100)}%</span>`).join(' · ');
    return `
      <div class="detail" style="--rar:${RARITIES[it.rarity].color}">
        <div class="detail-head"><span class="ico big">${it.icon}</span><div><b>${esc(it.name)}</b><br><small>ID: ${it.id} · ${CATEGORIES[it.category]} · <span style="color:${RARITIES[it.rarity].color}">${RARITIES[it.rarity].name}</span> · Anzahl ${count}</small></div></div>
        <p>${esc(it.description)}</p>
        ${props.length ? `<div class="small">Eigenschaften: ${props.join(' · ')}</div>` : ''}
        ${els ? `<div class="tags">${els}</div>` : ''}
        ${muts ? `<div class="small">Mutation: ${muts}</div>` : ''}
        ${it.grants ? `<div class="small">Verleiht: <span style="color:${MUTATIONS[it.grants].color}">${MUTATIONS[it.grants].name}</span> – ${esc(MUTATIONS[it.grants].effect)}</div>` : ''}
        <div class="small muted">Verwendung: ${esc(it.usage)}</div>
        <div class="small">Shoppreis: 🪙 ${it.price} · Stapel ${count}/${it.stack}${it.sellable ? ` · Verkauf: 🪙 ${it.value}` : ' · unverkäuflich'}</div>
        <div class="row">
          ${it.category === 'food' ? '<button class="btn small" data-act="feed">Zum Füttern</button>' : ''}
          ${it.category === 'fusion' ? '<button class="btn small" data-act="fusion">Ins Fusionslabor</button>' : it.category !== 'food' ? '<button class="btn small" data-act="lab">Ins Labor</button>' : ''}
          ${it.sellable ? `<button class="btn small" data-act="sell">Verkaufen (🪙 ${it.value})</button>${count > 1 ? `<button class="btn small" data-act="sellall">Alle (🪙 ${it.value * count})</button>` : ''}` : ''}
        </div>
      </div>`;
  }

  render(root) {
    const inv = this.game.inventory;
    const f = this.filter;
    const rows = inv.list(f);
    if (this.selected && !inv.has(this.selected)) this.selected = null;
    const sel = this.selected ? ITEMS[this.selected] : null;
    root.innerHTML = `
      <h2>Inventar <small>${inv.totalCount()} Gegenstände</small></h2>
      <div class="filters">
        <input type="search" placeholder="Suchen…" data-f="search" value="${esc(f.search)}">
        <select data-f="category"><option value="all">Alle Kategorien</option>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}" ${f.category === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select data-f="rarity"><option value="all">Alle Seltenheiten</option>${RARITY_KEYS.map((k) => `<option value="${k}" ${f.rarity === k ? 'selected' : ''}>${RARITIES[k].name}</option>`).join('')}</select>
        <select data-f="sort">${[['rarity', 'Seltenheit'], ['name', 'Name'], ['count', 'Menge'], ['value', 'Wert']].map(([k, v]) => `<option value="${k}" ${f.sort === k ? 'selected' : ''}>Sortieren: ${v}</option>`).join('')}</select>
      </div>
      ${sel ? this.detail(sel, inv.count(sel.id)) : '<p class="muted small">Klicke einen Gegenstand für Details.</p>'}
      <div class="grid">${rows.map(({ item, count }) => `
        <button class="item ${item.id === this.selected ? 'sel' : ''}" data-id="${item.id}" style="--rar:${RARITIES[item.rarity].color}" title="${esc(item.name)}">
          <span class="ico">${item.icon}</span><span class="cnt">${count}</span><small>${esc(item.name)}</small></button>`).join('') || '<p class="muted">Nichts gefunden.</p>'}</div>`;

    const search = root.querySelector('[data-f="search"]');
    search.addEventListener('input', () => {
      f.search = search.value;
      const pos = search.selectionStart;
      this.lui.refresh();
      const s2 = this.lui.side.querySelector('[data-f="search"]');
      s2.focus();
      s2.setSelectionRange(pos, pos);
    });
    root.onchange = (e) => {
      const k = e.target.dataset.f;
      if (k && k !== 'search') { f[k] = e.target.value; this.lui.refresh(); }
    };
    root.onclick = (e) => {
      const it = e.target.closest('[data-id]');
      if (it) { this.selected = it.dataset.id; this.game.audio.play('click'); this.lui.refresh(); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act || !sel) return;
      if (act === 'sell' || act === 'sellall') {
        const res = sell(this.game.save, sel.id, act === 'sell' ? 1 : inv.count(sel.id));
        if (!res.ok) { this.game.audio.play('deny'); this.lui.ui.toast(esc(res.reason)); return; }
        this.game.audio.play('coin');
        this.game.persist();
        this.lui.refresh();
      } else if (act === 'fusion') {
        this.lui.open('fusion');
      } else if (act === 'feed') {
        const free = inv.count(sel.id) - this.lui.feed.filter((x) => x === sel.id).length;
        if (this.lui.feed.length >= feedSlots(this.game.save) || free <= 0) {
          this.game.audio.play('deny');
          this.lui.ui.toast('Alle Futterplätze belegt (oder keins mehr übrig).');
          return;
        }
        this.lui.feed.push(sel.id);
        this.game.audio.play('chomp');
        this.lui.open('fuettern');
      } else if (act === 'lab') {
        this.lui.open('labor');
      }
    };
  }
}
