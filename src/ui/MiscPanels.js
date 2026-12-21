// Panels: upgrades shop, achievements/highscores, options.
import { UPGRADES, upgradeLevel, buyUpgrade, ACHIEVEMENTS, CURRENCY, CRYSTALS, rewardLabel, playerXpFor } from '../systems/ProgressionSystem.js';
import { effectiveGfx, QUALITY, SHADOWS, FPS_LIMITS } from '../systems/Settings.js';
import { SNAP_MAX } from '../systems/SaveSystem.js';
import { TUTORIAL_STEPS, startTutorial, skipTutorial } from '../progression/TutorialSystem.js';
import { refreshQuests, questProgress, claimQuest, dayIndex, setState, claimSet, CHAINS, chainState, claimChain, currentEvent, eventEnds } from '../progression/DailyQuestSystem.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { dexProgress } from '../creatures/Kackdex.js';
import { esc } from './dom.js';
import { unlockAll, UNLOCK_CODE } from '../systems/UnlockAll.js';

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

  setRow(kind, label) {
    const st = setState(this.game.save, kind);
    if (!st.reward) return '';
    return `<div class="quest set ${st.claimed ? 'claimed' : st.done ? 'ready' : ''}">
      <div><b>🎁 Set-Bonus: ${esc(label)}</b><div class="sbar"><i style="width:${st.total ? (st.count / st.total) * 100 : 0}%;background:#c46bff"></i></div>
      <small>${st.count}/${st.total} abgeholt · 🎁 ${rewardLabel(st.reward)}</small></div>
      ${st.claimed ? '<span class="tag">✔ Abgeholt</span>' : `<button class="btn ${st.done ? 'go' : ''}" data-set="${kind}" ${st.done ? '' : 'disabled'}>Abholen</button>`}
    </div>`;
  }

  chainRow(ch) {
    const s = chainState(this.game.save, ch);
    const steps = ch.steps.map((x, i) => `<span class="${i < s.step ? 'good' : i === s.step ? '' : 'muted'}">${i < s.step ? '✔' : i + 1}</span>`).join(' › ');
    if (s.finished) return `<div class="quest claimed"><div><b>${ch.icon} ${esc(ch.name)}</b> <small>${steps}</small><br><small>✔ Questreihe abgeschlossen</small></div></div>`;
    const pct = Math.round((s.value / s.def.target) * 100);
    const last = s.step === ch.steps.length - 1;
    return `<div class="quest ${s.done ? 'ready' : ''}">
      <div><b>${ch.icon} ${esc(ch.name)}</b> <small>Schritt ${s.step + 1}/${ch.steps.length}: ${steps}</small><br>${esc(s.def.text)}
      <div class="sbar"><i style="width:${pct}%;background:${s.done ? '#7cff4f' : '#ffb52e'}"></i></div>
      <small>${s.value}/${s.def.target} · 🎁 ${rewardLabel(s.def.reward)}${last ? ' <b class="gold-text">(Finale)</b>' : ''}</small></div>
      <button class="btn ${s.done ? 'go' : ''}" data-chain="${ch.id}" ${s.done ? '' : 'disabled'}>Abholen</button>
    </div>`;
  }

  render(root) {
    const save = this.game.save;
    if (refreshQuests(save)) this.game.persist();
    const ev = currentEvent();
    const evLeft = Math.max(0, eventEnds() - Date.now());
    const msLeft = (dayIndex() + 1) * 86400000 + new Date().getTimezoneOffset() * 60000 - Date.now();
    const pl = save.player;
    root.innerHTML = `
      <div class="area-head quests"><h2>📜 Aufgaben</h2><p>Täglich 3 neue Aufgaben, jede Woche 2 große, alle 14 Tage ein Event und dauerhafte Questreihen. Ein komplettes Set gibt einen Extra-Bonus.</p></div>
      <div class="small">Spielerlevel <b>${pl.level}</b> · ${pl.xp}/${playerXpFor(pl.level)} XP</div>
      <h3>Tagesaufgaben <small>neu in ${Math.max(0, Math.floor(msLeft / 3600000))} h ${Math.max(0, Math.floor((msLeft % 3600000) / 60000))} min</small></h3>
      ${save.quests.daily.map((q) => this.row(q)).join('')}
      ${this.setRow('daily', 'Tagesaufgaben')}
      <h3>Wochenaufgaben</h3>
      ${save.quests.weekly.map((q) => this.row(q)).join('')}
      ${this.setRow('weekly', 'Wochenaufgaben')}
      <h3>${ev.icon} Event: ${esc(ev.name)} <small>endet in ${Math.floor(evLeft / 86400000)} T ${Math.floor((evLeft % 86400000) / 3600000)} h</small></h3>
      ${save.quests.event.list.map((q) => this.row(q)).join('')}
      ${this.setRow('event', ev.name)}
      <h3>Questreihen</h3>
      ${CHAINS.map((ch) => this.chainRow(ch)).join('')}`;
    root.onclick = (e) => {
      const b = e.target.closest('[data-claim], [data-set], [data-chain]');
      if (!b || b.disabled) return;
      const res = b.dataset.claim ? claimQuest(save, b.dataset.claim) : b.dataset.set ? claimSet(save, b.dataset.set) : claimChain(save, b.dataset.chain);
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
    const game = this.game;
    const st = game.save.settings;
    const ss = game.saveSystem;
    const g = game.gfx || effectiveGfx(st);
    const sel = (k, opts) => `<select data-o="${k}" ${st.perfMode && k !== 'fpsLimit' ? 'disabled' : ''}>${opts.map(([v, l]) => `<option value="${v}" ${String(st[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const range = (k, label, min, max, step, fmt) => `<label class="field"><span data-lab="${k}">${label} ${fmt(st[k])}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${st[k]}" data-o="${k}"></label>`;
    const pct = (v) => `${Math.round(v * 100)}%`;
    const snaps = ss.snapshots().reverse();
    const t = game.save.tutorial;
    const tDone = TUTORIAL_STEPS.filter((x) => t.done[x.id]).length;
    root.innerHTML = `
      <h2>Optionen</h2>
      <h3>Ton</h3>
      ${range('volume', 'Soundeffekte', 0, 1, 0.05, pct)}
      ${range('music', 'Musik', 0, 1, 0.05, pct)}
      <h3>Grafik</h3>
      <label class="check"><input type="checkbox" data-o="perfMode" ${st.perfMode ? 'checked' : ''}> ⚡ Leistungsmodus (niedrige Qualität, wenig Partikel, keine Schatten, max. 30 FPS)</label>
      <label class="field"><span>Grafikqualität</span>${sel('quality', Object.entries(QUALITY).map(([k, v]) => [k, v.name]))}</label>
      <label class="field"><span>Schatten (Arena)</span>${sel('shadows', Object.entries(SHADOWS).map(([k, v]) => [k, v.name]))}</label>
      <label class="field"><span>FPS-Limit</span>${sel('fpsLimit', FPS_LIMITS.map((v) => [v, v ? `${v} FPS` : 'Unbegrenzt']))}</label>
      ${range('particles', 'Partikeldichte', 0, 1, 0.05, pct)}
      <label class="check"><input type="checkbox" data-o="pixel" ${st.pixel ? 'checked' : ''}> PS1-Pixel-Look (grobe Pixel, schneller)</label>
      <button class="btn small" data-act="fullscreen">${document.fullscreenElement ? '⤡ Vollbild beenden' : '⤢ Vollbild'}</button>
      <p class="small muted">Aktiv: Qualität ${QUALITY[g.quality].name} · Auflösung ×${g.pixelRatio.toFixed(2)} · Partikel ${pct(g.particles)} · Schatten ${g.shadowSize ? `${g.shadowSize}px` : 'aus'} · ${g.fpsLimit ? `${g.fpsLimit} FPS` : 'FPS frei'}</p>
      <h3>Kamera und Steuerung</h3>
      ${range('sensitivity', 'Kamera-Empfindlichkeit', 0.3, 2.5, 0.05, (v) => v.toFixed(2))}
      ${range('camDist', 'Kamera-Abstand', 0.7, 1.5, 0.05, pct)}
      <label class="check"><input type="checkbox" data-o="invertY" ${st.invertY ? 'checked' : ''}> Maus Y invertieren</label>
      <table class="cmp small"><tr><td>WASD</td><td>Bewegen</td></tr><tr><td>Maus</td><td>Umsehen (Klick fängt die Maus, sonst rechte Maustaste halten)</td></tr>
        <tr><td>Linksklick</td><td>Angriff, jeder 3. Treffer ist ein Slam</td></tr><tr><td>Leertaste</td><td>Furz-Jump, in der Luft Doppel-Furz</td></tr>
        <tr><td>Shift</td><td>Sprint</td></tr><tr><td>C</td><td>Ausweichrolle (kurz unverwundbar)</td></tr><tr><td>E / Q</td><td>Spezialfähigkeit / aktive Fähigkeit</td></tr><tr><td>1 / 2 / 3</td><td>Teammitglied wechseln</td></tr>
        <tr><td>Mausrad</td><td>Zoom</td></tr><tr><td>Esc / P</td><td>Pause</td></tr></table>
      <h3>Tutorial</h3>
      <p class="small">${t.active ? `Läuft: ${tDone}/${TUTORIAL_STEPS.length} Schritte erledigt.` : t.skipped ? 'Übersprungen.' : tDone >= TUTORIAL_STEPS.length ? 'Abgeschlossen ✔' : 'Nicht aktiv.'}</p>
      <div class="row"><button class="btn small" data-act="tutorial">${t.active ? 'Tutorial von vorn' : 'Tutorial starten'}</button>${t.active ? '<button class="btn small" data-act="tutskip">Überspringen</button>' : ''}</div>
      <h3>Geheimcode</h3>
      <div class="row"><input type="text" class="code-in" maxlength="20" placeholder="Code eingeben" autocomplete="off"><button class="btn small" data-act="code">Einlösen</button></div>
      <p class="small muted">${game.save.unlockedAll ? 'Auf diesem Gerät ist alles freigeschaltet ✔' : 'Gilt nur für den Spielstand auf diesem Gerät.'}</p>
      <h3>Spielstand</h3>
      <p class="small muted">Version ${game.save.version} · Autosave jede Minute und bei jeder Aktion${ss.lastSaved ? ` · zuletzt gespeichert ${new Date(ss.lastSaved).toLocaleTimeString('de-DE')}` : ''}. Alle 15 Minuten entsteht automatisch eine Sicherung (die letzten ${SNAP_MAX} bleiben).${ss.lastError ? ` <span class="bad">Letzter Fehler: ${esc(ss.lastError)}</span>` : ''}</p>
      <div class="row">
        <button class="btn go" data-act="save">💾 Jetzt speichern</button>
        <button class="btn" data-act="snap">Sicherung anlegen</button>
        <button class="btn" data-act="export">Exportieren</button>
        <button class="btn" data-act="download">Als Datei</button>
        <button class="btn" data-act="import">Importieren</button>
        <button class="btn danger" data-act="reset">Alles löschen</button>
      </div>
      <h3>Sicherungen</h3>
      ${snaps.length ? snaps.map((x) => `<div class="quest"><div><b>${esc(x.label)}</b> <small>${new Date(x.at).toLocaleString('de-DE')}</small><br><small>${x.ok ? `Spielerlevel ${x.level} · ${x.creatures} Kreaturen` : '<span class="bad">beschädigt</span>'}</small></div>
        <button class="btn small" data-act="restore" data-at="${x.at}" ${x.ok ? '' : 'disabled'}>Wiederherstellen</button></div>`).join('') : '<p class="small muted">Noch keine Sicherung.</p>'}`;
    const apply = (e) => {
      const k = e.target.dataset.o;
      if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? parseFloat(e.target.value) : e.target.value;
      st[k] = k === 'fpsLimit' ? Number(v) : v;
      game.applySettings();
      game.persistSoon();
      return k;
    };
    root.oninput = (e) => {
      if (e.target.type !== 'range') return;
      const k = apply(e);
      const lab = root.querySelector(`[data-lab="${k}"]`);
      if (lab) lab.textContent = lab.textContent.replace(/\S+$/, k === 'sensitivity' ? st[k].toFixed(2) : pct(st[k]));
    };
    root.onchange = (e) => {
      if (e.target.type === 'range') return;
      if (apply(e)) this.lui.refresh();
    };
    root.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      const ui = this.lui.ui;
      this.game.audio.play('click');
      if (act === 'code') {
        if (root.querySelector('.code-in').value.trim().toUpperCase() !== UNLOCK_CODE) { this.game.audio.play('deny'); ui.toast('Falscher Code.'); return; }
        unlockAll(this.game.save);
        this.game.persist(true);
        this.game.audio.play('fusionLegendary');
        ui.bigText('ALLES FREI!', 'gold');
        this.lui.refresh();
        this.lui.refreshTop();
      } else if (act === 'fullscreen') {
        const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
        Promise.resolve(p).catch(() => ui.toast('Vollbild wird hier vom Browser blockiert.')).finally(() => setTimeout(() => this.lui.refresh(), 200));
      } else if (act === 'save') {
        this.game.persist(true);
        ui.toast(this.game.saveSystem.lastSaved ? '💾 Gespeichert.' : 'Speichern fehlgeschlagen.', 'good');
        this.lui.refresh();
      } else if (act === 'snap') {
        ui.toast(this.game.saveSystem.snapshot(this.game.save, 'Manuell') ? 'Sicherung angelegt.' : 'Kein Platz für eine Sicherung.', 'good');
        this.lui.refresh();
      } else if (act === 'restore') {
        const at = Number(e.target.closest('[data-at]').dataset.at);
        ui.confirm(`Den Spielstand vom ${new Date(at).toLocaleString('de-DE')} laden? Der jetzige Stand wird vorher als Sicherung abgelegt.`, 'Wiederherstellen', () => {
          try {
            const data = this.game.saveSystem.restoreSnapshot(at);
            this.game.saveSystem.snapshot(this.game.save, 'Vor dem Wiederherstellen');
            this.game.replaceSave(data);
            ui.toast('Sicherung geladen.', 'good');
          } catch (err) {
            ui.toast(`Fehler: ${esc(err.message)}`);
          }
        });
      } else if (act === 'tutorial') {
        startTutorial(this.game.save);
        this.game.persist();
        this.lui.refresh();
      } else if (act === 'tutskip') {
        skipTutorial(this.game.save);
        this.game.persist();
        this.lui.refresh();
      } else if (act === 'download') {
        const blob = new Blob([this.game.saveSystem.exportString(this.game.save)], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `kackroyale-spielstand-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else if (act === 'export') {
        const str = this.game.saveSystem.exportString(this.game.save);
        ui.modal(`<h3>Spielstand exportieren</h3><p class="small">Text kopieren und sicher aufbewahren:</p><textarea class="wide" rows="6" readonly>${esc(str)}</textarea><div class="row end"><button class="btn" data-m="ok">Schließen</button></div>`);
        ui.modalEl.querySelector('textarea').select();
      } else if (act === 'import') {
        ui.modal('<h3>Spielstand importieren</h3><textarea class="wide" rows="6" data-in placeholder="Exportierten Text hier einfügen"></textarea><p class="small err"></p><div class="row end"><button class="btn" data-m="cancel">Abbrechen</button><button class="btn go" data-m="ok">Laden</button></div>', (a, box) => {
          if (a !== 'ok') return false;
          try {
            const data = this.game.saveSystem.importString(box.querySelector('[data-in]').value);
            this.game.saveSystem.snapshot(this.game.save, 'Vor dem Import');
            this.game.replaceSave(data);
            ui.toast('Spielstand geladen.', 'good');
            return false;
          } catch (err) {
            box.querySelector('.err').textContent = `Fehler: ${err.message}`;
            return true;
          }
        });
      } else if (act === 'reset') {
        ui.confirmTyped('Der komplette Spielstand wird gelöscht: Kreaturen, Inventar, Kackdex, Erfolge. Eine Sicherung des jetzigen Stands bleibt unter „Sicherungen“.', 'LÖSCHEN', 'Alles löschen', () => {
          this.game.saveSystem.snapshot(this.game.save, 'Vor dem Löschen');
          this.game.replaceSave(this.game.saveSystem.reset());
          ui.toast('Neuer Spielstand angelegt.');
        });
      }
    };
  }
}
