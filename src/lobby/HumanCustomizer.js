// Panel: customize the human. Every change rebuilds the 3D model and is saved.
import { HUMAN_OPTIONS, HUMAN_COLORS, HUMAN_SLIDERS } from './HumanModel.js';
import { DEFAULT_HUMAN } from '../systems/SaveSystem.js';
import { esc } from '../ui/dom.js';

export class HumanCustomizer {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'human';
  }

  apply() {
    this.game.lobby.setHuman(this.game.save.human);
    this.game.persistSoon();
  }

  render(root) {
    const h = this.game.save.human;
    root.innerHTML = `
      <h2>Dein Mensch</h2>
      <p class="muted">Je hässlicher, desto besser. Alle Änderungen werden sofort gespeichert.</p>
      <label class="field"><span>Name</span><input type="text" maxlength="20" data-name value="${esc(h.name)}"></label>
      ${Object.entries(HUMAN_OPTIONS).map(([key, def]) => `
        <div class="cycler" data-key="${key}">
          <span class="lbl">${def.label}</span>
          <button class="btn small" data-step="-1">◀</button>
          <b>${esc(def.options[h[key]] || h[key])}</b>
          <button class="btn small" data-step="1">▶</button>
        </div>`).join('')}
      ${Object.entries(HUMAN_SLIDERS).map(([key, d]) => `
        <label class="field"><span>${d.label}</span><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${h[key]}" data-slider="${key}"></label>`).join('')}
      <div class="colors">${Object.entries(HUMAN_COLORS).map(([key, label]) => `
        <label class="color"><input type="color" value="${h[key]}" data-color="${key}"><span>${label}</span></label>`).join('')}</div>
      <div class="row">
        <button class="btn" data-act="random">🎲 Zufall</button>
        <button class="btn" data-act="reset">Zurücksetzen</button>
      </div>`;

    root.querySelector('[data-name]').addEventListener('input', (e) => {
      h.name = e.target.value.slice(0, 20) || 'Horst';
      this.game.persistSoon();
    });
    root.querySelectorAll('[data-slider]').forEach((inp) => inp.addEventListener('input', () => {
      h[inp.dataset.slider] = parseFloat(inp.value);
      this.apply();
    }));
    root.querySelectorAll('[data-color]').forEach((inp) => inp.addEventListener('input', () => {
      h[inp.dataset.color] = inp.value;
      this.apply();
    }));
    root.querySelectorAll('.cycler').forEach((row) => row.addEventListener('click', (e) => {
      const b = e.target.closest('[data-step]');
      if (!b) return;
      const key = row.dataset.key;
      const keys = Object.keys(HUMAN_OPTIONS[key].options);
      const i = (keys.indexOf(h[key]) + Number(b.dataset.step) + keys.length) % keys.length;
      h[key] = keys[i];
      row.querySelector('b').textContent = HUMAN_OPTIONS[key].options[h[key]];
      this.game.audio.play('click');
      this.apply();
    }));
    root.querySelector('[data-act="random"]').addEventListener('click', () => {
      for (const [key, def] of Object.entries(HUMAN_OPTIONS)) {
        const keys = Object.keys(def.options);
        h[key] = keys[Math.floor(Math.random() * keys.length)];
      }
      for (const [key, d] of Object.entries(HUMAN_SLIDERS)) h[key] = +(d.min + Math.random() * (d.max - d.min)).toFixed(2);
      for (const key of Object.keys(HUMAN_COLORS)) h[key] = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
      h.skinColor = ['#f0b48c', '#c8865a', '#8a5a3a', '#f8d0b0', '#a8c87a', '#e89aa0'][Math.floor(Math.random() * 6)];
      this.game.audio.play('fart', { power: 0.5 });
      this.apply();
      this.lui.refresh();
    });
    root.querySelector('[data-act="reset"]').addEventListener('click', () => {
      Object.assign(h, DEFAULT_HUMAN);
      this.game.audio.play('click');
      this.apply();
      this.lui.refresh();
    });
  }
}
