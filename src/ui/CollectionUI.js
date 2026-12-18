// Panel: owned creatures — choose active, rename, dress up, release, open in lab.
import { inTraining } from '../progression/TrainingSystem.js';
import { creatureStars, nextStar } from '../progression/MasterySystem.js';
import { getSpecies, rarityTier, TIER_KEYS } from '../creatures/CreatureDatabase.js';
import { valuableReason } from '../progression/TeamSystem.js';
import { creatureElements } from '../creatures/ElementSystem.js';
import { xpForLevel, displayName, MAX_LEVEL } from '../creatures/Creature.js';
import { RARITIES } from '../inventory/FoodDatabase.js';
import { SKINS, ACCESSORIES } from '../creatures/Cosmetics.js';
import { esc } from './dom.js';

export function releaseValue(c) {
  const sp = getSpecies(c.speciesId);
  return Math.round((8 + c.level * 3) * (1 + RARITIES[sp.rarity].order * 0.6) * sp.stage);
}

export class CollectionUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'collection';
    this.sort = 'level';
    this.search = '';
  }

  // sorted + searched creature list; the active creature always stays on top
  listed() {
    const save = this.game.save;
    const q = this.search.trim().toLowerCase();
    const name = (c) => displayName(c).toLowerCase();
    const tier = (c) => TIER_KEYS.indexOf(rarityTier(c.speciesId));
    const sorters = {
      level: (a, b) => b.level - a.level,
      rarity: (a, b) => tier(b) - tier(a) || b.level - a.level,
      element: (a, b) => creatureElements(a)[0].localeCompare(creatureElements(b)[0]) || b.level - a.level,
      type: (a, b) => getSpecies(a.speciesId).name.localeCompare(getSpecies(b.speciesId).name, 'de') || b.level - a.level,
      newest: (a, b) => b.born - a.born,
    };
    return save.creatures.filter((c) => !q || name(c).includes(q) || getSpecies(c.speciesId).name.toLowerCase().includes(q))
      .sort((a, b) => (b.uid === save.activeCreature) - (a.uid === save.activeCreature) || (sorters[this.sort] || sorters.level)(a, b));
  }

  cosmeticSelects(c) {
    const co = this.game.save.cosmetics;
    if (!co.skins.length && !co.accessories.length) return '';
    const opt = (id, name, cur) => `<option value="${id}" ${id === cur ? 'selected' : ''}>${esc(name)}</option>`;
    return `<select class="mini" data-cos="skin" data-uid="${c.uid}" title="Skin"><option value="">🎨 Standard</option>${co.skins.filter((k) => SKINS[k]).map((k) => opt(k, SKINS[k].name, c.skin)).join('')}</select>
      <select class="mini" data-cos="accessory" data-uid="${c.uid}" title="Accessoire"><option value="">👒 Keins</option>${co.accessories.filter((k) => ACCESSORIES[k]).map((k) => opt(k, `${ACCESSORIES[k].icon} ${ACCESSORIES[k].name}`, c.accessory)).join('')}</select>`;
  }

  render(root) {
    const save = this.game.save;
    const list = this.listed();
    root.innerHTML = `
      <h2>Kollektion <small>${save.creatures.length} Kackwürste</small></h2>
      ${save.creatures.length ? `<div class="filters"><input type="search" placeholder="Name oder Art suchen…" data-f="search" value="${esc(this.search)}">
        <select data-f="sort">${[['level', 'Level'], ['rarity', 'Seltenheit'], ['element', 'Element'], ['type', 'Art'], ['newest', 'Neueste']].map(([k, v]) => `<option value="${k}" ${this.sort === k ? 'selected' : ''}>Sortieren: ${v}</option>`).join('')}</select></div>` : ''}
      ${list.length ? '' : '<p class="muted">Noch leer. Füttere deinen Menschen und produziere deine erste Kackwurst!</p><button class="btn go" data-act="feedtab">Zum Füttern</button>'}
      ${list.map((c) => {
        const xpMax = xpForLevel(c.level);
        const active = c.uid === save.activeCreature;
        const extra = `
          <div class="xp"><div class="sbar"><i style="width:${c.level >= MAX_LEVEL ? 100 : (c.xp / xpMax) * 100}%;background:#c46bff"></i></div><small>${c.level >= MAX_LEVEL ? 'MAX' : `${c.xp}/${xpMax} XP`} · ${c.kills} Kills · Meisterschaft ${'⭐'.repeat(creatureStars(c)) || '–'}${nextStar(c) ? ` (nächster Stern bei ${nextStar(c)} Kills)` : ' (max)'}</small></div>
          <div class="row">
            ${active ? '<span class="tag active">AKTIV</span>' : `<button class="btn small" data-act="active" data-uid="${c.uid}">Aktiv setzen</button>`}
            <button class="btn small" data-act="arena" data-uid="${c.uid}">⚔ Arena</button>
            <button class="btn small" data-act="lab" data-uid="${c.uid}">🧪 Labor</button>
            <button class="btn small" data-act="rename" data-uid="${c.uid}">✎</button>
            ${this.cosmeticSelects(c)}
            <button class="btn small" data-act="lock" data-uid="${c.uid}" title="Gesperrte Kreaturen können nicht gespült oder fusioniert werden">${c.locked ? '🔒 Gesperrt' : '🔓 Sperren'}</button>
            ${inTraining(save, c.uid) ? '<span class="tag">🏋️ im Training</span>' : ''}
            <button class="btn small danger" data-act="release" data-uid="${c.uid}" title="Freilassen gegen Kackcoins" ${c.locked || inTraining(save, c.uid) ? 'disabled' : ''}>Spülen (🪙 ${releaseValue(c)})</button>
          </div>`;
        return this.lui.ui.creatureCard(c, extra);
      }).join('')}`;

    const search = root.querySelector('[data-f="search"]');
    search?.addEventListener('input', () => {
      this.search = search.value;
      const pos = search.selectionStart;
      this.lui.refresh();
      const s2 = this.lui.side.querySelector('[data-f="search"]');
      s2.focus();
      s2.setSelectionRange(pos, pos);
    });
    root.onchange = (e) => {
      if (e.target.dataset.f === 'sort') { this.sort = e.target.value; this.lui.refresh(); return; }
      const kind = e.target.dataset.cos;
      const c = kind && save.creatures.find((x) => x.uid === Number(e.target.dataset.uid));
      if (!c) return;
      c[kind] = e.target.value || null;
      this.game.audio.play('buy');
      if (save.activeCreature === c.uid) this.game.lobby.setActiveCreature(c);
      this.game.persist();
      this.lui.refresh();
    };
    root.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'feedtab') { this.lui.open('fuettern'); return; }
      const uid = Number(b.dataset.uid);
      const c = save.creatures.find((x) => x.uid === uid);
      if (!c) return;
      this.game.audio.play('click');
      if (act === 'active') {
        save.activeCreature = uid;
        this.game.lobby.setActiveCreature(c);
        this.game.persist();
        this.lui.refresh();
      } else if (act === 'arena') {
        save.activeCreature = uid;
        this.game.startArena(uid);
      } else if (act === 'lab') {
        this.lui.labUid = uid;
        this.lui.open('labor');
      } else if (act === 'rename') {
        this.lui.ui.modal(`<h3>Umbenennen</h3><input type="text" maxlength="20" class="wide" value="${esc(displayName(c))}" data-in><div class="row end"><button class="btn" data-m="cancel">Abbrechen</button><button class="btn go" data-m="ok">Speichern</button></div>`, (a, box) => {
          if (a === 'ok') {
            const v = box.querySelector('[data-in]').value.trim().slice(0, 20);
            c.nickname = v && v !== (c.fusionName || getSpecies(c.speciesId).name) ? v : null;
            if (v.toLowerCase() === 'kalle') this.game.secret('kalle');
            this.game.persist();
            this.lui.refresh();
          }
          return false;
        });
      } else if (act === 'lock') {
        c.locked = !c.locked;
        this.game.persist();
        this.lui.refresh();
      } else if (act === 'release') {
        if (c.locked || inTraining(save, uid)) { this.game.audio.play('deny'); this.lui.ui.toast('Gesperrt oder im Training – kann nicht gespült werden.'); return; }
        const value = releaseValue(c);
        const why = valuableReason(save, c, rarityTier);
        const text = `${esc(displayName(c))} (Lv ${c.level}) wird runtergespült. Du bekommst ${value} Kackcoins. Der Kackdex-Eintrag bleibt.`;
        const ask = why ? (t, l, f) => this.lui.ui.confirmTyped(`${t}<br><b class="bad">Wertvolle Kreatur: ${esc(why)}.</b> Das kann nicht rückgängig gemacht werden.`, 'SPÜLEN', l, f) : (t, l, f) => this.lui.ui.confirm(t, l, f);
        ask(text, 'Runterspülen', () => {
          if (!save.creatures.includes(c)) return;
          save.creatures = save.creatures.filter((x) => x.uid !== uid);
          save.currency += value;
          if (save.activeCreature === uid) save.activeCreature = save.creatures[0]?.uid ?? null;
          this.game.lobby.setActiveCreature(save.creatures.find((x) => x.uid === save.activeCreature) || null);
          this.game.audio.play('flush');
          this.game.persist();
          this.lui.refresh();
        });
      }
    };
  }
}
