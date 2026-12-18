// Panels: upgrades shop, achievements/highscores, options.
import { UPGRADES, upgradeLevel, buyUpgrade, ACHIEVEMENTS, CURRENCY, CRYSTALS, rewardLabel, playerXpFor } from '../systems/ProgressionSystem.js';
import { refreshQuests, questProgress, claimQuest, dayIndex } from '../progression/DailyQuestSystem.js';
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
      ${ACHIEVEMENTS.map((a) => `<div class="ach-row ${save.achievements[a.id] ? 'done' : ''}"><b>${save.achievements[a.id] ? '🏆' : '🔒'} ${esc(a.name)}</b><span>${esc(a.desc)}</span><small class="reward">🎁 ${rewardLabel(a.reward)}</small></div>`).join('')}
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
        <tr><td>Elite-Gegner</td><td>${s.eliteKills}</td></tr><tr><td>Shop-Käufe</td><td>${s.shopBuys}</td></tr>
        <tr><td>Legendäre Fusionen</td><td>${s.legendaryFusions}</td></tr><tr><td>Aufgaben erledigt</td><td>${s.questsDone}</td></tr>
        <tr><td>Spielerlevel</td><td>${save.player.level}</td></tr>
        <tr><td>Spielzeit</td><td>${Math.floor(s.playTime / 60)} min</td></tr>
      </table>`;
  }
}

export class QuestsUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'overview';
  }

  row(q) {
    const p = questProgress(this.game.save, q);
    if (!p.def) return '';
    const pct = Math.round((p.value / p.def.target) * 100);
    return `<div class="quest ${q.claimed ? 'claimed' : p.done ? 'ready' : ''}">
      <div><b>${esc(p.def.text)}</b><div class="sbar"><i style="width:${pct}%;background:${p.done ? '#7cff4f' : '#ffb52e'}"></i></div>
      <small>${p.value}/${p.def.target} · 🎁 ${rewardLabel(p.def.reward)}</small></div>
      ${q.claimed ? '<span class="tag">✔ Abgeholt</span>' : `<button class="btn ${p.done ? 'go' : ''}" data-claim="${q.id}" ${p.done ? '' : 'disabled'}>Abholen</button>`}
    </div>`;
  }

  render(root) {
    const save = this.game.save;
    if (refreshQuests(save)) this.game.persist();
    const msLeft = (dayIndex() + 1) * 86400000 + new Date().getTimezoneOffset() * 60000 - Date.now();
    const pl = save.player;
    root.innerHTML = `
      <div class="area-head quests"><h2>📜 Aufgaben</h2><p>Täglich 3 neue Aufgaben, jede Woche 2 große. Belohnungen in ${CURRENCY.icon} und ${CRYSTALS.icon}.</p></div>
      <div class="small">Spielerlevel <b>${pl.level}</b> · ${pl.xp}/${playerXpFor(pl.level)} XP</div>
      <h3>Tagesaufgaben <small>neu in ${Math.max(0, Math.floor(msLeft / 3600000))} h ${Math.max(0, Math.floor((msLeft % 3600000) / 60000))} min</small></h3>
      ${save.quests.daily.map((q) => this.row(q)).join('')}
      <h3>Wochenaufgaben</h3>
      ${save.quests.weekly.map((q) => this.row(q)).join('')}`;
    root.onclick = (e) => {
      const b = e.target.closest('[data-claim]');
      if (!b || b.disabled) return;
      const res = claimQuest(save, b.dataset.claim);
      if (!res.ok) { this.game.audio.play('deny'); this.lui.ui.toast(esc(res.reason)); return; }
      this.game.audio.play('coin');
      this.lui.ui.toast(`📜 Aufgabe erledigt: ${res.text}`, 'good');
      this.game.checkAchievementsToast?.();
      this.game.persist();
      this.lui.refresh();
    };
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
