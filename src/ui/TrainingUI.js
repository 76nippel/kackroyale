// Panel: training centre — four stations, three intensities, two training places, training items.
// The creature being set up (or the first one training) works out on the lab pedestal in 3D.
import { STATIONS, MODES, MAX_POINTS, trainingSlots, canTrain, startTraining, collectTraining, useTrainingItem, progress, isDone, inTraining, trainingBonus } from '../progression/TrainingSystem.js';
import { displayName, computeStats } from '../creatures/Creature.js';
import { Inventory } from '../inventory/Inventory.js';
import { ITEMS } from '../inventory/FoodDatabase.js';
import { creatureThumb } from './Thumbnailer.js';
import { esc } from './dom.js';

const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s} s`; };

export class TrainingUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'lab';
    this.uid = null;
    this.station = 'atk';
    this.mode = 'kurz';
    this.modelKey = '';
  }

  onOpen() { this.modelKey = ''; }

  show3d(c, station) {
    const key = c ? `${c.uid}:${station}` : '';
    if (key === this.modelKey) return;
    this.modelKey = key;
    this.game.lobby.setPreview(null);
    this.game.lobby.setLabCreature(c);
    this.game.lobby.trainingAnim = c ? STATIONS[station].anim : null;
  }

  render(root) {
    const save = this.game.save;
    const inv = new Inventory(save);
    const free = save.creatures.filter((c) => !inTraining(save, c.uid));
    if (!free.some((c) => c.uid === this.uid)) this.uid = free[0]?.uid ?? null;
    const c = save.creatures.find((x) => x.uid === this.uid);
    const running = save.training.slots;
    const shown = c || save.creatures.find((x) => x.uid === running[0]?.uid);
    this.show3d(shown, c ? this.station : running[0]?.station || 'atk');
    const err = c ? canTrain(save, c, this.station, this.mode) : 'Keine freie Kreatur';
    const st = c ? computeStats(c) : null;
    root.innerHTML = `
      <h2>🏋️ Trainingszentrum</h2>
      <p class="small muted">Training läuft in Echtzeit, auch wenn du spielst. Eine Kreatur im Training kann nicht kämpfen oder fusioniert werden, bis du sie abholst. Max. ${MAX_POINTS} Punkte pro Wert.</p>
      <h3>Trainingsplätze (${running.length}/${trainingSlots(save)})</h3>
      ${running.length ? running.map((t, i) => {
        const tc = save.creatures.find((x) => x.uid === t.uid);
        const done = isDone(t);
        return `<div class="train-run ${done ? 'done' : ''}">
          <img class="thumb" data-thumb="${creatureThumb(tc)}" alt="">
          <div><b>${esc(displayName(tc))}</b> · ${STATIONS[t.station].icon} ${STATIONS[t.station].name} · ${MODES[t.mode].name}${t.boost > 1 ? ' · 🥤 ×2' : ''}
            <div class="sbar"><i data-prog="${i}" style="width:${progress(t) * 100}%"></i></div>
            <small data-left="${i}">${done ? 'Fertig!' : `noch ${fmt(t.end - Date.now())}`}</small></div>
          <div class="col">${done ? `<button class="btn go small" data-collect="${i}">Abholen</button>` : `
            <button class="btn small" data-item="kack_protein" data-t="${i}" ${inv.count('kack_protein') && t.boost <= 1 ? '' : 'disabled'}>🥤 Protein (${inv.count('kack_protein')})</button>
            <button class="btn small" data-item="turbo_pflaume" data-t="${i}" ${inv.count('turbo_pflaume') ? '' : 'disabled'}>🫐 Sofort (${inv.count('turbo_pflaume')})</button>`}</div>
        </div>`;
      }).join('') : '<p class="small muted">Gerade trainiert niemand.</p>'}
      <h3>Neues Training</h3>
      ${c ? `
        <label class="small">Kreatur <select class="mini" data-sel="uid">${free.map((x) => `<option value="${x.uid}" ${x.uid === this.uid ? 'selected' : ''}>${esc(displayName(x))} (Lv ${x.level})</option>`).join('')}</select></label>
        <div class="small">Angriff ${st.atk} · Leben ${st.hp} · Tempo ${st.spd} · Verteidigung ${st.def}${trainingBonus(c) > 1 ? ` · <b class="good">Seltenheitsbonus +${Math.round((trainingBonus(c) - 1) * 100)} %</b>` : ''}</div>
        <div class="stations">${Object.entries(STATIONS).map(([k, s]) => `<button class="station ${k === this.station ? 'on' : ''}" data-station="${k}">
          <b>${s.icon} ${s.name}</b><small>${s.desc}</small><span>${s.stat}: ${c.train?.[k] || 0} / ${MAX_POINTS}</span><div class="sbar"><i style="width:${((c.train?.[k] || 0) / MAX_POINTS) * 100}%"></i></div></button>`).join('')}</div>
        <div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="btn small ${k === this.mode ? 'on' : ''}" data-mode="${k}">${m.name}: ${fmt(m.secs * 1000)} · 🪙 ${m.coins}${m.crystals ? ` + 💠 ${m.crystals}` : ''} · +${m.points} Pkt · +${m.xp} XP</button>`).join('')}</div>
        <button class="btn go" data-start ${err ? 'disabled' : ''}>Training starten</button> ${err ? `<small class="bad">${esc(err)}</small>` : ''}
        <p class="small muted">Trainingsitems: ${['kack_protein', 'turbo_pflaume'].map((id) => `${ITEMS[id].icon} ${ITEMS[id].name} (${inv.count(id)}) – ${ITEMS[id].usage}`).join('<br>')}</p>` : '<p class="muted">Alle Kreaturen trainieren gerade, oder du hast noch keine.</p>'}`;

    // live progress without rebuilding the panel
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!root.isConnected || this.lui.tab !== 'training') { clearInterval(this.timer); return; }
      let finished = false;
      running.forEach((t, i) => {
        const bar = root.querySelector(`[data-prog="${i}"]`);
        if (bar) bar.style.width = `${progress(t) * 100}%`;
        const left = root.querySelector(`[data-left="${i}"]`);
        if (left) left.textContent = isDone(t) ? 'Fertig!' : `noch ${fmt(t.end - Date.now())}`;
        if (isDone(t) && !root.querySelector(`[data-collect="${i}"]`)) finished = true;
      });
      if (finished) this.lui.refresh();
    }, 1000);

    root.onchange = (e) => {
      if (e.target.dataset.sel === 'uid') { this.uid = Number(e.target.value); this.lui.refresh(); }
    };
    root.onclick = (e) => {
      const t = e.target;
      const b = (sel) => t.closest(sel);
      if (b('[data-station]')) { this.station = b('[data-station]').dataset.station; this.game.audio.play('click'); this.lui.refresh(); return; }
      if (b('[data-mode]')) { this.mode = b('[data-mode]').dataset.mode; this.game.audio.play('click'); this.lui.refresh(); return; }
      if (b('[data-start]') && c) {
        const err2 = startTraining(save, c, this.station, this.mode);
        if (err2) { this.game.audio.play('deny'); this.lui.ui.toast(esc(err2)); return; }
        this.game.audio.play('buy');
        this.lui.ui.toast(`${esc(displayName(c))} trainiert: ${STATIONS[this.station].name}`);
        this.game.persist();
        this.lui.refresh();
        return;
      }
      if (b('[data-item]')) {
        const it = b('[data-item]');
        const tr = running[Number(it.dataset.t)];
        const e2 = tr && useTrainingItem(save, inv, tr, it.dataset.item);
        if (e2) { this.game.audio.play('deny'); this.lui.ui.toast(esc(e2)); return; }
        this.game.audio.play('special');
        this.game.persist();
        this.lui.refresh();
        return;
      }
      if (b('[data-collect]')) {
        const tr = running[Number(b('[data-collect]').dataset.collect)];
        const r = tr && collectTraining(save, tr);
        if (!r) return;
        this.game.audio.play(r.ups ? 'levelup' : 'coin');
        this.lui.ui.toast(`🏋️ <b>${esc(displayName(r.c))}</b>: +${r.points} ${STATIONS[r.station].stat}, +${r.xp} XP${r.ups ? ` · ${r.ups}× Level-up!` : ''}`);
        if (r.c.uid === save.activeCreature) this.game.lobby.setActiveCreature(r.c);
        this.modelKey = '';
        this.game.persist();
        this.lui.refresh();
      }
    };
  }
}
