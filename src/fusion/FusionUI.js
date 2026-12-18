// Panel: FUSION LABOR — pick two creatures, boost the odds, see every possible outcome, fuse.
import { getSpecies, rarityTier } from '../creatures/CreatureDatabase.js';
import { valuableReason } from '../progression/TeamSystem.js';
import { computeStats, displayName, TRAITS } from '../creatures/Creature.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { isDiscovered } from '../creatures/Kackdex.js';
import { RARITIES, ELEMENTS, ITEMS } from '../inventory/FoodDatabase.js';
import { CURRENCY, CRYSTALS } from '../systems/ProgressionSystem.js';
import { planFusion, fuse } from './FusionSystem.js';
import { RECIPES, FUSION_RULES } from './FusionDatabase.js';
import { thumbAttr, creatureThumb } from '../ui/Thumbnailer.js';
import { esc, statBar } from '../ui/dom.js';

export class FusionUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'fusion';
    this.slotA = null;
    this.slotB = null;
    this.crystals = 0;
    this.catalysts = new Set();
    this.modelKey = '';
    this.justFused = false;
  }

  onOpen() {
    this.modelKey = '';
  }

  option(c, sel) {
    return `<option value="${c.uid}" ${c.uid === sel ? 'selected' : ''}>${esc(displayName(c))} · Lv ${c.level} · ${esc(getSpecies(c.speciesId).name)}</option>`;
  }

  slotCard(c, label) {
    if (!c) return `<div class="fslot empty"><b>${label}</b><span class="muted small">leer</span></div>`;
    const sp = getSpecies(c.speciesId);
    return `<div class="fslot" style="--rar:${RARITIES[sp.rarity].color}"><b>${label}</b><img class="thumb" data-thumb="${creatureThumb(c)}">
      <div><b>${esc(displayName(c))}</b><br><small>${esc(sp.name)} · Lv ${c.level} · ${ELEMENTS[sp.element].name}</small><br>
      ${c.mutations.map((m) => `<span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}</span>`).join(' ')}</div></div>`;
  }

  syncModels(a, b) {
    const lobby = this.game.lobby;
    const key = `${a?.uid}|${a?.speciesId}|${a?.skin}|${b?.uid}|${b?.speciesId}|${b?.skin}`;
    if (key === this.modelKey && (!a || lobby.labModel) && (!b || lobby.previewModel)) return;
    this.modelKey = key;
    if (a || b) lobby.clearFusionModel();
    lobby.setLabCreature(a || null);
    lobby.setPreviewCreature(b || null);
  }

  render(root) {
    const save = this.game.save;
    const list = save.creatures;
    if (!list.some((c) => c.uid === this.slotA)) this.slotA = null;
    if (!list.some((c) => c.uid === this.slotB) || this.slotB === this.slotA) this.slotB = null;
    if (!this.justFused) {
      if (this.slotA == null) this.slotA = list[0]?.uid ?? null;
      if (this.slotB == null) this.slotB = list.find((c) => c.uid !== this.slotA)?.uid ?? null;
    }
    const a = list.find((c) => c.uid === this.slotA) || null;
    const b = list.find((c) => c.uid === this.slotB) || null;
    this.syncModels(a, b);
    this.crystals = Math.min(this.crystals, save.crystals, FUSION_RULES.maxCrystals);
    for (const id of [...this.catalysts]) if (!this.game.inventory.has(id)) this.catalysts.delete(id);
    const plan = a && b ? planFusion(save, a.uid, b.uid, { crystals: this.crystals, catalysts: [...this.catalysts] }) : null;
    const fusionItems = this.game.inventory.list({ category: 'fusion' });

    root.innerHTML = `
      <div class="area-head fusion"><h2>⚛️ Fusionslabor</h2><p>Zwei Kackwürste rein, eine neue raus. Beide Eltern werden verbraucht.</p></div>
      ${list.length < 2 ? '<p class="muted">Du brauchst mindestens zwei Kreaturen. Produziere welche oder kaufe Kapseln im Shop!</p>' : ''}
      <div class="fslots">
        ${this.slotCard(a, 'Kreatur A')}
        <div class="fplus">+</div>
        ${this.slotCard(b, 'Kreatur B')}
      </div>
      <div class="row">
        <label class="field half"><span>Slot A</span><select data-sel="a"><option value="">–</option>${list.map((c) => this.option(c, this.slotA)).join('')}</select></label>
        <label class="field half"><span>Slot B</span><select data-sel="b"><option value="">–</option>${list.filter((c) => c.uid !== this.slotA).map((c) => this.option(c, this.slotB)).join('')}</select></label>
      </div>
      ${plan ? this.renderPlan(plan, fusionItems) : '<p class="muted small">Wähle zwei verschiedene Kreaturen.</p>'}
      ${this.renderRecipes()}
      ${this.renderHistory()}`;

    root.onchange = (e) => {
      const k = e.target.dataset.sel;
      if (k === 'a' || k === 'b') {
        const v = e.target.value === '' ? null : Number(e.target.value);
        if (k === 'a') this.slotA = v; else this.slotB = v;
        this.justFused = false;
        this.lui.refresh();
      }
      if (e.target.dataset.cat) {
        if (e.target.checked) this.catalysts.add(e.target.dataset.cat); else this.catalysts.delete(e.target.dataset.cat);
        this.lui.refresh();
      }
    };
    root.onclick = (e) => this.onClick(e, plan);
  }

  renderPlan(plan, fusionItems) {
    const save = this.game.save;
    const r = plan.recipe;
    const rows = plan.outcomes.map((o) => {
      const sp = o.speciesId ? getSpecies(o.speciesId) : null;
      const known = sp && isDiscovered(save, sp.id);
      const name = sp ? (known ? sp.name : '??? (neu!)') : '??? Geheime Kreatur';
      return `<tr class="${o.chance > 0 ? '' : 'dim'}"><td><span class="dot" style="background:${o.color}"></span>${esc(o.name)}</td>
        <td class="bar-cell"><div class="sbar"><i style="width:${o.chance}%;background:${o.color}"></i></div></td><td><b>${o.chance}%</b></td>
        <td>${sp ? `<img class="thumb tiny" data-thumb="${thumbAttr(sp.id, [], !known)}">` : '❓'} ${esc(name)} <small class="muted">${esc(o.how)}</small></td></tr>`;
    }).join('');
    const maxCr = Math.min(FUSION_RULES.maxCrystals, save.crystals);
    return `
      ${r ? `<div class="recipe-hit">📜 Rezept erkannt! Garantiertes Ergebnis: <b>${isDiscovered(save, r.result) ? esc(getSpecies(r.result).name) : '??? (geheim)'}</b></div>` : ''}
      <h3>Wahrscheinlichkeiten</h3>
      <table class="cmp chances">${rows}</table>
      ${plan.chances.breakdown.length ? `<div class="small muted">Bonus: ${plan.chances.breakdown.map(([l, v]) => `${esc(l)} +${v}%`).join(' · ')}</div>` : ''}
      <h3>Verstärken</h3>
      <div class="row boost">
        <span>${CRYSTALS.icon} Kristalle (+${FUSION_RULES.crystalBoost}% je Stück)</span>
        <button class="btn small" data-act="cr-" ${this.crystals <= 0 ? 'disabled' : ''}>−</button><b>${this.crystals}</b>
        <button class="btn small" data-act="cr+" ${this.crystals >= maxCr ? 'disabled' : ''}>+</button>
        <small class="muted">(${save.crystals} vorhanden)</small>
      </div>
      <div class="catalysts">${fusionItems.map(({ item, count }) => `<label class="check" title="${esc(item.usage)}"><input type="checkbox" data-cat="${item.id}" ${this.catalysts.has(item.id) ? 'checked' : ''}> ${item.icon} ${esc(item.name)} <small>(${count}) – ${esc(item.usage.replace('Fusionslabor: ', ''))}</small></label>`).join('') || '<p class="small muted">Keine Fusionsmaterialien. Fusionskerne, DNA-Proben und Kosmische Kristalle gibt es im Shop und in der Arena.</p>'}</div>
      <div class="fuse-cost">Kosten: <b>${CURRENCY.icon} ${plan.cost}</b>${plan.chances.crystals ? ` + <b>${CRYSTALS.icon} ${plan.chances.crystals}</b>` : ''}${plan.chances.catalysts.length ? ` + ${plan.chances.catalysts.map((id) => ITEMS[id].icon).join('')}` : ''}</div>
      ${plan.reason ? `<p class="err small">${esc(plan.reason)}</p>` : ''}
      <button class="btn big go wide" data-act="fuse" ${plan.ok && !this.game.lobby.busy ? '' : 'disabled'}>🧬 FUSION STARTEN</button>`;
  }

  renderRecipes() {
    const save = this.game.save;
    const name = (id) => (isDiscovered(save, id) ? esc(getSpecies(id).name) : '???');
    return `<details class="recipes"><summary>📜 Rezeptbuch (${RECIPES.filter((r) => isDiscovered(save, r.result)).length}/${RECIPES.length} entdeckt)</summary>
      <table class="cmp">${RECIPES.map((r) => `<tr><td>${name(r.a)}</td><td>+</td><td>${name(r.b)}</td><td>→</td><td><b>${name(r.result)}</b></td></tr>`).join('')}</table>
      <p class="small muted">Rezepte garantieren die Art. Die Fusionsstufe bestimmt trotzdem Werte, Level und Bonus-Mutationen.</p></details>`;
  }

  renderHistory() {
    const h = this.game.save.fusion.history.slice(-8).reverse();
    if (!h.length) return '';
    return `<details class="recipes"><summary>🧾 Fusionshistorie (${this.game.save.stats.fusions} Fusionen)</summary>
      ${h.map((x) => `<div class="hist"><b>${esc(x.name)}</b> <small>${esc(getSpecies(x.speciesId)?.name || '')} · ${esc(x.parents?.join(' + ') || '')}</small></div>`).join('')}</details>`;
  }

  async onClick(e, plan) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const save = this.game.save;
    this.game.audio.play('click');
    if (act === 'cr+') { this.crystals = Math.min(this.crystals + 1, save.crystals, FUSION_RULES.maxCrystals); this.lui.refresh(); return; }
    if (act === 'cr-') { this.crystals = Math.max(0, this.crystals - 1); this.lui.refresh(); return; }
    if (act !== 'fuse' || !plan?.ok) return;
    const text = `<b>${esc(displayName(plan.a))}</b> und <b>${esc(displayName(plan.b))}</b> werden verschmolzen und verschwinden. Kosten: ${CURRENCY.icon} ${plan.cost}${plan.chances.crystals ? ` + ${CRYSTALS.icon} ${plan.chances.crystals}` : ''}.`;
    const why = [plan.a, plan.b].map((c) => [c, valuableReason(save, c, rarityTier)]).filter(([, w]) => w);
    if (why.length) this.lui.ui.confirmTyped(`${text}<br><b class="bad">Wertvoll: ${why.map(([c, w]) => `${esc(displayName(c))} (${esc(w)})`).join(', ')}.</b>`, 'FUSION', 'FUSION STARTEN', () => this.start(plan));
    else this.lui.ui.confirm(text, 'FUSION STARTEN', () => this.start(plan));
  }

  async start(plan) {
    const save = this.game.save;
    const a = { ...plan.a };
    const b = { ...plan.b };
    const res = fuse(save, plan.a.uid, plan.b.uid, { crystals: this.crystals, catalysts: [...this.catalysts] });
    if (!res.ok) { this.game.audio.play('deny'); this.lui.ui.toast(esc(res.reason)); return; }
    // save first: the result must never get lost, even if the animation is interrupted
    this.game.persist(true);
    this.crystals = 0;
    this.catalysts.clear();
    this.slotA = this.slotB = null;
    this.justFused = true;
    this.lui.el.classList.add('busy');
    try {
      await this.game.lobby.playFusion(a, b, res.creature, res.tier);
    } finally {
      this.lui.el.classList.remove('busy');
    }
    this.modelKey = '';
    this.game.lobby.setActiveCreature(save.creatures.find((c) => c.uid === save.activeCreature) || null);
    this.lui.refresh();
    this.showResult(res);
    if (res.isNew) this.game.audio.play('discover');
    if (res.newMutation) setTimeout(() => this.game.audio.play('newMutation'), 600);
    this.game.persist();
  }

  showResult(res) {
    const c = res.creature;
    const sp = getSpecies(c.speciesId);
    const st = res.stats;
    const rar = RARITIES[res.resultRarity];
    const dup = res.duplicate;
    this.lui.ui.modal(`
      <div class="fusion-result" style="--rar:${rar.color};--tier:${res.tier.color}">
        <div class="tier-badge">${esc(res.tier.name)}</div>
        ${res.isNew ? '<div class="new">NEUE KREATUR ENTDECKT!</div>' : ''}
        <img class="thumb big" data-thumb="${creatureThumb(c)}">
        <h2>${esc(c.fusionName)}</h2>
        <div class="tags"><span class="tag" style="background:${rar.color}">${rar.name}</span><span class="tag">${esc(sp.name)}</span><span class="tag">Lv ${c.level}</span>${c.variant ? `<span class="tag mut">Variante ${c.variant}</span>` : ''}<span class="tag">${esc(res.how)}</span></div>
        ${statBar('LP', st.hp, 600, '#e84a4a')}${statBar('ANG', st.atk, 110, '#ff9a2a')}${statBar('TEMPO', st.spd, 13, '#4ac8ff')}
        <div class="tags">${c.mutations.map((m) => `<span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}${m === res.newMutation ? ' ★NEU' : ''}</span>`).join('')}${c.traits.map((t) => `<span class="tag trait">${esc(TRAITS[t]?.name || t)}</span>`).join('')}</div>
        ${dup ? `<div class="small">Doppelte Entdeckung: +${CURRENCY.icon} ${dup.coins} ${Object.entries(dup.items).map(([id, n]) => `· ${n}× ${ITEMS[id].icon}`).join(' ')}${c.variant ? ' · alternative Farbvariante!' : ''}</div>` : ''}
        <div class="small muted">Eltern: ${esc(c.parents.join(' + '))}</div>
      </div>
      <div class="row end"><button class="btn" data-m="rename">✎ Umbenennen</button><button class="btn go" data-m="ok">Super!</button></div>`, (act) => {
      if (act === 'rename') this.rename(c);
      return false;
    });
    this.lui.ui.thumbs.fill(this.lui.ui.modalEl);
  }

  rename(c) {
    this.lui.ui.modal(`<h3>Umbenennen</h3><input type="text" maxlength="24" class="wide" value="${esc(displayName(c))}" data-in><div class="row end"><button class="btn" data-m="cancel">Abbrechen</button><button class="btn go" data-m="ok">Speichern</button></div>`, (act, box) => {
      if (act === 'ok') {
        const v = box.querySelector('[data-in]').value.trim().slice(0, 24);
        c.nickname = v && v !== c.fusionName ? v : null;
        this.game.persist();
        this.lui.refresh();
      }
      return false;
    });
  }
}
