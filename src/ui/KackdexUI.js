// Panel: the Kackdex — every species, silhouettes for undiscovered ones.
import { SPECIES_LIST, getSpecies, dexNumber, evolvesFrom } from '../creatures/CreatureDatabase.js';
import { isDiscovered, dexProgress } from '../creatures/Kackdex.js';
import { RARITIES, ELEMENTS, ITEMS } from '../inventory/FoodDatabase.js';
import { MUTATIONS, COMBOS } from '../creatures/MutationSystem.js';
import { SPECIALS } from '../game/CombatSystem.js';
import { RECIPES, getTier } from '../fusion/FusionDatabase.js';
import { thumbAttr } from './Thumbnailer.js';
import { esc, statBar } from './dom.js';

export class KackdexUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'collection';
    this.selected = null;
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

  render(root) {
    const save = this.game.save;
    const p = dexProgress(save);
    const sel = this.selected ? getSpecies(this.selected) : null;
    root.innerHTML = `
      <h2>Kackdex</h2>
      <div class="progress"><div class="sbar big"><i style="width:${p.percent}%"></i></div><b>${p.found} / ${p.total} · ${p.percent}%</b></div>
      <div class="small">Mutationen entdeckt: ${save.kackdex.mutationsSeen.length} / ${Object.keys(MUTATIONS).length}</div>
      ${this.fusionRegister()}
      ${sel ? this.detail(sel) : '<p class="muted small">Wähle einen Eintrag.</p>'}
      <div class="dex">${SPECIES_LIST.map((sp) => {
        const found = isDiscovered(save, sp.id);
        return `<button class="dex-entry ${found ? '' : 'unknown'} ${sp.id === this.selected ? 'sel' : ''}" data-sp="${sp.id}" style="--rar:${found ? RARITIES[sp.rarity].color : '#333'}">
          <img class="thumb" data-thumb="${thumbAttr(sp.id, [], !found)}" alt=""><small>${dexNumber(sp.id)}</small><span>${found ? esc(sp.name) : '???'}</span></button>`;
      }).join('')}</div>`;
    root.onclick = (e) => {
      const b = e.target.closest('[data-sp]');
      if (!b) return;
      this.selected = b.dataset.sp;
      this.game.audio.play('click');
      this.lui.refresh();
    };
  }
}
