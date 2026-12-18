// Special arena modes that plug into Arena through a few hooks:
// init, startWave (replaces waves), onClear (room cleared), onBossKilled, scale (enemy stats), update, result.
import { DUNGEON_DIFFS, ROOM_TYPES, DEATH_RULE, planRooms, enemyScale, dungeonBoss, roomEnemyCount, rollChest, mergeLoot, getModifier } from '../progression/DungeonSystem.js';
import { RAID_DIFFS } from '../progression/RaidSystem.js';
import { BOSS_TYPES } from '../game/Enemy.js';
import { rewardLabel } from '../systems/ProgressionSystem.js';
import { esc } from '../ui/dom.js';

export class DungeonMode {
  constructor({ diff, biome, challenge = null }) {
    this.kind = 'dungeon';
    this.diff = diff;
    this.biome = biome;
    this.challenge = challenge;
    this.mod = getModifier(challenge?.mod);
    this.rooms = planRooms(diff);
    this.room = -1;
    this.loot = { coins: 0, crystals: 0, items: {}, eggs: {} };
    this.chests = 0;
    this.cleared = 0;
    this.eliteChance = this.mod?.elite || 0;
  }

  init(a) {
    const D = DUNGEON_DIFFS[this.diff];
    a.hud.banner(`🕳️ DUNGEON · ${D.name}`, `${this.rooms.length} Räume${this.mod ? ` · ${this.mod.name}` : ''}. Nach jedem Raum: weiter oder Beute sichern.`);
    a.waveTimer = 4;
  }

  startWave(a) {
    this.room++;
    a.run.wave = this.room + 1;
    const type = this.rooms[this.room];
    const n = Math.round(roomEnemyCount(type, this.room, this.diff) * (this.mod?.count || 1));
    a.queue = [];
    for (let i = 0; i < n; i++) a.queue.push(a.randomEnemyType(this.room + 2));
    this.forceElite = type === 'elite';
    const T = ROOM_TYPES[type];
    a.hud.banner(`RAUM ${this.room + 1}/${this.rooms.length}: ${T.icon} ${T.name}`, T.desc);
    if (a.events.active) a.events.end();
    if (type === 'falle') { a.events.start('gefahrenzone'); a.later(6, () => !a.over && !a.events.active && a.events.start('meteore')); }
    if (type === 'event') a.events.start(a.events.pick());
    if (type === 'boss') a.openBossPortal(dungeonBoss(this.biome, this.diff));
    else a.audio.play('wave');
    a.waveState = 'fight';
    a.spawnTimer = type === 'boss' ? 3 : 0.5;
  }

  scale(a, e) {
    const s = enemyScale(this.diff, Math.max(0, this.room), e.isBoss);
    return { hp: s.hp * (this.mod?.hp || 1), dmg: s.dmg * (this.mod?.dmg || 1) };
  }

  onBossKilled(a) { this.bossDown = true; }

  onClear(a) {
    const last = this.room >= this.rooms.length - 1;
    const chest = rollChest(this.diff, this.room, Math.random, { boss: last, double: this.rooms[this.room] === 'schatz' });
    this.loot = mergeLoot(this.loot, chest);
    this.chests++;
    this.cleared = this.room + 1;
    a.player.heal(a.player.maxHp * 0.2);
    a.audio.play(last ? 'bossDefeated' : 'rareBuy');
    a.particles.emit(a.player.pos.clone().setY(1.5), { count: 80, color: ['#ffd23f', '#ffffff', '#c46bff'], speed: 7, up: 1, life: 1.2, size: 0.25 });
    a.hud.banner(last ? '👑 DUNGEON BEZWUNGEN!' : '📦 TRUHE GEÖFFNET!', rewardLabel(chest));
    if (last) { a.later(3, () => a.endRun('dungeon_clear')); return; }
    // pause and ask: go deeper or secure the loot
    a.paused = true;
    a.input.releaseLock();
    const next = ROOM_TYPES[this.rooms[this.room + 1]];
    a.game.ui.modal(`<h3>Raum ${this.room + 1} geschafft!</h3>
      <p>Truhe: <b>${esc(rewardLabel(chest))}</b></p>
      <p class="small">Bisher in Truhen: ${esc(rewardLabel(this.loot)) || 'nichts'}</p>
      <p class="small">Nächster Raum: ${next.icon} ${next.name} (Gegner stärker)${this.room + 2 === this.rooms.length ? ' · <b>BOSS</b>' : ''}</p>
      <p class="small muted">${esc(DEATH_RULE)}</p>
      <div class="row end"><button class="btn" data-m="sichern">💰 Beute sichern und raus</button><button class="btn go" data-m="weiter">⬇ Tiefer hinab</button></div>`, (act) => {
      if (act === 'sichern') a.endRun('secured');
      else if (act === 'weiter') {
        a.paused = false;
        a.wasLocked = false;
        a.input.requestLock();
        a.waveState = 'break';
        a.waveTimer = 3;
      } else return true; // only these two buttons close the box
      return false;
    });
  }

  result(a, reason) {
    return { kind: 'dungeon', diff: this.diff, biome: this.biome, rooms: this.cleared, cleared: reason === 'dungeon_clear', died: reason === 'death' || reason === 'quit', loot: this.loot, chests: this.chests, challenge: this.challenge };
  }
}

export class RaidMode {
  constructor({ boss, diff }) {
    this.kind = 'raid';
    this.boss = boss;
    this.diff = diff;
    this.D = RAID_DIFFS[diff];
    this.addTimer = this.D.adds;
  }

  init(a) {
    a.hud.banner(`👑 BOSS-RAID · ${this.D.name}`, `${BOSS_TYPES[this.boss]?.name || 'Boss'} · Zeit-Ziel ${this.D.par} s`);
    a.waveTimer = 3;
  }

  startWave(a) {
    a.run.wave = 1;
    a.queue = [];
    a.openBossPortal(this.boss);
    a.waveState = 'fight';
    this.started = a.run.startTime;
  }

  scale(a, e) {
    return e.isBoss ? { hp: this.D.hp, dmg: this.D.dmg } : { hp: 1 + this.D.hp * 0.25, dmg: this.D.dmg * 0.8 };
  }

  update(a, dt) {
    if (this.started == null || this.won) return;
    const t = Math.floor(a.run.startTime - this.started);
    a.hud.hint(`⏱️ ${t} s · Ziel ${this.D.par} s${t > this.D.par ? ' (verpasst)' : ''}`);
    // minions join regularly while the boss lives
    this.addTimer -= dt;
    if (this.addTimer <= 0 && a.boss) {
      this.addTimer = this.D.adds;
      for (let i = 0; i < 3; i++) a.spawnEnemy(a.randomEnemyType(4));
      a.hud.banner('VERSTÄRKUNG!', 'Der Boss ruft Diener herbei.');
    }
  }

  onBossKilled(a) {
    this.won = true;
    this.time = Math.round(a.run.startTime - this.started);
    a.hud.hint(`👑 Boss besiegt in ${this.time} s! Sammle die Beute ein…`);
    for (const e of a.enemies) if (!e.dead && !e.isBoss) a.combat.killEnemy(e, true);
    a.later(5, () => a.endRun('raid_win'));
  }

  onClear() {}

  result(a, reason) {
    return { kind: 'raid', boss: this.boss, diff: this.diff, won: reason === 'raid_win', time: this.won ? this.time : Math.round(a.run.startTime - (this.started || 0)) };
  }
}
