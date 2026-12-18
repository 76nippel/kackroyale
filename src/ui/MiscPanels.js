// Panels: upgrades shop, achievements/highscores, options.
import { UPGRADES, upgradeLevel, buyUpgrade, ACHIEVEMENTS, CURRENCY } from '../systems/ProgressionSystem.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { dexProgress } from '../creatures/Kackdex.js';
import { esc } from './dom.js';

export class UpgradesUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'overview';
  }

  render(root) {
    const save = this.game.save;
    root.innerHTML = `
      <h2>Upgrades</h2>
      <p class="muted">Dauerhafte Verbesserungen, bezahlt mit ${CURRENCY.icon} ${CURRENCY.name}. Du hast <b>${save.currency}</b>.</p>
      ${Object.entries(UPGRADES).map(([id, u]) => {
        const lvl = upgradeLevel(save, id);
        const max = lvl >= u.max;
        const cost = u.cost(lvl);
        return `<div class="upg">
          <span class="ico">${u.icon}</span>
          <div><b>${u.name}</b> <small>Stufe ${lvl}/${u.max}</small><br><small>${u.desc}</small>
          <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
          <button class="btn ${max ? '' : 'go'}" data-buy="${id}" ${max || save.currency < cost ? 'disabled' : ''}>${max ? 'MAX' : `${CURRENCY.icon} ${cost}`}</button>
        </div>`;
      }).join('')}`;
    root.onclick = (e) => {
      const b = e.target.closest('[data-buy]');
      if (!b || b.disabled) return;
      const res = buyUpgrade(save, b.dataset.buy);
      if (!res.ok) { this.game.audio.play('deny'); this.lui.ui.toast(esc(res.reason)); return; }
      this.game.audio.play('buy');
      this.game.persist();
      this.lui.refresh();
    };
  }
}

export class AchievementsUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'overview';
  }

  render(root) {
    const save = this.game.save;
    const s = save.stats;
    const done = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).length;
    const dp = dexProgress(save);
    root.innerHTML = `
      <h2>Erfolge <small>${done}/${ACHIEVEMENTS.length}</small></h2>
      ${ACHIEVEMENTS.map((a) => `<div class="ach-row ${save.achievements[a.id] ? 'done' : ''}"><b>${save.achievements[a.id] ? '🏆' : '🔒'} ${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`).join('')}
      <h2>Highscores</h2>
      ${save.highscores.length ? `<table class="cmp"><tr><th>#</th><th>Punkte</th><th>Welle</th><th>Kills</th><th>Kreatur</th></tr>
        ${save.highscores.map((h, i) => `<tr><td>${i + 1}</td><td>${h.score}</td><td>${h.wave}</td><td>${h.kills}</td><td>${esc(getSpecies(h.species)?.name || h.species)}</td></tr>`).join('')}</table>` : '<p class="muted">Noch keine Runden gespielt.</p>'}
      <h2>Statistik</h2>
      <table class="cmp">
        <tr><td>Runden</td><td>${s.runs}</td></tr><tr><td>Gegner besiegt</td><td>${s.kills}</td></tr>
        <tr><td>Bosse besiegt</td><td>${s.bossKills}</td></tr><tr><td>Beste Welle</td><td>${s.bestWave}</td></tr>
        <tr><td>Kackwürste produziert</td><td>${s.produced}</td></tr><tr><td>Evolutionen</td><td>${s.evolutions}</td></tr>
        <tr><td>Fusionen</td><td>${s.fusions}</td></tr><tr><td>Gegenstände gesammelt</td><td>${s.itemsCollected}</td></tr>
        <tr><td>Geheimräume</td><td>${s.secretsFound}</td></tr><tr><td>Kackdex</td><td>${dp.found}/${dp.total} (${dp.percent}%)</td></tr>
        <tr><td>Spielzeit</td><td>${Math.floor(s.playTime / 60)} min</td></tr>
      </table>`;
  }
}

export class OptionsUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'overview';
  }

  render(root) {
    const st = this.game.save.settings;
    root.innerHTML = `
      <h2>Optionen</h2>
      <label class="field"><span>Effekte ${Math.round(st.volume * 100)}%</span><input type="range" min="0" max="1" step="0.05" value="${st.volume}" data-o="volume"></label>
      <label class="field"><span>Musik ${Math.round(st.music * 100)}%</span><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-o="music"></label>
      <label class="field"><span>Maus-Empfindlichkeit ${st.sensitivity.toFixed(2)}</span><input type="range" min="0.3" max="2.5" step="0.05" value="${st.sensitivity}" data-o="sensitivity"></label>
      <label class="check"><input type="checkbox" data-o="invertY" ${st.invertY ? 'checked' : ''}> Maus Y invertieren</label>
      <label class="check"><input type="checkbox" data-o="pixel" ${st.pixel ? 'checked' : ''}> PS1-Pixel-Look (niedrige Auflösung, schneller)</label>
      <h3>Spielstand</h3>
      <p class="small muted">Wird automatisch im Browser gespeichert (Version ${this.game.save.version}).${this.game.saveSystem.lastError ? ` Letzter Fehler: ${esc(this.game.saveSystem.lastError)}` : ''}</p>
      <div class="row">
        <button class="btn" data-act="export">Exportieren</button>
        <button class="btn" data-act="import">Importieren</button>
        <button class="btn danger" data-act="reset">Alles löschen</button>
      </div>`;
    root.oninput = (e) => {
      const k = e.target.dataset.o;
      if (!k) return;
      st[k] = e.target.type === 'checkbox' ? e.target.checked : parseFloat(e.target.value);
      const label = e.target.closest('label')?.querySelector('span');
      if (label && k === 'volume') label.textContent = `Effekte ${Math.round(st.volume * 100)}%`;
      if (label && k === 'music') label.textContent = `Musik ${Math.round(st.music * 100)}%`;
      if (label && k === 'sensitivity') label.textContent = `Maus-Empfindlichkeit ${st.sensitivity.toFixed(2)}`;
      this.game.applySettings();
      this.game.persistSoon();
    };
    root.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      const ui = this.lui.ui;
      this.game.audio.play('click');
      if (act === 'export') {
        const str = this.game.saveSystem.exportString(this.game.save);
        ui.modal(`<h3>Spielstand exportieren</h3><p class="small">Text kopieren und sicher aufbewahren:</p><textarea class="wide" rows="6" readonly>${esc(str)}</textarea><div class="row end"><button class="btn" data-m="ok">Schließen</button></div>`);
        ui.modalEl.querySelector('textarea').select();
      } else if (act === 'import') {
        ui.modal('<h3>Spielstand importieren</h3><textarea class="wide" rows="6" data-in placeholder="Exportierten Text hier einfügen"></textarea><p class="small err"></p><div class="row end"><button class="btn" data-m="cancel">Abbrechen</button><button class="btn go" data-m="ok">Laden</button></div>', (a, box) => {
          if (a !== 'ok') return false;
          try {
            const data = this.game.saveSystem.importString(box.querySelector('[data-in]').value);
            this.game.replaceSave(data);
            ui.toast('Spielstand geladen.', 'good');
            return false;
          } catch (err) {
            box.querySelector('.err').textContent = `Fehler: ${err.message}`;
            return true;
          }
        });
      } else if (act === 'reset') {
        ui.confirm('Der komplette Spielstand wird gelöscht: Kreaturen, Inventar, Kackdex, Erfolge.', 'Alles löschen', () => {
          this.game.replaceSave(this.game.saveSystem.reset());
          ui.toast('Neuer Spielstand angelegt.');
        });
      }
    };
  }
}
