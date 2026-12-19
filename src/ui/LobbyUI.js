// Lobby overlay: top bar (currencies, level, progress, active creature), tab navigation, the active panel
// and the arena biome picker.
import { el, esc } from './dom.js';
import { HumanCustomizer } from '../lobby/HumanCustomizer.js';
import { FeedPanel } from './FeedPanel.js';
import { InventoryUI } from './InventoryUI.js';
import { KackdexUI } from './KackdexUI.js';
import { CollectionUI } from './CollectionUI.js';
import { EvolutionUI } from './EvolutionUI.js';
import { UpgradesUI, AchievementsUI, OptionsUI, QuestsUI } from './MiscPanels.js';
import { ShopUI } from '../shop/ShopUI.js';
import { FusionUI } from '../fusion/FusionUI.js';
import { displayName } from '../creatures/Creature.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { dexProgress } from '../creatures/Kackdex.js';
import { CURRENCY, CRYSTALS, playerXpFor } from '../systems/ProgressionSystem.js';
import { claimableCount } from '../progression/DailyQuestSystem.js';
import { BIOMES, BIOME_ORDER } from '../arena/ArenaBiomeDatabase.js';
import { freeRewardReady } from '../shop/Shop.js';
import { teamOf, setTeamSlot } from '../progression/TeamSystem.js';
import { inTraining, isDone } from '../progression/TrainingSystem.js';
import { incubating } from '../progression/EggSystem.js';
import { loginState, wheelState } from '../progression/DailyRewards.js';
import { TrainingUI } from './TrainingUI.js';
import { HatcheryUI } from './HatcheryUI.js';
import { RewardsUI } from './RewardsUI.js';
import { SkillTreeUI } from './SkillTreeUI.js';
import { BaseUI } from './BaseUI.js';
import { ProfileUI } from './ProfileUI.js';
import { machineStored, labReady } from '../progression/BaseSystem.js';
import { DungeonUI, RaidUI } from './ModesUI.js';
import { pointsFree } from '../creatures/SkillTree.js';
import { dailyChallenge } from '../progression/DungeonSystem.js';
import { currentStep, skipTutorial, TUTORIAL_STEPS } from '../progression/TutorialSystem.js';
import { creatureElements, teamSynergies, advantageVs, BIOME_ELEMENT, elIcon, elName } from '../creatures/ElementSystem.js';

// [panel id, label, area style]
const TABS = [
  ['mensch', 'Aussehen', 'custom'],
  ['basis', 'Basis', 'misc'],
  ['fuettern', 'Füttern', 'custom'],
  ['shop', 'Shop', 'shop'],
  ['inventar', 'Inventar', 'inv'],
  ['kackdex', 'Arten', 'dex'],
  ['kollektion', 'Meine Kreaturen', 'dex'],
  ['fusion', 'Fusionslabor', 'fusion'],
  ['labor', 'Evolution', 'evo'],
  ['faehigkeiten', 'Fähigkeiten', 'evo'],
  ['arena', 'Arena', 'misc'],
  ['training', 'Training', 'evo'],
  ['dungeon', 'Dungeon', 'misc'],
  ['raid', 'Boss-Raid', 'misc'],
  ['brut', 'Brutstation', 'misc'],
  ['belohnungen', 'Tägliche Belohnung', 'misc'],
  ['aufgaben', 'Aufgaben', 'quests'],
  ['profil', 'Profil', 'misc'],
  ['erfolge', 'Erfolge', 'misc'],
  ['upgrades', 'Upgrades', 'misc'],
  ['optionen', 'Optionen', 'misc'],
];
// left navigation: [label, panel ids]; groups with several panels get sub-tabs at the top of the side panel
const NAV = [
  ['Mensch', ['fuettern', 'mensch']], ['Basis', ['basis', 'brut']], ['Shop', ['shop', 'upgrades']], ['Inventar', ['inventar']],
  ['Kackdex', ['kackdex', 'kollektion']], ['Labor', ['fusion', 'labor', 'faehigkeiten']], ['Kämpfen', ['arena', 'training', 'dungeon', 'raid']],
  ['Belohnungen', ['belohnungen', 'aufgaben']], ['Profil', ['profil', 'erfolge']], ['Optionen', ['optionen']],
];
const groupOf = (tab) => NAV.find((g) => g[1].includes(tab));

// "Kämpfen → Arena": the biome picker as a panel (the ARENA button in the top bar opens the same list as a window)
class ArenaPanel {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'collection';
  }

  render(root) {
    const uid = this.game.save.activeCreature;
    if (uid == null) {
      root.innerHTML = '<h2>Arena</h2><p class="muted">Du hast noch keine Kackwurst. Produziere zuerst eine!</p><button class="btn go" data-go="fuettern">Zum Füttern</button>';
    } else {
      const { teamHtml, cards } = this.lui.arenaHtml(uid);
      root.innerHTML = `<h2>Arena</h2>${teamHtml}<div class="biomes">${cards}</div>`;
    }
    root.onclick = (e) => {
      if (e.target.closest('[data-go]')) { this.lui.open('fuettern'); return; }
      const a = e.target.closest('[data-m]')?.dataset.m;
      if (a?.startsWith('b:')) { this.game.audio.play('click'); this.game.startArena(uid, a.slice(2)); }
    };
  }
}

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
          <div class="brand">KACKROYALE</div>
          <div class="cur" title="${CURRENCY.name}">${CURRENCY.icon} <b data-l="cur">0</b></div>
          <div class="cur crys" title="${CRYSTALS.name}">${CRYSTALS.icon} <b data-l="crys">0</b></div>
          <div class="plvl" title="Spielerlevel"><b data-l="plvl">Lv 1</b><div class="sbar"><i data-l="pxp"></i></div></div>
          <div class="ptitle" data-l="ptitle"></div>
          <div class="dexp" title="Kackdex-Fortschritt">📖 <b data-l="dex">0%</b></div>
          <div class="active" data-l="active"></div>
          <button class="btn go" data-l="arena">⚔ ARENA</button>
          <button class="btn small" data-l="menu">Menü</button>
        </div>
        <nav class="tabs">${NAV.map(([label, ids], i) => `<button class="tab" data-tab="${ids[0]}" data-nav="${i}">${label}<i class="badge hidden" data-badge="n${i}"></i></button>`).join('')}</nav>
        <div class="tutbox hidden" data-l="tut"></div>
        <section class="panel side"><nav class="subtabs hidden"></nav><div class="pbody"></div></section>
      </div>`);
    ui.root.appendChild(this.el);
    this.side = this.el.querySelector('.side');
    this.subEl = this.el.querySelector('.subtabs');
    this.body = this.el.querySelector('.pbody');
    this.panels = {
      arena: new ArenaPanel(this),
      mensch: new HumanCustomizer(this),
      fuettern: new FeedPanel(this),
      shop: new ShopUI(this),
      inventar: new InventoryUI(this),
      kackdex: new KackdexUI(this),
      kollektion: new CollectionUI(this),
      fusion: new FusionUI(this),
      labor: new EvolutionUI(this),
      training: new TrainingUI(this),
      faehigkeiten: new SkillTreeUI(this),
      basis: new BaseUI(this),
      profil: new ProfileUI(this),
      dungeon: new DungeonUI(this),
      raid: new RaidUI(this),
      brut: new HatcheryUI(this),
      belohnungen: new RewardsUI(this),
      aufgaben: new QuestsUI(this),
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
        this.pickArena(uid);
      }
      if (l === 'menu') { this.game.audio.play('click'); this.game.goMenu(); }
      const tut = e.target.closest('[data-tut]')?.dataset.tut;
      if (tut === 'skip') {
        this.ui.confirm('Tutorial überspringen? Du kannst es jederzeit unter Optionen neu starten.', 'Überspringen', () => {
          skipTutorial(this.game.save);
          this.game.persist();
          this.refreshTop();
        });
      } else if (tut === 'go') {
        const st = currentStep(this.game.save);
        this.game.audio.play('click');
        if (st?.tab) this.open(st.tab);
        else if (st?.id === 'arena') this.el.querySelector('[data-l="arena"]').click();
      }
    });
  }

  // team summary + biome cards, used by the ARENA window and the "Kämpfen → Arena" panel
  arenaHtml(uid) {
    const ar = this.game.save.arena;
    const save = this.game.save;
    if (teamOf(save)[0]?.uid !== uid) setTeamSlot(save, 0, uid);
    const team = teamOf(save);
    const syn = teamSynergies(team);
    // element advantage of each team member against the biome's enemy element
    const adv = (id) => {
      const el = BIOME_ELEMENT[id];
      const rows = advantageVs(team, el);
      const best = Math.max(...rows.map((r) => r.mult));
      const worst = Math.max(...rows.map((r) => r.def));
      return `Gegner-Element ${elIcon(el)} ${elName(el)} · ${best > 1 ? '<b class="good">Team im Vorteil</b>' : worst > 1 ? '<b class="bad">Team im Nachteil</b>' : 'neutral'}`;
    };
    const teamHtml = `<div class="pick-team">${team.map((c, i) => `<span class="${i === 0 ? 'lead' : ''}">${i === 0 ? '★ ' : ''}${esc(displayName(c))} <small>Lv ${c.level} ${creatureElements(c).map(elIcon).join('')}${inTraining(save, c.uid) ? ' · 🏋️ trainiert (bleibt da)' : ''}</small></span>`).join('')}</div>
      <div class="small">${syn.list.length ? syn.list.map((s) => `${s.icon} <b>${esc(s.name)}</b>: ${esc(s.desc)}`).join('<br>') : 'Keine Team-Synergie aktiv.'}</div>
      <div class="small muted">Im Kampf mit 1 / 2 / 3 wechseln (8 s Abklingzeit). Gefallene Kreaturen bleiben bis zum Ende des Kampfs draußen.</div>`;
    const cards = BIOME_ORDER.map((id) => {
      const b = BIOMES[id];
      const open = ar.unlocked.includes(id);
      const prev = BIOMES[BIOME_ORDER[BIOME_ORDER.indexOf(id) - 1]];
      return `<button class="biome ${open ? '' : 'locked'} ${ar.selected === id ? 'sel' : ''}" data-m="${open ? `b:${id}` : 'none'}" style="--acc:${b.accent};--sky:${b.sky}" ${open ? '' : 'disabled'}>
        <b>${b.icon} ${esc(b.name)}</b>
        <small>${esc(b.desc)}</small>
        <span class="small">${adv(id)}</span>
        <span class="small">${open ? `${ar.completed[id] ? '🏆 abgeschlossen · ' : ''}Rekord ${ar.best[id] || 0} Punkte · Welle ${ar.waveBest?.[id] || 0} · Beute ×${b.reward}` : `🔒 Besiege zuerst den Boss in ${esc(prev?.name || '')}`}</span>
      </button>`;
    }).join('');
    return { teamHtml, cards };
  }

  // biome selection before a run
  pickArena(uid) {
    const { teamHtml, cards } = this.arenaHtml(uid);
    this.ui.modal(`<h3>Arena wählen</h3>${teamHtml}<div class="biomes">${cards}</div><div class="row end"><button class="btn" data-m="cancel">Abbrechen</button></div>`, (a) => {
      if (!a?.startsWith('b:')) return a === 'none';
      this.game.startArena(uid, a.slice(2));
      return false;
    });
  }

  open(tab) {
    if (!this.panels[tab]) tab = 'mensch';
    if (this.game.lobby.busy) return;
    this.tab = tab;
    const grp = groupOf(tab);
    for (const b of this.el.querySelectorAll('.tabs [data-tab]')) b.classList.toggle('on', NAV[b.dataset.nav] === grp);
    this.el.dataset.area = TABS.find((t) => t[0] === tab)[2];
    const panel = this.panels[tab];
    this.game.lobby.setPreset(panel.preset || 'human');
    // only the two labs show creatures on the pedestals
    this.game.lobby.trainingAnim = null;
    if (tab !== 'labor' && tab !== 'fusion' && tab !== 'training' && tab !== 'faehigkeiten') {
      this.game.lobby.setLabCreature(null);
      this.game.lobby.setPreview(null);
    }
    if (tab !== 'fusion') this.game.lobby.clearFusionModel();
    panel.onOpen?.();
    this.game.tutorialFlag(`tab_${tab}`);
    this.refresh();
  }

  refreshTop() {
    const s = this.game.save;
    const q = (k) => this.el.querySelector(`[data-l="${k}"]`);
    q('cur').textContent = s.currency;
    q('crys').textContent = s.crystals;
    q('plvl').textContent = `${s.prestige ? `${'★'.repeat(Math.min(5, s.prestige))} ` : ''}Lv ${s.player.level}`;
    q('ptitle').textContent = s.mastery.title || '';
    q('pxp').style.width = `${Math.min(100, (s.player.xp / playerXpFor(s.player.level)) * 100)}%`;
    q('dex').textContent = `${dexProgress(s).percent}%`;
    const c = s.creatures.find((x) => x.uid === s.activeCreature);
    q('active').innerHTML = c
      ? `Aktiv: <b>${esc(displayName(c))}</b> Lv ${c.level} ${c.mutations.map((m) => `<span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}</span>`).join('')}`
      : '<i>Keine Kackwurst</i>';
    const now = Date.now();
    const badges = {
      aufgaben: claimableCount(s),
      shop: freeRewardReady(s) ? '!' : 0,
      training: s.training.slots.filter((t) => isDone(t, now)).length,
      brut: incubating(s).filter((e) => now >= e.end).length,
      basis: machineStored(s, now) >= 50 || labReady(s, now) ? '!' : 0,
      faehigkeiten: s.creatures.filter((c) => pointsFree(c) > 0).length,
      dungeon: s.dungeon.dailyDone !== dailyChallenge(now).key && s.dungeon.unlocked.includes('normal') ? '!' : 0,
      belohnungen: (loginState(s, now).ready ? 1 : 0) + wheelState(s, now).free,
    };
    const st = currentStep(s);
    const tb = q('tut');
    tb.classList.toggle('hidden', !st);
    if (st) tb.innerHTML = `<b>🎓 Tutorial ${TUTORIAL_STEPS.indexOf(st) + 1}/${TUTORIAL_STEPS.length}: ${esc(st.title)}</b> <span>${esc(st.text)}</span>
      <button class="btn small go" data-tut="go">Hingehen</button><button class="btn small" data-tut="skip">Überspringen</button>`;
    // a group shows the sum of its panels' badges ('!' counts as 1)
    NAV.forEach(([, ids], i) => {
      const vals = ids.map((id) => badges[id]).filter(Boolean);
      badges[`n${i}`] = vals.length === 1 ? vals[0] : vals.reduce((a, v) => a + (typeof v === 'number' ? v : 1), 0);
    });
    for (const b of this.el.querySelectorAll('[data-badge]')) {
      const n = badges[b.dataset.badge];
      b.classList.toggle('hidden', !n);
      b.textContent = n || '';
    }
  }

  refresh() {
    this.refreshTop();
    const scroll = this.side.scrollTop;
    const ids = groupOf(this.tab)[1];
    this.subEl.classList.toggle('hidden', ids.length < 2);
    this.subEl.innerHTML = ids.length < 2 ? '' : ids.map((id) => `<button class="subtab ${id === this.tab ? 'on' : ''}" data-tab="${id}">${TABS.find((t) => t[0] === id)[1]}<i class="badge hidden" data-badge="${id}"></i></button>`).join('');
    this.refreshTop(); // fills the sub-tab badges that were just created
    this.body.innerHTML = '';
    this.body.onclick = this.body.onchange = this.body.oninput = null;
    this.panels[this.tab].render(this.body);
    this.side.scrollTop = scroll;
    this.ui.thumbs.fill(this.side);
  }
}
