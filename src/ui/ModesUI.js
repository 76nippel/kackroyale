// Panels: dungeon (difficulty, biome, daily/weekly challenge, rules, records) and boss raid (boss, difficulty, best times).
import { DUNGEON_DIFFS, DIFF_ORDER, DEATH_RULE, dailyChallenge, weeklyChallenge, getModifier } from '../progression/DungeonSystem.js';
import { RAID_BOSSES, RAID_DIFFS, RAID_DIFF_ORDER, RAID_MIN_LEVEL, raidUnlocked } from '../progression/RaidSystem.js';
import { DungeonMode, RaidMode } from '../modes/ArenaModes.js';
import { BIOMES, BIOME_ORDER } from '../arena/ArenaBiomeDatabase.js';
import { BOSS_TYPES } from '../game/Enemy.js';
import { SKINS } from '../creatures/Cosmetics.js';
import { teamOf } from '../progression/TeamSystem.js';
import { inTraining } from '../progression/TrainingSystem.js';
import { displayName } from '../creatures/Creature.js';
import { rewardLabel } from '../systems/ProgressionSystem.js';
import { esc } from './dom.js';

function teamLine(save) {
  const team = teamOf(save);
  if (!team.length) return '<p class="bad">Kein Team. Wähle im Kackdex deine Kreaturen.</p>';
  return `<div class="pick-team">${team.map((c, i) => `<span class="${i === 0 ? 'lead' : ''}">${i === 0 ? '★ ' : ''}${esc(displayName(c))} <small>Lv ${c.level}${inTraining(save, c.uid) ? ' · 🏋️ im Training' : ''}</small></span>`).join('')}</div>`;
}

// start helper shared by both panels
function launch(lui, mode, biome) {
  const save = lui.game.save;
  const lead = teamOf(save)[0];
  if (!lead) { lui.game.audio.play('deny'); lui.ui.toast('Du brauchst zuerst eine Kreatur.'); return; }
  lui.game.audio.play('click');
  lui.game.startArena(lead.uid, biome, mode);
}

export class DungeonUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'human';
    this.diff = 'leicht';
    this.biome = 'kloake';
  }

  render(root) {
    const save = this.game.save;
    const d = save.dungeon;
    if (!d.unlocked.includes(this.diff)) this.diff = 'leicht';
    const daily = dailyChallenge();
    const weekly = weeklyChallenge();
    const chal = (c, done) => {
      const mod = getModifier(c.mod);
      const ok = d.unlocked.includes(c.diff);
      return `<div class="challenge ${done ? 'got' : ''}"><b>${c.kind === 'daily' ? '📅 Tages' : '🗓️ Wochen'}-Herausforderung</b>
        <small>${BIOMES[c.biome].icon} ${esc(BIOMES[c.biome].name)} · ${DUNGEON_DIFFS[c.diff].name} · ${mod.name}: ${esc(mod.desc)}</small>
        <small>Belohnung: ${esc(rewardLabel(c.reward))}</small>
        ${done ? '<span class="tag active">✔ erledigt</span>' : `<button class="btn small go" data-chal="${c.kind}" ${ok ? '' : `disabled title="Stufe ${DUNGEON_DIFFS[c.diff].name} noch gesperrt"`}>${ok ? 'Starten' : `🔒 ${DUNGEON_DIFFS[c.diff].name} nötig`}</button>`}</div>`;
    };
    root.innerHTML = `
      <h2>🕳️ Dungeon</h2>
      <p class="small muted">Zufällig zusammengestellte Räume tief unter der Kanalisation: Kampf, Fallen, Elite-Wachen, Schatzkammern und Ereignisse. Nach jedem Raum öffnest du eine Truhe und entscheidest: tiefer hinab oder Beute sichern. Am Ende wartet ein Boss.</p>
      ${teamLine(save)}
      <h3>Schwierigkeit</h3>
      <div class="modes">${DIFF_ORDER.map((k) => {
        const D = DUNGEON_DIFFS[k];
        const open = d.unlocked.includes(k);
        return `<button class="btn small ${k === this.diff ? 'on' : ''}" data-diff="${k}" ${open ? '' : 'disabled'}>${D.icon} ${D.name}: ${D.rooms} Räume · Gegner ×${D.hp} Leben · Beute ×${D.loot}${open ? ` · Rekord ${d.best[k] || 0} Räume · ${d.clears[k] || 0}× geschafft` : ' · 🔒 vorige Stufe schaffen'}</button>`;
      }).join('')}</div>
      <h3>Umgebung</h3>
      <div class="biomes small-biomes">${BIOME_ORDER.map((id) => {
        const b = BIOMES[id];
        const open = save.arena.unlocked.includes(id);
        return `<button class="biome ${open ? '' : 'locked'} ${this.biome === id ? 'sel' : ''}" data-biome="${id}" style="--acc:${b.accent};--sky:${b.sky}" ${open ? '' : 'disabled'}><b>${b.icon} ${esc(b.name)}</b><small>${open ? `${d.clears[id] || 0}× bezwungen` : '🔒 erst in der Arena freispielen'}</small></button>`;
      }).join('')}</div>
      <p class="small"><b>Regel bei Niederlage:</b> ${esc(DEATH_RULE)}</p>
      <button class="btn go big" data-start>⬇ Dungeon betreten</button>
      <h3>Herausforderungen</h3>
      ${chal(daily, d.dailyDone === daily.key)}${chal(weekly, d.weeklyDone === weekly.key)}
      <h3>Statistik</h3>
      <p class="small">${d.runs} Läufe · ${d.rooms} Räume · ${d.chests} Truhen · ${d.deaths} Niederlagen · ${Object.entries(d.clears).filter(([k]) => DUNGEON_DIFFS[k]).reduce((a, [, n]) => a + n, 0)} Dungeons bezwungen</p>`;

    root.onclick = (e) => {
      const t = e.target;
      const df = t.closest('[data-diff]');
      if (df) { this.diff = df.dataset.diff; this.game.audio.play('click'); this.lui.refresh(); return; }
      const bi = t.closest('[data-biome]');
      if (bi) { this.biome = bi.dataset.biome; this.game.audio.play('click'); this.lui.refresh(); return; }
      if (t.closest('[data-start]')) { launch(this.lui, new DungeonMode({ diff: this.diff, biome: this.biome }), this.biome); return; }
      const ch = t.closest('[data-chal]');
      if (ch) {
        const c = ch.dataset.chal === 'daily' ? daily : weekly;
        launch(this.lui, new DungeonMode({ diff: c.diff, biome: c.biome, challenge: c }), c.biome);
      }
    };
  }
}

export class RaidUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'human';
    this.boss = RAID_BOSSES[0].id;
    this.diff = 'normal';
  }

  render(root) {
    const save = this.game.save;
    const r = save.raid;
    const lvlOk = save.player.level >= RAID_MIN_LEVEL;
    if (!raidUnlocked(save, this.boss, this.diff)) this.diff = 'normal';
    const B = RAID_BOSSES.find((b) => b.id === this.boss);
    const key = (b, d) => `${b}:${d}`;
    root.innerHTML = `
      <h2>👑 Boss-Raid</h2>
      <p class="small muted">Ein Boss, volle Stärke, keine Wellen: zwei Kampfphasen, eigene Angriffsmuster mit roten Warnkreisen, Diener als Verstärkung. Schlag die Zielzeit für Bonus-Beute. Der erste Sieg auf Heroisch schaltet einen exklusiven Skin frei.</p>
      ${lvlOk ? '' : `<p class="bad">🔒 Ab Spielerlevel ${RAID_MIN_LEVEL} (du bist Level ${save.player.level}).</p>`}
      ${teamLine(save)}
      <h3>Boss</h3>
      <div class="raid-bosses">${RAID_BOSSES.filter((b) => !b.hidden || save.secrets.urkacker).map((b) => {
        const wins = RAID_DIFF_ORDER.reduce((a, d) => a + (r.wins[key(b.id, d)] || 0), 0);
        return `<button class="raid-boss ${b.id === this.boss ? 'on' : ''}" data-boss="${b.id}"><b>${esc(BOSS_TYPES[b.id]?.name || b.id)}</b><small>${BIOMES[b.biome].icon} ${esc(BIOMES[b.biome].name)} · ${wins} Siege</small></button>`;
      }).join('')}</div>
      <h3>Schwierigkeit</h3>
      <div class="modes">${RAID_DIFF_ORDER.map((d) => {
        const D = RAID_DIFFS[d];
        const open = raidUnlocked(save, this.boss, d);
        const best = r.best[key(this.boss, d)];
        return `<button class="btn small ${d === this.diff ? 'on' : ''}" data-rdiff="${d}" ${open ? '' : 'disabled'}>${D.icon} ${D.name}: Boss ×${D.hp} Leben · Ziel ${D.par} s · ${best ? `Bestzeit ${best} s` : 'noch kein Sieg'} · ${r.attempts[key(this.boss, d)] || 0} Versuche${open ? '' : ' · 🔒 vorige Stufe besiegen'}</button>`;
      }).join('')}</div>
      <p class="small">Belohnung: ${RAID_DIFFS[this.diff].egg === 'mythisch' ? 'Mythisches' : RAID_DIFFS[this.diff].egg === 'episch' ? 'Episches' : 'Seltenes'} Ei, Mutagen, Kackcoins${this.diff !== 'normal' ? ', Entwicklungs-Kern' : ''}, 💠 ${RAID_DIFFS[this.diff].crystals} (einmal pro Boss und Tag)${this.diff !== 'normal' ? ` · Erster Sieg: Skin „${esc(SKINS[B.skin].name)}“${save.cosmetics.skins.includes(B.skin) ? ' ✔' : ''}` : ''}</p>
      <button class="btn go big" data-raid ${lvlOk ? '' : 'disabled'}>👑 Raid starten</button>`;

    root.onclick = (e) => {
      const t = e.target;
      const b = t.closest('[data-boss]');
      if (b) { this.boss = b.dataset.boss; this.game.audio.play('click'); this.lui.refresh(); return; }
      const d = t.closest('[data-rdiff]');
      if (d) { this.diff = d.dataset.rdiff; this.game.audio.play('click'); this.lui.refresh(); return; }
      if (t.closest('[data-raid]') && lvlOk) launch(this.lui, new RaidMode({ boss: this.boss, diff: this.diff }), B.biome);
    };
  }
}
