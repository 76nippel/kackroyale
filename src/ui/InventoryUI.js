// Panel: inventory with filters, sorting, search, details, selling.
import { RARITIES, RARITY_KEYS, CATEGORIES, ELEMENTS, ITEMS } from '../inventory/FoodDatabase.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { feedSlots } from '../systems/ProgressionSystem.js';
import { sell } from '../shop/Shop.js';
import { itemSources } from '../inventory/ItemSources.js';
import { feedCreature } from '../creatures/EvolutionSystem.js';
import { displayName } from '../creatures/Creature.js';
import { esc } from './dom.js';

export class InventoryUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'overview';
    this.filter = { category: 'all', rarity: 'all', element: 'all', search: '', sort: 'rarity' };
    this.selected = null;
    this.multi = false; // multi-select mode
    this.picked = new Set();
  }

  // feeds n pieces of each id to the active creature; returns pieces fed and level-ups
  feedActive(ids, n) {
    const save = this.game.save;
    const c = save.creatures.find((x) => x.uid === save.activeCreature);
    if (!c) return { ok: false, reason: 'Keine aktive Kreatur.' };
    let fed = 0, ups = 0;
    for (const id of ids) for (let i = 0; i < n; i++) {
      const r = feedCreature(c, save, id);
      if (!r.ok) break;
      fed++;
      ups += r.levelUps || 0;
    }
    return { ok: fed > 0, fed, ups, c, reason: 'Nichts zum Verfüttern.' };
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
        <div class="small muted">Herkunft: ${itemSources(it.id).map(esc).join(' · ')}</div>
        <div class="small">Shoppreis: 🪙 ${it.price} · Stapel ${count}/${it.stack}${it.sellable ? ` · Verkauf: 🪙 ${it.value}` : ' · unverkäuflich'}</div>
        <div class="row">
          <button class="btn small" data-act="fav">${this.game.inventory.isFav(it.id) ? '★ Favorit' : '☆ Favorisieren'}</button>
          <button class="btn small" data-act="lock" title="Gesperrte Gegenstände können nicht verkauft werden">${this.game.inventory.isLocked(it.id) ? '🔒 Gesperrt' : '🔓 Sperren'}</button>
          ${it.category === 'food' ? `<button class="btn small" data-act="feed">Zum Füttern</button><button class="btn small" data-act="feedc" data-n="1">An aktive Kreatur</button>${count > 1 ? `<button class="btn small" data-act="feedc" data-n="${Math.min(5, count)}">${Math.min(5, count)}× verfüttern</button>` : ''}` : ''}
          ${it.category === 'fusion' ? '<button class="btn small" data-act="fusion">Ins Fusionslabor</button>' : it.category !== 'food' ? '<button class="btn small" data-act="lab">Ins Labor</button>' : ''}
          ${it.sellable && !this.game.inventory.isLocked(it.id) ? `<button class="btn small" data-act="sell">Verkaufen (🪙 ${it.value})</button>${count > 1 ? `<button class="btn small" data-act="sellall">Alle (🪙 ${it.value * count})</button>` : ''}` : ''}
        </div>
      </div>`;
  }

  render(root) {
    const inv = this.game.inventory;
    const f = this.filter;
    const rows = inv.list(f);
    if (this.selected && !inv.has(this.selected)) this.selected = null;
    const sel = this.selected ? ITEMS[this.selected] : null;
    const cap = inv.capacity();
    for (const id of this.picked) if (!inv.has(id)) this.picked.delete(id);
    const picked = [...this.picked];
    const sellable = picked.filter((id) => ITEMS[id].sellable && !inv.isLocked(id));
    const sellSum = sellable.reduce((a, id) => a + ITEMS[id].value * inv.count(id), 0);
    const foods = picked.filter((id) => ITEMS[id].category === 'food');
    root.innerHTML = `
      <h2>Inventar <small>${inv.totalCount()} Gegenstände</small></h2>
      <div class="small">Lager: <b>${cap.kinds}</b> von ${cap.kindsMax} Sorten · ${cap.total} / ${cap.max} Plätze in deinen Stapeln${cap.full.length ? ` · <b class="bad">${cap.full.length} Stapel voll</b> (weitere Funde werden zu Kackcoins)` : ''}</div>
      <div class="row">
        <button class="btn small ${this.multi ? 'go' : ''}" data-act="multi">${this.multi ? '✔ Mehrfachauswahl an' : '☐ Mehrfachauswahl'}</button>
        ${this.multi ? `<small>${picked.length} gewählt</small>
          <button class="btn small" data-act="msell" ${sellable.length ? '' : 'disabled'}>Auswahl verkaufen (🪙 ${sellSum})</button>
          <button class="btn small" data-act="mfeed" ${foods.length ? '' : 'disabled'}>Je 1× an aktive Kreatur</button>
          <button class="btn small" data-act="mslots" ${foods.length ? '' : 'disabled'}>In die Futterplätze</button>
          <button class="btn small" data-act="mnone" ${picked.length ? '' : 'disabled'}>Auswahl leeren</button>` : ''}
      </div>
      <div class="filters">
        <input type="search" placeholder="Suchen…" data-f="search" value="${esc(f.search)}">
        <select data-f="category"><option value="all">Alle Kategorien</option><option value="fav" ${f.category === 'fav' ? 'selected' : ''}>★ Favoriten</option><option value="locked" ${f.category === 'locked' ? 'selected' : ''}>🔒 Gesperrt</option>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}" ${f.category === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select data-f="rarity"><option value="all">Alle Seltenheiten</option>${RARITY_KEYS.map((k) => `<option value="${k}" ${f.rarity === k ? 'selected' : ''}>${RARITIES[k].name}</option>`).join('')}</select>
        <select data-f="element"><option value="all">Alle Elemente</option>${Object.entries(ELEMENTS).map(([k, v]) => `<option value="${k}" ${f.element === k ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select>
        <select data-f="sort">${[['rarity', 'Seltenheit'], ['type', 'Typ'], ['element', 'Element'], ['name', 'Name'], ['count', 'Menge'], ['value', 'Wert']].map(([k, v]) => `<option value="${k}" ${f.sort === k ? 'selected' : ''}>Sortieren: ${v}</option>`).join('')}</select>
      </div>
      ${sel ? this.detail(sel, inv.count(sel.id)) : '<p class="muted small">Klicke einen Gegenstand für Details.</p>'}
      <div class="grid">${rows.map(({ item, count, fav, locked }) => `
        <button class="item ${item.id === this.selected || this.picked.has(item.id) ? 'sel' : ''}" data-id="${item.id}" style="--rar:${RARITIES[item.rarity].color}" title="${esc(item.name)}">
          <span class="ico">${item.icon}</span><span class="cnt">${count}</span>${fav || locked || this.picked.has(item.id) ? `<span class="imark">${this.picked.has(item.id) ? '✔' : ''}${fav ? '★' : ''}${locked ? '🔒' : ''}</span>` : ''}<small>${esc(item.name)}</small></button>`).join('') || '<p class="muted">Nichts gefunden.</p>'}</div>`;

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
      if (it) {
        const id = it.dataset.id;
        if (this.multi) { if (this.picked.has(id)) this.picked.delete(id); else this.picked.add(id); }
        this.selected = id;
        this.game.tutorialFlag?.('inventar');
        this.game.audio.play('click');
        this.lui.refresh();
        return;
      }
      const btn = e.target.closest('[data-act]');
      const act = btn?.dataset.act;
      if (!act) return;
      const ui = this.lui.ui;
      if (act === 'multi') { this.multi = !this.multi; this.picked.clear(); this.lui.refresh(); return; }
      if (act === 'mnone') { this.picked.clear(); this.lui.refresh(); return; }
      if (act === 'msell') {
        const lockedN = picked.length - sellable.length;
        ui.confirm(`Verkaufen: ${sellable.map((id) => `${inv.count(id)}× ${ITEMS[id].icon} ${esc(ITEMS[id].name)}`).join(', ')}.<br>Du bekommst 🪙 ${sellSum}.${lockedN ? `<br><small>${lockedN} gesperrte oder unverkäufliche Sorte(n) bleiben liegen.</small>` : ''}`, 'Verkaufen', () => {
          let coins = 0;
          for (const id of sellable) { const r = sell(this.game.save, id, inv.count(id)); if (r.ok) coins += r.coins; }
          this.picked.clear();
          this.game.audio.play('coin');
          ui.toast(`Verkauft für 🪙 ${coins}.`, 'good');
          this.game.persist();
          this.lui.refresh();
        });
        return;
      }
      if (act === 'mfeed' || act === 'feedc') {
        const res = this.feedActive(act === 'mfeed' ? foods : [sel.id], act === 'mfeed' ? 1 : Number(btn.dataset.n) || 1);
        if (!res.ok) { this.game.audio.play('deny'); ui.toast(esc(res.reason)); return; }
        this.game.audio.play('chomp');
        ui.toast(`${esc(displayName(res.c))} hat ${res.fed} Stück gefuttert.${res.ups ? ` ⬆ Jetzt Level ${res.c.level}!` : ''}`, 'good');
        if (res.ups) this.game.audio.play('levelup');
        this.game.persist();
        this.lui.refresh();
        return;
      }
      if (act === 'mslots') {
        const max = feedSlots(this.game.save);
        for (const id of foods) {
          const free = inv.count(id) - this.lui.feed.filter((x) => x === id).length;
          if (this.lui.feed.length < max && free > 0) this.lui.feed.push(id);
        }
        this.game.audio.play('chomp');
        this.lui.open('fuettern');
        return;
      }
      if (!sel) return;
      if (act === 'fav' || act === 'lock') {
        inv.toggleMeta(act, sel.id);
        this.game.persist();
        this.lui.refresh();
      } else if (act === 'sell' || act === 'sellall') {
        const res = sell(this.game.save, sel.id, act === 'sell' ? 1 : inv.count(sel.id));
        if (!res.ok) { this.game.audio.play('deny'); ui.toast(esc(res.reason)); return; }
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
