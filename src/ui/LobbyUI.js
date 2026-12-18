// Lobby overlay: top bar, tab navigation and the active panel.
import { el, esc } from './dom.js';
import { HumanCustomizer } from '../lobby/HumanCustomizer.js';
import { FeedPanel } from './FeedPanel.js';
import { InventoryUI } from './InventoryUI.js';
import { KackdexUI } from './KackdexUI.js';
import { CollectionUI } from './CollectionUI.js';
import { EvolutionUI } from './EvolutionUI.js';
import { UpgradesUI, AchievementsUI, OptionsUI } from './MiscPanels.js';
import { displayName } from '../creatures/Creature.js';
import { CURRENCY } from '../systems/ProgressionSystem.js';

const TABS = [
  ['mensch', 'Mensch', '🧍'],
  ['fuettern', 'Füttern', '🍽️'],
  ['inventar', 'Inventar', '🎒'],
  ['kackdex', 'Kackdex', '📖'],
  ['kollektion', 'Kollektion', '💩'],
  ['labor', 'Labor', '🧪'],
  ['upgrades', 'Upgrades', '⬆️'],
  ['erfolge', 'Erfolge', '🏆'],
  ['optionen', 'Optionen', '⚙️'],
];

export class LobbyUI {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.tab = 'mensch';
    this.feed = []; // selected food ids for production
    this.labUid = null;
    this.el = el(`
      <div class="lobby hidden">
        <div class="topbar">
          <div class="brand">💩 KACKROYALE</div>
          <div class="cur" title="${CURRENCY.name}">${CURRENCY.icon} <b data-l="cur">0</b></div>
          <div class="active" data-l="active"></div>
          <button class="btn go" data-l="arena">⚔ ARENA</button>
          <button class="btn small" data-l="menu">Menü</button>
        </div>
        <nav class="tabs">${TABS.map(([id, label, icon]) => `<button class="tab" data-tab="${id}"><span>${icon}</span>${label}</button>`).join('')}</nav>
        <section class="panel side"></section>
      </div>`);
    ui.root.appendChild(this.el);
    this.side = this.el.querySelector('.side');
    this.panels = {
      mensch: new HumanCustomizer(this),
      fuettern: new FeedPanel(this),
      inventar: new InventoryUI(this),
      kackdex: new KackdexUI(this),
      kollektion: new CollectionUI(this),
      labor: new EvolutionUI(this),
      upgrades: new UpgradesUI(this),
      erfolge: new AchievementsUI(this),
      optionen: new OptionsUI(this),
    };
    this.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { this.game.audio.play('click'); this.open(t.dataset.tab); return; }
      const l = e.target.closest('[data-l]')?.dataset.l;
      if (l === 'arena') {
        const uid = this.game.save.activeCreature;
        if (uid == null) {
          this.game.audio.play('deny');
          this.ui.toast('Du hast noch keine Kackwurst. Ab zum <b>Füttern</b>!');
          this.open('fuettern');
          return;
        }
        this.game.audio.play('click');
        this.game.startArena(uid);
      }
      if (l === 'menu') { this.game.audio.play('click'); this.game.goMenu(); }
    });
  }

  open(tab) {
    if (!this.panels[tab]) tab = 'mensch';
    if (this.game.lobby.busy) return;
    this.tab = tab;
    for (const b of this.el.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    const panel = this.panels[tab];
    this.game.lobby.setPreset(panel.preset || 'human');
    // only the lab shows creatures on the pedestals
    if (tab !== 'labor') {
      this.game.lobby.setLabCreature(null);
      this.game.lobby.setPreview(null);
    }
    this.refresh();
  }

  refresh() {
    const s = this.game.save;
    this.el.querySelector('[data-l="cur"]').textContent = s.currency;
    const c = s.creatures.find((x) => x.uid === s.activeCreature);
    this.el.querySelector('[data-l="active"]').innerHTML = c ? `Aktiv: <b>${esc(displayName(c))}</b> Lv ${c.level}` : '<i>Keine Kackwurst</i>';
    const scroll = this.side.scrollTop;
    this.side.innerHTML = '';
    this.side.onclick = this.side.onchange = this.side.oninput = null;
    this.panels[this.tab].render(this.side);
    this.side.scrollTop = scroll;
    this.ui.thumbs.fill(this.side);
  }
}
