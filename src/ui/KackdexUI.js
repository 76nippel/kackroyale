// Panel: the Kackdex — every species, silhouettes for undiscovered ones — and the place where the player
// picks the arena creature. It works on the real save.creatures: the pick is save.activeCreature,
// which Game.startArena hands to Arena/Player (model, stats, mutations, skins, specials).
import { SPECIES_LIST, getSpecies, dexNumber, evolvesFrom } from '../creatures/CreatureDatabase.js';
import { isDiscovered, dexProgress } from '../creatures/Kackdex.js';
import { RARITIES, ELEMENTS, ITEMS } from '../inventory/FoodDatabase.js';
import { MUTATIONS, COMBOS } from '../creatures/MutationSystem.js';
import { SPECIALS } from '../game/CombatSystem.js';
import { RECIPES, getTier } from '../fusion/FusionDatabase.js';
import { thumbAttr, creatureThumb } from './Thumbnailer.js';
import { esc, statBar } from './dom.js';
import { computeStats, displayName, MAX_LEVEL } from '../creatures/Creature.js';
import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';
import { specialKeysFor } from '../game/Player.js';

// "Divine" is not a rarity of its own: the mythical final forms (stage 4) count as divine.
export const isDivine = (sp) => sp.rarity === 'mythical' && sp.stage >= 4 && !sp.secret;
const RARITY_FILTERS = [['all', 'Alle'], ...Object.entries(RARITIES).map(([k, r]) => [k, r.name]), ['divine', 'Divine'], ['secret', 'Secret']];
const SORTS = [['dex', 'Nr.'], ['level', 'Level'], ['atk', 'Angriff']];

// filtering and sorting of species for the grid (pure, tested)
export function dexList(species, save, f) {
  const owned = (id) => save.creatures.filter((c) => c.speciesId === id);
  const best = (id, key) => Math.max(-1, ...owned(id).map((c) => (key === 'level' ? c.level : computeStats(c).atk)));
  const q = (f.search || '').trim().toLowerCase();
  const list = species.filter((sp) => {
    const found = isDiscovered(save, sp.id);
    if (f.rarity === 'divine' ? !isDivine(sp) : f.rarity === 'secret' ? !sp.secret : f.rarity && f.rarity !== 'all' && sp.rarity !== f.rarity) return false;
    if (f.element && sp.element !== f.element) return false;
    if (f.mutation && !owned(sp.id).some((c) => c.mutations.includes(f.mutation))) return false;
    if (q) {
      if (!found) return false;
      const names = [sp.name, ...owned(sp.id).map((c) => displayName(c))].join(' ').toLowerCase();
      if (!names.includes(q)) return false;
    }
    return true;
  });
  if (f.sort === 'level' || f.sort === 'atk') {
    const val = (sp) => best(sp.id, f.sort) * 1000 + (f.sort === 'atk' && isDiscovered(save, sp.id) ? sp.base.atk : 0);
    return list.map((sp) => [sp, val(sp)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  return list;
}

export class KackdexUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.selected = null;
    this.selUid = null;
    this.filter = { rarity: 'all', element: '', mutation: '', sort: 'dex', search: '' };
    this.modelKey = '';
  }

  // camera looks at the lab pedestal while a creature is shown in 3D
  get preset() { return this.shownCreature() ? 'dex' : 'collection'; }

  onOpen() {
    this.modelKey = '';
    const save = this.game.save;
    if (!this.selected) {
      const act = this.game.activeCreature();
      if (act) { this.selected = act.speciesId; this.selUid = act.uid; }
    }
    if (this.shownCreature()) this.game.lobby.setPreset('dex');
  }

  ownedOf(spId) {
    const save = this.game.save;
    return save.creatures.filter((c) => c.speciesId === spId).sort((a, b) => (b.uid === save.activeCreature) - (a.uid === save.activeCreature) || b.level - a.level);
  }

  shownCreature() {
    if (!this.selected) return null;
    const own = this.ownedOf(this.selected);
    return own.find((c) => c.uid === this.selUid) || own[0] || null;
  }

  // big animated model on the lab pedestal
  show3d(c) {
    const lobby = this.game.lobby;
    const key = c ? `${c.uid}:${c.speciesId}:${c.level}:${c.skin}:${c.accessory}:${c.mutations.join()}` : '';
    if (key === this.modelKey) return;
    this.modelKey = key;
    lobby.setPreview(null);
    lobby.setLabCreature(c);
    lobby.setPreset(c ? 'dex' : 'collection');
  }

  creatureDetail(c) {
    const save = this.game.save;
    const sp = getSpecies(c.speciesId);
    const rar = RARITIES[sp.rarity];
    const st = computeStats(c);
    const active = c.uid === save.activeCreature;
    const own = this.ownedOf(sp.id);
    const specials = specialKeysFor(c).map((k) => SPECIALS[k]?.name).filter(Boolean);
    return `
      <div class="detail arena-pick ${active ? 'is-active' : ''}" style="--rar:${rar.color}">
        ${active ? '<div class="active-badge">★ AKTIVE ARENA-KREATUR</div>' : ''}
        <div class="detail-head"><img class="thumb big" data-thumb="${creatureThumb(c)}"><div><b>${esc(displayName(c))}</b> <small>${dexNumber(sp.id)}${displayName(c) !== sp.name ? ` · ${esc(sp.name)}` : ''}</small><br>
          <span class="tag" style="background:${rar.color}">${rar.name}</span> <span class="tag" style="background:${ELEMENTS[sp.element].color}">${ELEMENTS[sp.element].name}</span> <span class="tag">Lv ${c.level}${c.level >= MAX_LEVEL ? ' MAX' : ''}</span> <span class="tag">Evolutionsstufe ${sp.stage}</span>${isDivine(sp) ? ' <span class="tag divine">Divine</span>' : ''}${sp.secret ? ' <span class="tag mut">Secret</span>' : ''}${c.fusionTier ? ` <span class="tag" style="background:${getTier(c.fusionTier).color}">⚛ ${getTier(c.fusionTier).name}</span>` : ''}</div></div>
        ${statBar('LP', st.hp, 600, '#e84a4a')}${statBar('ANG', st.atk, 110, '#ff9a2a')}${statBar('TEMPO', st.spd, 13, '#4ac8ff')}
        <div class="small">LP ${Math.round(st.hp)} · Angriff ${Math.round(st.atk)} · Tempo ${st.spd.toFixed(1)} · Größe ${st.size.toFixed(2)}</div>
        <div class="small">Mutationen: ${c.mutations.length ? c.mutations.map((m) => `<span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}</span>`).join(' ') : '<span class="muted">keine</span>'}</div>
        <div class="small">Spezialfähigkeiten im Kampf: <b>${specials.map(esc).join(' + ')}</b> · Fähigkeiten: ${sp.abilities.map(esc).join(' · ')}</div>
        <div class="small">Skin: ${c.skin && SKINS[c.skin] ? esc(SKINS[c.skin].name) : 'Standard'} · Accessoire: ${c.accessory && ACCESSORIES[c.accessory] ? `${ACCESSORIES[c.accessory].icon} ${esc(ACCESSORIES[c.accessory].name)}` : 'keins'} · ${c.kills} Kills</div>
        ${own.length > 1 ? `<div class="small">Deine ${esc(sp.name)} (${own.length}):</div><div class="own-pick">${own.map((o) => `<button class="btn small ${o.uid === c.uid ? 'on' : ''} ${o.uid === save.activeCreature ? 'gold' : ''}" data-own="${o.uid}">${o.uid === save.activeCreature ? '★ ' : ''}${esc(displayName(o))} · Lv ${o.level}</button>`).join('')}</div>` : ''}
        <div class="row">
          ${active ? '<span class="tag active big">✔ AKTIVE ARENA-KREATUR</span>' : `<button class="btn go" data-pick="${c.uid}">ALS ARENA-KREATUR AUSWÄHLEN</button>`}
          <button class="btn" data-fight="${c.uid}">⚔ In die Arena</button>
        </div>
      </div>`;
  }

  grid() {
    const save = this.game.save;
    const act = this.game.activeCreature();
    const list = dexList(SPECIES_LIST, save, this.filter);
    if (!list.length) return '<p class="muted small">Keine Kreatur passt zu diesem Filter.</p>';
    return list.map((sp) => {
      const found = isDiscovered(save, sp.id);
      const own = found ? this.ownedOf(sp.id) : [];
      const isAct = act?.speciesId === sp.id;
      return `<button class="dex-entry ${found ? '' : 'unknown'} ${own.length ? 'owned' : ''} ${isAct ? 'active' : ''} ${sp.id === this.selected ? 'sel' : ''}" data-sp="${sp.id}" style="--rar:${found ? RARITIES[sp.rarity].color : '#333'}">
        ${isAct ? '<i class="act-star" title="Aktive Arena-Kreatur">★</i>' : ''}
        <img class="thumb" data-thumb="${isAct ? creatureThumb(act) : thumbAttr(sp.id, [], !found)}" alt=""><small>${dexNumber(sp.id)}${own.length ? ` · Lv ${own[0].level}` : ''}</small><span>${found ? esc(sp.name) : '???'}</span>${own.length > 1 ? `<em>×${own.length}</em>` : ''}</button>`;
    }).join('');
  }

  filters() {
    const f = this.filter;
    const opt = (v, label, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;
    return `<div class="dex-filters">
      <div class="chips">${RARITY_FILTERS.map(([k, n]) => `<button class="chip ${f.rarity === k ? 'on' : ''}" data-rar="${k}" style="--rar:${RARITIES[k]?.color || (k === 'divine' ? '#fff3a0' : k === 'secret' ? '#ff3a5a' : '#c8a050')}"${k === 'divine' ? ' title="Mythische Endstufen (Evolutionsstufe 4)"' : ''}>${n}</button>`).join('')}</div>
      <div class="row">
        <input type="search" class="mini" data-f="search" placeholder="🔍 Name suchen…" value="${esc(f.search)}">
        <select class="mini" data-f="element">${opt('', 'Alle Elemente', f.element)}${Object.entries(ELEMENTS).map(([k, e]) => opt(k, `${e.icon} ${e.name}`, f.element)).join('')}</select>
        <select class="mini" data-f="mutation">${opt('', 'Alle Mutationen', f.mutation)}${Object.entries(MUTATIONS).map(([k, m]) => opt(k, m.name, f.mutation)).join('')}</select>
        <select class="mini" data-f="sort">${SORTS.map(([k, n]) => opt(k, `Sortieren: ${n}`, f.sort)).join('')}</select>
      </div></div>`;
  }

  render(root) {
    const save = this.game.save;
    const p = dexProgress(save);
    const sel = this.selected ? getSpecies(this.selected) : null;
    const shown = this.shownCreature();
    const act = this.game.activeCreature();
    this.show3d(shown);
    root.innerHTML = `
      <h2>Kackdex</h2>
      <div class="progress"><div class="sbar big"><i style="width:${p.percent}%"></i></div><b>${p.found} / ${p.total} · ${p.percent}%</b></div>
      <div class="small">Mutationen entdeckt: ${save.kackdex.mutationsSeen.length} / ${Object.keys(MUTATIONS).length} · Arena-Kreatur: ${act ? `<b class="gold-text">★ ${esc(displayName(act))}</b> (Lv ${act.level})` : '<span class="muted">keine</span>'}</div>
      ${this.fusionRegister()}
      ${shown ? this.creatureDetail(shown) : sel ? this.detail(sel) + (isDiscovered(save, sel.id) ? '<p class="small muted">Du besitzt keine Kackwurst dieser Art. Produziere, entwickle oder fusioniere eine, um sie in der Arena zu spielen.</p>' : '') : '<p class="muted small">Wähle eine Kackwurst, um sie anzusehen und als Arena-Kreatur festzulegen.</p>'}
      ${this.filters()}
      <div class="dex">${this.grid()}</div>`;
    root.oninput = (e) => {
      if (e.target.dataset.f !== 'search') return;
      this.filter.search = e.target.value;
      root.querySelector('.dex').innerHTML = this.grid();
      this.lui.ui.thumbs.fill(root);
    };
    root.onchange = (e) => {
      const k = e.target.dataset.f;
      if (!k || k === 'search') return;
      this.filter[k] = e.target.value;
      this.lui.refresh();
    };
    root.onclick = (e) => {
      const t = e.target;
      const rar = t.closest('[data-rar]');
      if (rar) { this.filter.rarity = rar.dataset.rar; this.game.audio.play('click'); this.lui.refresh(); return; }
      const own = t.closest('[data-own]');
      if (own) { this.selUid = Number(own.dataset.own); this.game.audio.play('click'); this.lui.refresh(); return; }
      const pick = t.closest('[data-pick]');
      if (pick) { this.choose(Number(pick.dataset.pick)); return; }
      const fight = t.closest('[data-fight]');
      if (fight) {
        this.choose(Number(fight.dataset.fight), true);
        this.lui.pickArena(save.activeCreature);
        return;
      }
      const b = t.closest('[data-sp]');
      if (!b) return;
      this.selected = b.dataset.sp;
      const mine = this.ownedOf(this.selected);
      this.selUid = mine[0]?.uid ?? null;
      this.game.audio.play(mine.length ? 'click' : 'deny');
      this.lui.refresh();
      root.scrollTop = 0; // the detail sits above the grid
      root.parentElement?.scrollTo?.(0, 0);
    };
  }

  detail(sp) {
    const save = this.game.save;
    const found = isDiscovered(save, sp.id);
    if (!found) {
      const from = evolvesFrom(sp.id).filter((id) => isDiscovered(save, id)).map((id) => getSpecies(id).name);
      const combo = COMBOS.find((c) => c.species === sp.id);
      const recipe = RECIPES.find((r) => r.result === sp.id);
      return `<div class="detail"><div class="detail-head"><img class="thumb" data-thumb="${thumbAttr(sp.id, [], true)}"><div><b>${dexNumber(sp.id)} ???</b><br><small>Noch nicht entdeckt</small></div></div>
        <p class="muted">Hinweis: ${from.length ? `Entwickelt sich aus ${esc(from.join(' / '))}.` : recipe ? 'Entsteht durch ein geheimes Fusionsrezept im Fusionslabor.' : sp.secret ? 'GEHEIME KREATUR – nur durch seltene Fusionen erreichbar.' : sp.dual ? 'Spezialform aus zwei Mutationen – Fusion oder Mutationslabor.' : combo ? 'Entsteht durch eine geheime Mutationskombination.' : sp.stage === 1 ? `Wird aus ${ELEMENTS[sp.element].name}-lastigem Essen produziert.` : 'Eine Weiterentwicklung einer anderen Art.'}</p></div>`;
    }
    const entry = save.kackdex.discovered[sp.id];
    const rar = RARITIES[sp.rarity];
    const evo = sp.evolutions.map((ev) => {
      const t = getSpecies(ev.to);
      const items = Object.entries(ev.items).map(([id, n]) => `${n}× ${ITEMS[id].icon}`).join(' ');
      return `<li>${isDiscovered(save, t.id) ? esc(t.name) : '???'} – Lv ${ev.level} ${items}${ev.mutation ? ` · Mutation ${MUTATIONS[ev.mutation].name}` : ''}${ev.fed ? ` · ${ev.fed.count}× ${ELEMENTS[ev.fed.el].name}-Nahrung` : ''}</li>`;
    }).join('');
    const combo = COMBOS.find((c) => c.species === sp.id);
    return `
      <div class="detail" style="--rar:${rar.color}">
        <div class="detail-head"><img class="thumb big" data-thumb="${thumbAttr(sp.id)}"><div><b>${dexNumber(sp.id)} ${esc(sp.name)}</b><br>
          <span class="tag" style="background:${rar.color}">${rar.name}</span> <span class="tag" style="background:${ELEMENTS[sp.element].color}">${ELEMENTS[sp.element].name}</span> <span class="tag">Evolutionsstufe ${sp.stage}</span>${sp.special ? ' <span class="tag mut">Spezialform</span>' : ''}</div></div>
        <p>${esc(sp.description)}</p>
        ${statBar('LP', sp.base.hp, 600, '#e84a4a')}${statBar('ANG', sp.base.atk, 110, '#ff9a2a')}${statBar('TEMPO', sp.base.spd, 13, '#4ac8ff')}
        <div class="small">Fähigkeiten: ${sp.abilities.map(esc).join(' · ')} · Spezial: ${[sp.specialKey, ...(sp.dual || [])].filter(Boolean).map((k) => SPECIALS[k]?.name).filter(Boolean).join(' + ') || SPECIALS[sp.element]?.name || '–'}</div>
        ${sp.secret ? '<div class="small new">Geheime Kreatur</div>' : ''}
        <div class="small">Gesehen: ${entry.count}× · Bestes Level: ${entry.bestLevel}</div>
        ${combo ? `<div class="small">Kombination: ${MUTATIONS[combo.a].name} + ${MUTATIONS[combo.b].name}</div>` : ''}
        ${evo ? `<div class="small">Evolutionen:<ul>${evo}</ul></div>` : '<div class="small muted">Endstufe.</div>'}
        <div class="small">Mögliche Mutationen: ${Object.values(MUTATIONS).map((m) => `<span style="color:${m.color}">${m.name}</span>`).join(' · ')}</div>
      </div>`;
  }

  fusionRegister() {
    const h = this.game.save.fusion.history;
    if (!h.length) return '';
    return `<details class="fusion-reg"><summary>⚛ Fusionsregister (${h.length})</summary><table class="cmp">${h.slice().reverse().slice(0, 30).map((f) => `<tr><td><b style="color:${getTier(f.tier).color}">${esc(f.name)}</b></td><td>${esc(getSpecies(f.speciesId)?.name || f.speciesId)}</td><td>Lv ${f.level}</td><td><small>${new Date(f.date).toLocaleDateString('de-DE')}</small></td></tr>`).join('')}</table></details>`;
  }

  // the one place the arena creature is set from the Kackdex: persisted right away
  choose(uid, quiet = false) {
    const save = this.game.save;
    const c = save.creatures.find((x) => x.uid === uid);
    if (!c) return;
    const changed = save.activeCreature !== uid;
    save.activeCreature = uid;
    this.selUid = uid;
    this.game.lobby.setActiveCreature(c);
    this.game.persist(true);
    if (changed) {
      this.game.audio.play('levelup');
      if (!quiet) this.lui.ui.toast(`<b>${esc(displayName(c))}</b> ist jetzt deine Arena-Kreatur!`);
    }
    this.lui.refresh();
  }
}
