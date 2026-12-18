// Panel: the evolution lab — evolve, feed, mutate and compare creatures.
import { getSpecies, rarityTier, RARITY_TIERS } from '../creatures/CreatureDatabase.js';
import { computeStats, displayName, xpForLevel, TRAITS } from '../creatures/Creature.js';
import { getEvolutionOptions, evolve, feedCreature, applyMutagen, removeMutation} from '../creatures/EvolutionSystem.js';
import { MUTATIONS, COMBOS, MAX_MUTATIONS } from '../creatures/MutationSystem.js';
import { isDiscovered } from '../creatures/Kackdex.js';
import { RARITIES, ELEMENTS } from '../inventory/FoodDatabase.js';
import { thumbAttr, creatureThumb } from './Thumbnailer.js';
import { esc, diff } from './dom.js';

const SUBTABS = [['evolution', 'Evolution'], ['futter', 'Füttern'], ['mutation', 'Mutation'], ['vergleich', 'Vergleich']];
const UNMUTATE_COST = 20;

export class EvolutionUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'lab';
    this.sub = 'evolution';
    this.partnerUid = null;
    this.previewTo = null;
    this.modelKey = '';
  }

  onOpen() { this.modelKey = ''; this.previewKey = ''; }

  statsTable(a, b, labelA, labelB) {
    const rows = [['LP', 'hp'], ['Angriff', 'atk'], ['Tempo', 'spd'], ['Größe', 'size']];
    return `<table class="cmp"><tr><th></th><th>${labelA}</th><th>${labelB}</th><th></th></tr>
      ${rows.map(([l, k]) => `<tr><td>${l}</td><td>${a[k]}</td><td>${b[k]}</td><td>${diff(a[k], b[k])}</td></tr>`).join('')}</table>`;
  }

  syncModels(c, previewSpecies, previewMuts) {
    const lobby = this.game.lobby;
    const key = `${c.uid}|${c.speciesId}|${c.mutations.join(',')}|${c.level}`;
    if (key !== this.modelKey || !lobby.labModel) {
      lobby.setLabCreature(c);
      this.modelKey = key;
    }
    const pk = `${previewSpecies}|${(previewMuts || []).join(',')}`;
    if (pk !== this.previewKey || (previewSpecies && !lobby.previewModel)) {
      lobby.setPreview(previewSpecies, previewMuts || []);
      this.previewKey = pk;
    }
  }

  render(root) {
    const save = this.game.save;
    if (!save.creatures.length) {
      this.game.lobby.setLabCreature(null);
      this.game.lobby.setPreview(null);
      this.modelKey = this.previewKey = '';
      root.innerHTML = '<h2>Evolutionslabor</h2><p class="muted">Noch keine Kreatur im Besitz. Produziere zuerst eine Kackwurst!</p>';
      return;
    }
    let c = save.creatures.find((x) => x.uid === this.lui.labUid);
    if (!c) { c = save.creatures.find((x) => x.uid === save.activeCreature) || save.creatures[0]; this.lui.labUid = c.uid; }
    const sp = getSpecies(c.speciesId);
    const options = getEvolutionOptions(c, save);
    if (this.previewTo && !options.some((o) => o.edge.to === this.previewTo)) this.previewTo = null;
    const others = save.creatures.filter((x) => x.uid !== c.uid);
    if (!others.some((x) => x.uid === this.partnerUid)) this.partnerUid = others[0]?.uid ?? null;
    const partner = others.find((x) => x.uid === this.partnerUid);

    // decide what the preview pedestal shows
    let pv = null;
    let pvMuts = c.mutations;
    let pvLabel = '';
    if (this.sub === 'vergleich' && partner) {
      pv = partner.speciesId;
      pvMuts = partner.mutations;
      pvLabel = `Vergleich: ${displayName(partner)}`;
    } else if (options.length) {
      const o = options.find((x) => x.edge.to === this.previewTo) || options.find((x) => x.ok) || options[0];
      pv = o.edge.to;
      pvLabel = `Mögliche Evolution: ${o.target.name}`;
    }
    this.syncModels(c, pv, pvMuts);

    root.innerHTML = `
      <h2>Evolutionslabor</h2>
      <label class="field"><span>Kreatur</span><select data-sel="creature">${save.creatures.map((x) => `<option value="${x.uid}" ${x.uid === c.uid ? 'selected' : ''}>${esc(displayName(x))} (Lv ${x.level}, ${esc(getSpecies(x.speciesId).name)})</option>`).join('')}</select></label>
      <div class="lab-head">
        <img class="thumb" data-thumb="${creatureThumb(c)}">
        <div><b>${esc(displayName(c))}</b> · ${esc(sp.name)} · Lv ${c.level} <small>(${c.xp}/${xpForLevel(c.level)} XP)</small><br>
        <span class="tag" style="background:${RARITY_TIERS[rarityTier(sp)].color}">${RARITY_TIERS[rarityTier(sp)].name}</span> <span class="tag" style="background:${ELEMENTS[sp.element].color}">${ELEMENTS[sp.element].name}</span>
        ${c.mutations.map((m) => `<span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}</span>`).join(' ')}
        <div class="small muted">Gefüttert: ${Object.entries(c.fed).map(([e, n]) => `${ELEMENTS[e]?.name || e} ${n}`).join(' · ') || 'nichts'}</div></div>
      </div>
      <div class="preview-label">${pv ? `Vorschau rechts: <b>${esc(pvLabel)}</b>` : 'Endstufe – keine weitere Evolution'}</div>
      <div class="subtabs">${SUBTABS.map(([id, l]) => `<button class="tab ${this.sub === id ? 'on' : ''}" data-sub="${id}">${l}</button>`).join('')}</div>
      <div class="subpanel">${this[`render_${this.sub}`](c, options, partner, others)}</div>`;

    root.onchange = (e) => {
      if (e.target.dataset.sel === 'creature') { this.lui.labUid = Number(e.target.value); this.previewTo = null; this.lui.refresh(); }
      if (e.target.dataset.sel === 'partner') { this.partnerUid = Number(e.target.value); this.lui.refresh(); }
    };
    root.onclick = (e) => this.onClick(e, c);
  }

  render_evolution(c, options) {
    if (!options.length) return '<p class="muted">Diese Kreatur hat ihre Endform erreicht. Mutationskombinationen können trotzdem neue Formen freischalten!</p>';
    return options.map((o) => {
      const known = isDiscovered(this.game.save, o.target.id);
      return `
      <div class="evo ${o.ok ? 'ok' : ''}" style="--rar:${RARITIES[o.target.rarity].color}">
        <div class="evo-head"><img class="thumb" data-thumb="${thumbAttr(o.target.id, c.mutations, false)}">
          <div><b>${esc(o.target.name)}</b> ${known ? '' : '<span class="new">NEU</span>'} ${o.edge.kind === 'special' ? '<span class="tag mut">Spezialform</span>' : ''}<br>
          <small>${RARITIES[o.target.rarity].name} · ${ELEMENTS[o.target.element].name} · Stufe ${o.target.stage}</small></div></div>
        <ul class="checks">${o.checks.map((ch) => `<li class="${ch.ok ? 'ok' : 'no'}">${ch.ok ? '✔' : '✘'} ${ch.icon || ''} ${esc(ch.label)} ${ch.have ? `<small>(${ch.have})</small>` : ''}</li>`).join('')}</ul>
        ${this.statsTable(o.statsBefore, o.statsAfter, 'Jetzt', 'Danach')}
        <div class="row"><button class="btn small" data-act="preview" data-to="${o.target.id}">👁 Vorschau</button>
        <button class="btn go" data-act="evolve" data-to="${o.target.id}" ${o.ok ? '' : 'disabled'}>✨ ENTWICKELN</button></div>
      </div>`;
    }).join('');
  }

  render_futter(c) {
    const foods = this.game.inventory.list({ category: 'food', sort: 'value' });
    return `<p class="small muted">Direkt gefüttertes Essen gibt XP, kleine Werteboni und zählt für Evolutionen („X× Element-Nahrung“).</p>
      <div class="grid">${foods.map(({ item, count }) => `
        <button class="item" data-act="feed" data-id="${item.id}" style="--rar:${RARITIES[item.rarity].color}" title="${esc(item.name)}: +${item.xp} XP">
          <span class="ico">${item.icon}</span><span class="cnt">${count}</span><small>+${item.xp} XP</small></button>`).join('') || '<p class="muted">Kein Essen vorhanden.</p>'}</div>`;
  }

  render_mutation(c) {
    const inv = this.game.inventory;
    const mutagens = inv.list({ category: 'mutagen' });
    const seen = this.game.save.kackdex.mutationsSeen;
    return `
      <div class="small">Mutationen (${c.mutations.length}/${MAX_MUTATIONS}):</div>
      ${c.mutations.map((m) => `<div class="mut-row"><span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}</span><small>${esc(MUTATIONS[m].effect)}</small><button class="btn small" data-act="unmutate" data-m="${m}">Entfernen (🪙 ${UNMUTATE_COST})</button></div>`).join('') || '<p class="muted small">Keine Mutationen.</p>'}
      <h3>Mutagene anwenden</h3>
      <div class="grid">${mutagens.map(({ item, count }) => `
        <button class="item" data-act="mutate" data-id="${item.id}" style="--rar:${MUTATIONS[item.grants].color}" title="${esc(MUTATIONS[item.grants].effect)}" ${c.mutations.includes(item.grants) || c.mutations.length >= MAX_MUTATIONS ? 'disabled' : ''}>
          <span class="ico">${item.icon}</span><span class="cnt">${count}</span><small>${MUTATIONS[item.grants].name}</small></button>`).join('') || '<p class="muted small">Keine Mutagene. Bosse und Geheimräume droppen welche!</p>'}</div>
      <h3>Bekannte Kombinationen</h3>
      <table class="cmp">${COMBOS.map((cb) => {
        const show = seen.includes(cb.a) && seen.includes(cb.b);
        const sp = getSpecies(cb.species);
        return `<tr><td>${show ? `${MUTATIONS[cb.a].name} + ${MUTATIONS[cb.b].name}` : '??? + ???'}</td><td>→</td><td>${isDiscovered(this.game.save, sp.id) ? esc(sp.name) : '???'}</td></tr>`;
      }).join('')}</table>`;
  }

  render_vergleich(c, options, partner, others) {
    if (!others.length) return '<p class="muted">Keine zweite Kreatur zum Vergleichen.</p>';
    return `
      <label class="field"><span>Vergleichen mit</span><select data-sel="partner">${others.map((x) => `<option value="${x.uid}" ${x.uid === partner.uid ? 'selected' : ''}>${esc(displayName(x))} (Lv ${x.level})</option>`).join('')}</select></label>
      ${this.statsTable(computeStats(c), computeStats(partner), esc(displayName(c)), esc(displayName(partner)))}
      <div class="row"><div class="half">${this.lui.ui.creatureCard(c)}</div><div class="half">${this.lui.ui.creatureCard(partner)}</div></div>`;
  }

  async onClick(e, c) {
    const save = this.game.save;
    const sub = e.target.closest('[data-sub]');
    if (sub) { this.sub = sub.dataset.sub; this.game.audio.play('click'); this.lui.refresh(); return; }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const ui = this.lui.ui;
    if (act === 'preview') {
      this.previewTo = b.dataset.to;
      this.game.audio.play('click');
      this.lui.refresh();
    } else if (act === 'evolve') {
      const from = c.speciesId;
      const res = evolve(c, save, b.dataset.to);
      if (!res.ok) { this.game.audio.play('deny'); ui.toast(esc(res.reason)); return; }
      this.game.persist();
      this.lui.el.classList.add('busy');
      this.previewKey = '';
      await this.game.lobby.playEvolution(c, from);
      this.lui.el.classList.remove('busy');
      this.modelKey = `${c.uid}|${c.speciesId}|${c.mutations.join(',')}|${c.level}`;
      ui.toast(`✨ ${esc(getSpecies(from).name)} hat sich zu <b>${esc(getSpecies(c.speciesId).name)}</b> entwickelt!${res.isNew ? ' <b>Neuer Kackdex-Eintrag!</b>' : ''}`, 'good');
      if (save.activeCreature === c.uid) this.game.lobby.setActiveCreature(c);
      this.game.persist();
      this.lui.refresh();
    } else if (act === 'feed') {
      const res = feedCreature(c, save, b.dataset.id);
      if (!res.ok) { this.game.audio.play('deny'); ui.toast(esc(res.reason)); return; }
      this.game.audio.play('chomp');
      this.game.lobby.labBurst(['#c8a050', '#8ac83a']);
      if (res.levelUps) { this.game.audio.play('levelup'); ui.toast(`⬆ ${esc(displayName(c))} ist jetzt Level ${c.level}!`, 'good'); }
      this.game.persist();
      this.lui.refresh();
    } else if (act === 'mutate') {
      const res = applyMutagen(c, save, b.dataset.id);
      if (!res.ok) { this.game.audio.play('deny'); ui.toast(esc(res.reason)); return; }
      this.game.audio.play('newMutation');
      this.game.lobby.labBurst([MUTATIONS[res.mutation].color, '#ffffff']);
      ui.toast(`🧪 Mutation <b>${MUTATIONS[res.mutation].name}</b> erfolgreich!`, 'good');
      if (res.combo) {
        ui.toast('⚠ Mutationskombination erkannt! Eine <b>Spezialform</b> ist im Evolutions-Tab verfügbar.', 'good');
        this.sub = 'evolution';
        this.previewTo = res.combo;
      }
      if (save.activeCreature === c.uid) this.game.lobby.setActiveCreature(c);
      this.game.persist();
      this.lui.refresh();
    } else if (act === 'unmutate') {
      if (save.currency < UNMUTATE_COST) { this.game.audio.play('deny'); ui.toast(`Benötigt ${UNMUTATE_COST} Kackcoins.`); return; }
      save.currency -= UNMUTATE_COST;
      removeMutation(c, b.dataset.m);
      this.game.audio.play('flush');
      if (save.activeCreature === c.uid) this.game.lobby.setActiveCreature(c);
      this.game.persist();
      this.lui.refresh();
    }
  }
}
