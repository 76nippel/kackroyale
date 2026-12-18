// Panel: skill tree of one creature. Learn nodes with points, equip the active skill (Q), use Entwicklungs-Kerne, reset.
import { skillTree, pointsTotal, pointsFree, canLearn, learn, resetSkills } from '../creatures/SkillTree.js';
import { displayName } from '../creatures/Creature.js';
import { Inventory } from '../inventory/Inventory.js';
import { esc } from './dom.js';

export const RESET_COST = 250;
const BRANCHES = ['Kraft', 'Zähigkeit', 'Tempo', 'Element', 'Mutation', 'Seltenheit'];

export class SkillTreeUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'lab';
    this.uid = null;
  }

  render(root) {
    const save = this.game.save;
    if (!save.creatures.some((c) => c.uid === this.uid)) this.uid = save.activeCreature ?? save.creatures[0]?.uid ?? null;
    const c = save.creatures.find((x) => x.uid === this.uid);
    if (!c) { root.innerHTML = '<h2>🌟 Fähigkeiten</h2><p class="muted">Du hast noch keine Kreatur.</p>'; return; }
    if (this.game.lobby.labCreature?.uid !== c.uid) { this.game.lobby.setPreview(null); this.game.lobby.setLabCreature(c); }
    const inv = new Inventory(save);
    const tree = skillTree(c);
    const have = new Set(c.skills || []);
    const free = pointsFree(c);
    root.innerHTML = `
      <h2>🌟 Fähigkeiten</h2>
      <label class="small">Kreatur <select class="mini" data-sel>${save.creatures.map((x) => `<option value="${x.uid}" ${x.uid === c.uid ? 'selected' : ''}>${esc(displayName(x))} (Lv ${x.level}, ${pointsFree(x)} frei)</option>`).join('')}</select></label>
      <p class="small">Punkte: <b>${free}</b> frei von ${pointsTotal(c)} (1 pro 3 Level${c.devPoints ? ` + ${c.devPoints} aus Entwicklungs-Kernen` : ''}). Aktive Fähigkeit im Kampf mit <b>Q</b>.</p>
      <div class="row">
        <button class="btn small" data-core ${inv.count('entwicklungskern') ? '' : 'disabled'}>🌟 Entwicklungs-Kern einsetzen (${inv.count('entwicklungskern')})</button>
        <button class="btn small danger" data-reset ${have.size ? '' : 'disabled'}>Zurücksetzen (🪙 ${RESET_COST})</button>
      </div>
      ${BRANCHES.map((b) => {
        const nodes = tree.filter((n) => n.branch === b);
        if (!nodes.length) return '';
        return `<h3>${b}</h3><div class="skill-row">${nodes.map((n) => {
          const got = have.has(n.id);
          const err = got ? null : canLearn(c, n.id);
          const eq = n.type === 'active' && c.activeSkill === n.id;
          return `<div class="skill ${got ? 'got' : err ? 'locked' : 'can'} ${eq ? 'eq' : ''}">
            <b>${n.icon} ${esc(n.name)}</b><small>${esc(n.desc)}</small>
            <span class="small">${n.type === 'active' ? '⚡ Aktiv · ' : ''}${n.cost} Pkt${n.minLevel ? ` · ab Lv ${n.minLevel}` : ''}</span>
            ${got ? (n.type === 'active' ? (eq ? '<span class="tag active">Auf Q</span>' : `<button class="btn small" data-equip="${n.id}">Auf Q legen</button>`) : '<span class="tag">✔ gelernt</span>')
              : `<button class="btn small go" data-learn="${n.id}" ${err ? `disabled title="${esc(err)}"` : ''}>${err ? esc(err) : 'Lernen'}</button>`}
          </div>`;
        }).join('')}</div>`;
      }).join('')}
      <p class="small muted">Elementarschläge gibt es für jedes Element der Kreatur, Mutationsangriffe für jede Mutation, Kombi-Angriffe nur bei einer Mutationskombination. Ab Episch kommen Seltenheits-Fähigkeiten dazu.</p>`;

    root.onchange = (e) => { if (e.target.dataset.sel != null) { this.uid = Number(e.target.value); this.lui.refresh(); } };
    root.onclick = (e) => {
      const t = e.target;
      const l = t.closest('[data-learn]');
      if (l) {
        const err = learn(c, l.dataset.learn);
        if (err) { this.game.audio.play('deny'); this.lui.ui.toast(esc(err)); return; }
        this.game.audio.play('levelup');
        this.game.lobby.labBurst(['#ffd23f', '#ffffff', '#c46bff']);
        save.stats.skillsLearned = (save.stats.skillsLearned || 0) + 1;
        this.game.persist();
        this.lui.refresh();
        return;
      }
      const q = t.closest('[data-equip]');
      if (q) { c.activeSkill = q.dataset.equip; this.game.audio.play('click'); this.game.persist(); this.lui.refresh(); return; }
      if (t.closest('[data-core]')) {
        if (!inv.remove('entwicklungskern', 1)) { this.game.audio.play('deny'); return; }
        c.devPoints = (c.devPoints || 0) + 1;
        this.game.audio.play('special');
        this.game.lobby.labBurst(['#ffd23f', '#fff3a0']);
        this.game.persist();
        this.lui.refresh();
        return;
      }
      if (t.closest('[data-reset]')) {
        this.lui.ui.confirm(`Alle Fähigkeiten von ${esc(displayName(c))} zurücksetzen? Alle Punkte kommen zurück. Kosten: ${RESET_COST} Kackcoins.`, 'Zurücksetzen', () => {
          if (save.currency < RESET_COST) { this.game.audio.play('deny'); this.lui.ui.toast('Nicht genug Kackcoins.'); return; }
          save.currency -= RESET_COST;
          resetSkills(c);
          this.game.persist();
          this.lui.refresh();
        });
      }
    };
  }
}
