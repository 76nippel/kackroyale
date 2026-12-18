// Panel: 7-day login calendar and the lucky wheel (CSS conic disc that really spins to the rolled field).
import { CALENDAR, loginState, claimLogin, WHEEL, WHEEL_COST, WHEEL_FREE, WHEEL_PAID_MAX, wheelState, spinWheel } from '../progression/DailyRewards.js';
import { esc } from './dom.js';

const SEG = 360 / WHEEL.length;

export class RewardsUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'human';
    this.angle = 0;
    this.spinning = false;
  }

  render(root) {
    const save = this.game.save;
    const ls = loginState(save);
    const ws = wheelState(save);
    const streak = save.daily.streak;
    // which calendar days of the current cycle are already claimed
    const doneUpTo = ls.ready ? ls.index : ls.index + 1;
    const grad = WHEEL.map((f, i) => `${f.color} ${i * SEG}deg ${(i + 1) * SEG}deg`).join(',');
    root.innerHTML = `
      <h2>🎁 Belohnungen</h2>
      ${ls.clockOk ? '' : '<p class="bad">⏰ Die Systemuhr steht vor deinem letzten Besuch. Login-Belohnungen und Glücksrad sind gesperrt, bis die Uhr wieder stimmt.</p>'}
      <h3>Täglicher Login <small>Serie: ${streak} Tag${streak === 1 ? '' : 'e'} · gesamt ${save.daily.total}</small></h3>
      <div class="calendar">${CALENDAR.map((d, i) => {
        const state = i < doneUpTo ? 'got' : i === ls.index && ls.ready ? 'today' : '';
        return `<div class="cal-day ${state}"><b>Tag ${i + 1}</b><small>${esc(i === 6 && ls.jackpot ? 'Mythisches Ei (4-Wochen-Jackpot)!' : d.label)}</small>${state === 'got' ? '<span>✔</span>' : ''}</div>`;
      }).join('')}</div>
      <p class="small muted">Wer einen Tag auslässt, beginnt wieder bei Tag 1. Jede 4. volle Woche gibt es an Tag 7 ein mythisches Ei.</p>
      <button class="btn go" data-claim ${ls.ready ? '' : 'disabled'}>${ls.ready ? `Tag ${ls.index + 1} abholen` : 'Heute schon abgeholt'}</button>
      <h3>Glücksrad <small>${ws.free}/${WHEEL_FREE} gratis · ${ws.paid}/${WHEEL_PAID_MAX} für 🪙 ${WHEEL_COST}</small></h3>
      <div class="wheel-wrap">
        <div class="wheel-pin">▼</div>
        <div class="wheel" style="background:conic-gradient(${grad});transform:rotate(${this.angle}deg)">
          ${WHEEL.map((f, i) => `<span style="transform:rotate(${i * SEG + SEG / 2}deg)"><i>${esc(f.label)}</i></span>`).join('')}
        </div>
      </div>
      <button class="btn go" data-spin ${this.spinning || !ws.clockOk || (!ws.free && !ws.paid) ? 'disabled' : ''}>${ws.free ? 'Gratis drehen' : ws.paid ? `Drehen (🪙 ${WHEEL_COST})` : 'Morgen wieder'}</button>
      <p class="small muted">Gewinne: ${WHEEL.map((f) => `${esc(f.label)}${f.rare ? ' ⭐' : ''}`).join(' · ')}. Kristalle und Eier bleiben selten, damit sich Kackcoins nicht endlos in Premium umwandeln lassen.</p>`;

    root.onclick = (e) => {
      if (e.target.closest('[data-claim]')) {
        const r = claimLogin(save);
        if (r.error) { this.game.audio.play('deny'); this.lui.ui.toast(esc(r.error)); return; }
        this.game.audio.play(r.jackpot ? 'fusionLegendary' : 'rareBuy');
        if (r.jackpot) this.lui.ui.bigText('JACKPOT!', 'gold');
        this.lui.ui.toast(`🎁 Tag ${r.day}: ${r.text}`);
        this.game.persist();
        this.lui.refresh();
        return;
      }
      if (e.target.closest('[data-spin]') && !this.spinning) {
        const r = spinWheel(save);
        if (r.error) { this.game.audio.play('deny'); this.lui.ui.toast(esc(r.error)); return; }
        this.game.persist(); // reward is stored before the animation, so a reload can't re-roll
        this.spinning = true;
        this.game.audio.play('click');
        // the pin sits on top (0°): rotate so the middle of the won segment ends there, plus 5 full turns
        const target = 360 - (r.index * SEG + SEG / 2);
        this.angle += 1800 + ((target - this.angle) % 360 + 360) % 360;
        const wheel = root.querySelector('.wheel');
        wheel.classList.add('spin');
        wheel.style.transform = `rotate(${this.angle}deg)`;
        root.querySelector('[data-spin]').disabled = true;
        setTimeout(() => {
          this.spinning = false;
          if (r.field.rare) {
            this.game.audio.play('fusionLegendary');
            this.lui.ui.flash(r.field.color, 0.6);
            this.lui.ui.bigText(r.field.id === 'jackpot' ? 'JACKPOT!' : 'SELTENER GEWINN!', 'gold');
          } else this.game.audio.play('coin');
          this.lui.ui.toast(`🎡 ${r.text}`);
          if (this.lui.tab === 'belohnungen') this.lui.refresh(); else this.lui.refreshTop();
        }, 4200);
      }
    };
  }
}
