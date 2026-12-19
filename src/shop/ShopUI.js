// Panel: KACKROYALE MARKET — categories, rotating offers, free daily reward, buying and selling.
import { SHOP_CATEGORIES, CATALOG } from './ShopDatabase.js';
import { buy, sell, sellPrice, currentOffers, inAssortment, buyBlocker, boughtCount, freeRewardReady, claimFreeReward, pruneShop, slotIndex } from './Shop.js';
import { RARITIES, ITEMS, RARITY_KEYS } from '../inventory/FoodDatabase.js';
import { CURRENCY, CRYSTALS } from '../systems/ProgressionSystem.js';
import { SKINS } from '../creatures/Cosmetics.js';
import { thumbAttr } from '../ui/Thumbnailer.js';
import { esc } from '../ui/dom.js';
import { playKloOpening } from './KloOpening.js';

const priceHtml = (p) => (p.crystals ? `${CRYSTALS.icon} ${p.crystals}` : `${CURRENCY.icon} ${p.coins}`);

export class ShopUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'shop';
    this.cat = 'angebote';
    this.rarity = 'all';
  }

  owned(entry) {
    const s = this.game.save;
    if (entry.kind === 'item') return `Im Inventar: ${this.game.inventory.count(entry.ref)}/${ITEMS[entry.ref].stack}`;
    if (entry.kind === 'skin') return s.cosmetics.skins.includes(entry.ref) ? 'Besitzt du' : '';
    if (entry.kind === 'accessory') return s.cosmetics.accessories.includes(entry.ref) ? 'Besitzt du' : '';
    if (entry.kind === 'booster') return s.boosters[entry.ref] ? `Aktiv: ${s.boosters[entry.ref]} Runden` : '';
    if (entry.kind === 'creature') return `Besitzt du: ${s.creatures.filter((c) => c.speciesId === entry.ref).length}`;
    return '';
  }

  visual(entry) {
    if (entry.thumb) return `<img class="thumb" data-thumb="${thumbAttr(entry.thumb)}">`;
    if (entry.kind === 'skin') return `<span class="swatch ${SKINS[entry.ref].anim === 'rainbow' ? 'rainbow' : ''}" style="background:${entry.color}"></span>`;
    return `<span class="ico">${entry.icon}</span>`;
  }

  card(entry, { offer = null, price = entry.price } = {}) {
    const save = this.game.save;
    const block = buyBlocker(save, entry, price, offer);
    const soldOut = offer && boughtCount(save, offer.id) >= offer.stock;
    const rar = RARITIES[entry.rarity];
    const attr = offer ? `data-offer="${offer.id}"` : `data-key="${entry.key}"`;
    return `<div class="shop-card ${soldOut ? 'soldout' : ''}" style="--rar:${rar.color}">
      ${offer ? `<div class="ribbon">-${offer.discount}%</div>` : ''}
      ${soldOut ? '<div class="soldout-stamp">AUSVERKAUFT</div>' : ''}
      <div class="shop-vis">${this.visual(entry)}</div>
      <div class="shop-info"><b>${esc(entry.name)}</b><small style="color:${rar.color}">${rar.name}</small>
        <p>${esc(entry.desc || '')}</p><small class="muted">${esc(this.owned(entry))}${offer ? ` · Vorrat ${Math.max(0, offer.stock - boughtCount(save, offer.id))}/${offer.stock}` : ''}</small></div>
      <div class="shop-buy">${offer ? `<s>${priceHtml(entry.price)}</s>` : ''}<button class="btn ${block ? '' : 'go'}" data-act="buy" ${attr} ${block ? `disabled title="${esc(block)}"` : ''}>${priceHtml(price)}</button>${block && !soldOut ? `<small class="err">${esc(block)}</small>` : ''}</div>
    </div>`;
  }

  renderOffers() {
    const save = this.game.save;
    const o = currentOffers();
    const left = Math.max(0, o.slotEnds - Date.now());
    const hh = Math.floor(left / 3600000);
    const mm = Math.floor((left % 3600000) / 60000);
    const free = freeRewardReady(save);
    return `
      <div class="free-reward ${free ? 'ready' : ''}">
        <span class="ico">🎁</span><div><b>Tägliche Gratis-Belohnung</b><br><small>${free ? 'Bereit zum Abholen!' : 'Heute schon abgeholt. Morgen gibt es neue.'}</small></div>
        <button class="btn ${free ? 'go' : ''}" data-act="free" ${free ? '' : 'disabled'}>Abholen</button>
      </div>
      <h3>⚡ Sonderangebote <small class="muted">wechseln in ${hh} h ${mm} min</small></h3>
      <div class="shop-list">${o.special.map((x) => this.card(x.entry, { offer: x, price: x.price })).join('')}</div>
      <h3>📅 Tagesangebote</h3>
      <div class="shop-list">${o.daily.map((x) => this.card(x.entry, { offer: x, price: x.price })).join('')}</div>
      <h3>🗓️ Wochenangebote</h3>
      <div class="shop-list">${o.weekly.map((x) => this.card(x.entry, { offer: x, price: x.price })).join('')}</div>`;
  }

  renderCategory() {
    const all = CATALOG.filter((e) => e.cat === this.cat && (this.rarity === 'all' || e.rarity === this.rarity));
    const now = Date.now();
    const avail = all.filter((e) => inAssortment(e, now));
    const missing = all.length - avail.length;
    avail.sort((x, y) => RARITIES[x.rarity].order - RARITIES[y.rarity].order || x.name.localeCompare(y.name, 'de'));
    return `<div class="shop-list">${avail.map((e) => this.card(e)).join('') || '<p class="muted">Hier gibt es gerade nichts.</p>'}</div>
      ${missing ? `<p class="small muted">${missing} seltenere Artikel sind heute nicht im Sortiment. Morgen wechselt die Auswahl.</p>` : ''}`;
  }

  renderSell() {
    const rows = this.game.inventory.list({ sort: 'value' }).filter((r) => r.item.sellable);
    return `<p class="small muted">Verkaufe überzählige Gegenstände für Kackcoins.</p>
      <div class="sell-list">${rows.map(({ item, count }) => `<div class="sell-row" style="--rar:${RARITIES[item.rarity].color}">
        <span class="ico">${item.icon}</span><span><b>${esc(item.name)}</b><br><small>${count}× · ${CURRENCY.icon} ${sellPrice(item.id)} pro Stück</small></span>
        <button class="btn small" data-act="sell" data-id="${item.id}" data-n="1">1×</button>
        <button class="btn small" data-act="sell" data-id="${item.id}" data-n="${count}" ${count > 1 ? '' : 'disabled'}>Alle (${CURRENCY.icon} ${sellPrice(item.id) * count})</button></div>`).join('') || '<p class="muted">Nichts zu verkaufen.</p>'}</div>`;
  }

  render(root) {
    const save = this.game.save;
    pruneShop(save);
    const body = this.cat === 'angebote' ? this.renderOffers() : this.cat === 'verkaufen' ? this.renderSell() : this.renderCategory();
    root.innerHTML = `
      <div class="area-head shop"><h2>🛒 KACKROYALE MARKET</h2><p>${CURRENCY.icon} <b>${save.currency}</b> ${CURRENCY.name} · ${CRYSTALS.icon} <b>${save.crystals}</b> ${CRYSTALS.name}</p></div>
      <div class="shop-cats">${SHOP_CATEGORIES.map(([id, label, icon]) => `<button class="chip ${this.cat === id ? 'on' : ''}" data-cat="${id}">${icon} ${label}</button>`).join('')}</div>
      ${!['angebote', 'verkaufen'].includes(this.cat) ? `<select data-f="rarity" class="small-select"><option value="all">Alle Seltenheiten</option>${RARITY_KEYS.map((k) => `<option value="${k}" ${this.rarity === k ? 'selected' : ''}>${RARITIES[k].name}</option>`).join('')}</select>` : ''}
      ${body}`;
    root.onchange = (e) => {
      if (e.target.dataset.f === 'rarity') { this.rarity = e.target.value; this.lui.refresh(); }
    };
    root.onclick = (e) => this.onClick(e);
    this.slot = slotIndex();
  }

  onClick(e) {
    const save = this.game.save;
    const ui = this.lui.ui;
    const cat = e.target.closest('[data-cat]');
    if (cat) { this.cat = cat.dataset.cat; this.game.audio.play('click'); this.lui.side.scrollTop = 0; this.lui.refresh(); return; }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'free') {
      const r = claimFreeReward(save);
      if (!r.ok) { this.game.audio.play('deny'); ui.toast(esc(r.reason)); return; }
      this.game.audio.play('buy');
      ui.toast(`🎁 Gratis: ${CURRENCY.icon} ${r.coins} ${Object.entries(r.items).map(([id, n]) => `· ${n}× ${ITEMS[id].icon}`).join(' ')}${r.crystals ? ` · ${CRYSTALS.icon} ${r.crystals}` : ''}`, 'good');
      this.game.persist();
      this.lui.refresh();
      return;
    }
    if (act === 'sell') {
      const r = sell(save, b.dataset.id, Number(b.dataset.n));
      if (!r.ok) { this.game.audio.play('deny'); ui.toast(esc(r.reason)); return; }
      this.game.audio.play('coin');
      this.game.persist();
      this.lui.refresh();
      return;
    }
    if (act === 'buy') {
      const target = b.dataset.offer ? { offerId: b.dataset.offer } : { key: b.dataset.key };
      const card = b.closest('.shop-card');
      const name = card?.querySelector('.shop-info b')?.textContent || 'Artikel';
      ui.modal(`<h3>Kauf bestätigen</h3><p><b>${esc(name)}</b> für <b>${b.innerHTML}</b> kaufen?</p>
        <p class="small muted">Du hast ${CURRENCY.icon} ${save.currency} und ${CRYSTALS.icon} ${save.crystals}.</p>
        <div class="row end"><button class="btn" data-m="no">Abbrechen</button><button class="btn go" data-m="yes">Kaufen</button></div>`, (a) => {
        if (a !== 'yes') return false;
        const r = buy(save, target);
        if (!r.ok) { this.game.audio.play('deny'); ui.toast(esc(r.reason)); return false; }
        if (r.ref === 'gluecks_klo') playKloOpening(ui, this.game.audio, r.items);
        else {
          this.game.audio.play(r.rare ? 'rareBuy' : 'buy');
          ui.toast(`🛒 Gekauft: <b>${esc(r.text)}</b>`, 'good');
        }
        if (!this.game.activeCreature() && save.activeCreature != null) this.game.lobby.setActiveCreature(this.game.activeCreature());
        this.game.lobby.setActiveCreature(this.game.activeCreature());
        this.game.persist();
        this.lui.refresh();
        return false;
      });
    }
  }
}
