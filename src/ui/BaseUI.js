// Panel: creature base — upgrade, buildings, production machine, mutation lab, decorations, floor.
import { BASE_LEVELS, BUILDINGS, DECOR, FLOORS, baseLevel, baseCreatures, zoneFor, has, decorSlots, upgradeBase, build, placeDecor, setFloor, machineRate, machineStored, collectMachine, labReady, claimLab } from '../progression/BaseSystem.js';
import { ITEMS } from '../inventory/FoodDatabase.js';
import { esc } from './dom.js';

export class BaseUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'base';
  }

  onOpen() { this.game.lobby.base.build(this.game.save); }

  rebuild() { this.game.lobby.base.build(this.game.save); this.game.persist(); this.lui.refresh(); }

  render(root) {
    const s = this.game.save;
    const L = baseLevel(s);
    const next = BASE_LEVELS[s.base.level];
    const shown = baseCreatures(s);
    const zones = { gehege: 0, prunk: 0, heiligtum: 0 };
    for (const c of shown) zones[zoneFor(s, c)]++;
    const stored = machineStored(s);
    root.innerHTML = `
      <h2>🏠 Kreaturenbasis <small>Stufe ${s.base.level}/${BASE_LEVELS.length}</small></h2>
      <p class="small">Hier leben deine Kreaturen: ${shown.length} von ${s.creatures.length} (Platz für ${L.cap}). Gehege ${zones.gehege}${has(s, 'prunk') ? ` · Prunk-Gehege ${zones.prunk}` : ''}${has(s, 'heiligtum') ? ` · Heiligtum ${zones.heiligtum}` : ''}. Ziehe mit der Maus, um dich umzusehen.</p>
      ${next ? `<button class="btn go" data-up>⬆ Basis ausbauen (🪙 ${next.cost}): Platz für ${next.cap}, größere Fläche, ${2 + (s.base.level + 1) * 2} Deko-Plätze</button>` : '<p class="small good">Basis voll ausgebaut.</p>'}
      ${has(s, 'maschine') ? `<div class="train-run"><span style="font-size:30px">⚙️</span><div><b>Produktionsmaschine</b><br><small>${Math.round(machineRate(s))} 🪙 pro Stunde · Vorrat: <b data-stored>${stored}</b> 🪙 (max. 12 h)</small></div><button class="btn go small" data-collect ${stored ? '' : 'disabled'}>Abholen</button></div>` : ''}
      ${has(s, 'labor') ? `<div class="train-run"><span style="font-size:30px">🧪</span><div><b>Mutationslabor</b><br><small>Ein zufälliges Mutagen pro Tag.</small></div><button class="btn go small" data-lab ${labReady(s) ? '' : 'disabled'}>${labReady(s) ? 'Abholen' : 'Morgen wieder'}</button></div>` : ''}
      <h3>Gebäude</h3>
      <div class="stations">${Object.entries(BUILDINGS).map(([id, B]) => {
        const built = has(s, id);
        const lock = s.base.level < B.minLevel;
        return `<div class="station ${built ? 'on' : ''}"><b>${B.icon} ${esc(B.name)}</b><small>${esc(B.desc)}</small>
          ${built ? '<span class="tag active">gebaut</span>' : `<button class="btn small go" data-build="${id}" ${lock ? 'disabled' : ''}>${lock ? `🔒 ab Stufe ${B.minLevel}` : `Bauen: 🪙 ${B.cost.coins}${B.cost.crystals ? ` + 💠 ${B.cost.crystals}` : ''}`}</button>`}</div>`;
      }).join('')}</div>
      <h3>Dekoration (${decorSlots(s)} Plätze)</h3>
      <div class="decor">${[...Array(decorSlots(s)).keys()].map((i) => `<label class="small">Platz ${i + 1} <select class="mini" data-decor="${i}"><option value="">– leer –</option>${Object.entries(DECOR).map(([id, D]) => `<option value="${id}" ${s.base.decor[i] === id ? 'selected' : ''}>${D.icon} ${esc(D.name)}${s.base.decor[i] === id ? '' : ` (🪙 ${D.cost})`}</option>`).join('')}</select></label>`).join('')}</div>
      <h3>Boden</h3>
      <div class="row">${Object.entries(FLOORS).map(([id, F]) => `<button class="btn small ${s.base.floor === id ? 'on' : ''}" data-floor="${id}"><span class="swatch" style="background:${F.a}"></span> ${esc(F.name)}${s.base.floors.includes(id) ? '' : ` (🪙 ${F.cost})`}</button>`).join('')}</div>`;

    const act = (err, sound = 'buy') => {
      if (err) { this.game.audio.play('deny'); this.lui.ui.toast(esc(err)); return; }
      this.game.audio.play(sound);
      this.rebuild();
    };
    root.onchange = (e) => {
      const d = e.target.dataset.decor;
      if (d != null) act(placeDecor(s, Number(d), e.target.value || null));
    };
    root.onclick = (e) => {
      const t = e.target;
      if (t.closest('[data-up]')) { act(upgradeBase(s), 'levelup'); return; }
      const b = t.closest('[data-build]');
      if (b) { act(build(s, b.dataset.build), 'rareBuy'); return; }
      const f = t.closest('[data-floor]');
      if (f) { act(setFloor(s, f.dataset.floor)); return; }
      if (t.closest('[data-collect]')) {
        const n = collectMachine(s);
        this.game.audio.play('coin');
        this.lui.ui.toast(`⚙️ +${n} Kackcoins aus der Produktionsmaschine`);
        this.game.persist();
        this.lui.refresh();
        return;
      }
      if (t.closest('[data-lab]')) {
        const id = claimLab(s);
        if (!id) return;
        this.game.audio.play('newMutation');
        this.lui.ui.toast(`🧪 ${ITEMS[id].icon} ${esc(ITEMS[id].name)} aus dem Mutationslabor`);
        this.game.persist();
        this.lui.refresh();
      }
    };
  }
}
