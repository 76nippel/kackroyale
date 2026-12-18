// Panel: hatchery — egg storage, two incubators, buying eggs and hatching them (with the production reveal card).
import { EGG_TIERS, incubatorCount, MAX_EGGS, addEgg, incubate, incubating, eggProgress, hatch } from '../progression/EggSystem.js';
import { esc } from './dom.js';

const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s} s`; };
// eggs in the shop: crystals only for the better ones so coins can't be turned into premium eggs endlessly
export const EGG_PRICES = { normal: { coins: 150 }, selten: { coins: 450 }, episch: { crystals: 8 }, mythisch: { crystals: 20 } };

export class HatcheryUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'human';
  }

  render(root) {
    const save = this.game.save;
    const now = Date.now();
    const inc = incubating(save);
    const stored = save.eggs.filter((e) => e.slot == null);
    root.innerHTML = `
      <h2>🥚 Brutstation</h2>
      <p class="small muted">Eier gibt es als Login-Belohnung, im Glücksrad und hier zu kaufen. Geheime Kreaturen schlüpfen nie aus Eiern.</p>
      <h3>Brutkästen (${inc.length}/${incubatorCount(save)})</h3>
      <div class="incubators">${[...Array(incubatorCount(save)).keys()].map((s) => {
        const egg = inc.find((e) => e.slot === s);
        if (!egg) return '<div class="incubator empty">leer</div>';
        const T = EGG_TIERS[egg.tier];
        const done = now >= egg.end;
        return `<div class="incubator ${done ? 'done' : ''}" style="--egg:${T.color}"><span class="egg ${done ? 'wobble' : ''}">${T.icon}</span><b>${T.name}</b>
          <div class="sbar"><i data-eprog="${egg.id}" style="width:${eggProgress(egg, now) * 100}%"></i></div>
          <small data-eleft="${egg.id}">${done ? 'Bereit!' : `noch ${fmt(egg.end - now)}`}</small>
          ${done ? `<button class="btn go small" data-hatch="${egg.id}">Schlüpfen lassen!</button>` : ''}</div>`;
      }).join('')}</div>
      <h3>Eier-Lager (${save.eggs.length}/${MAX_EGGS})</h3>
      <div class="egg-store">${stored.length ? stored.map((e) => `<button class="egg-item" data-inc="${e.id}" style="--egg:${EGG_TIERS[e.tier].color}" title="In einen Brutkasten legen"><span>${EGG_TIERS[e.tier].icon}</span><small>${EGG_TIERS[e.tier].name}</small></button>`).join('') : '<p class="small muted">Keine Eier im Lager.</p>'}</div>
      <h3>Eier kaufen</h3>
      <div class="egg-shop">${Object.entries(EGG_TIERS).map(([k, T]) => {
        const p = EGG_PRICES[k];
        const odds = Object.entries(T.weights).map(([t, w]) => `${t} ${w}%`).join(', ');
        return `<button class="btn small" data-buy="${k}" style="border-color:${T.color}">${T.icon} ${T.name} · ${p.coins ? `🪙 ${p.coins}` : `💠 ${p.crystals}`}<br><small>${Math.round(T.secs / 60)} min · ${odds}</small></button>`;
      }).join('')}</div>`;

    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!root.isConnected || this.lui.tab !== 'brut') { clearInterval(this.timer); return; }
      let ready = false;
      for (const egg of incubating(save)) {
        const bar = root.querySelector(`[data-eprog="${egg.id}"]`);
        if (bar) bar.style.width = `${eggProgress(egg) * 100}%`;
        const left = root.querySelector(`[data-eleft="${egg.id}"]`);
        if (left) left.textContent = Date.now() >= egg.end ? 'Bereit!' : `noch ${fmt(egg.end - Date.now())}`;
        if (Date.now() >= egg.end && !root.querySelector(`[data-hatch="${egg.id}"]`)) ready = true;
      }
      if (ready) this.lui.refresh();
    }, 1000);

    root.onclick = (e) => {
      const t = e.target;
      const inc2 = t.closest('[data-inc]');
      if (inc2) {
        const err = incubate(save, Number(inc2.dataset.inc));
        if (err) { this.game.audio.play('deny'); this.lui.ui.toast(esc(err)); return; }
        this.game.audio.play('plop');
        this.game.persist();
        this.lui.refresh();
        return;
      }
      const buy = t.closest('[data-buy]');
      if (buy) {
        const k = buy.dataset.buy;
        const p = EGG_PRICES[k];
        if ((p.coins && save.currency < p.coins) || (p.crystals && save.crystals < p.crystals)) { this.game.audio.play('deny'); this.lui.ui.toast('Nicht genug Währung.'); return; }
        if (!addEgg(save, k)) { this.game.audio.play('deny'); this.lui.ui.toast('Das Eier-Lager ist voll.'); return; }
        save.currency -= p.coins || 0;
        save.crystals -= p.crystals || 0;
        this.game.audio.play('buy');
        this.game.persist();
        this.lui.refresh();
        return;
      }
      const h = t.closest('[data-hatch]');
      if (h) {
        const r = hatch(save, Number(h.dataset.hatch));
        if (!r) return;
        this.game.audio.play('evolveDone');
        this.lui.ui.flash('#fff6c0', 0.6);
        this.game.persist();
        this.lui.ui.showReveal(r.c, r.isNew, () => this.game.startArena(r.c.uid), () => this.game.goLobby('brut'));
      }
    };
  }
}
