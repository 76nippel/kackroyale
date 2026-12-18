// Books the result of a dungeon or raid run into the save; returns text lines for the result screen.
import { recordDungeon, payout, DUNGEON_DIFFS } from '../progression/DungeonSystem.js';
import { recordRaid } from '../progression/RaidSystem.js';
import { dayIndex } from '../progression/DailyQuestSystem.js';
import { grantReward } from '../systems/ProgressionSystem.js';

export function finishMode(save, m, now = Date.now()) {
  const lines = [];
  if (m.kind === 'dungeon') {
    const keep = payout(m.loot, m.died);
    const got = grantReward(save, keep);
    lines.push(m.cleared ? `🕳️ Dungeon (${DUNGEON_DIFFS[m.diff].name}) bezwungen! ${m.rooms} Räume.` : m.died ? `🕳️ Im Dungeon gefallen nach ${m.rooms} Räumen. Truhen-Beute halbiert.` : `🕳️ Beute nach ${m.rooms} Räumen gesichert.`);
    if (got) lines.push(`Truhen: ${got}`);
    const rec = recordDungeon(save, { diff: m.diff, biome: m.biome, rooms: m.rooms, cleared: m.cleared, died: m.died, chests: m.chests, challenge: m.challenge });
    if (rec.reward) lines.push(`🏅 ${m.challenge.kind === 'daily' ? 'Tages' : 'Wochen'}-Herausforderung geschafft: ${grantReward(save, rec.reward)}`);
    if (rec.unlocked) lines.push(`🔓 Neue Dungeon-Stufe: ${DUNGEON_DIFFS[rec.unlocked].name}`);
  } else if (m.kind === 'raid') {
    const rec = recordRaid(save, { boss: m.boss, diff: m.diff, won: m.won, time: m.time, day: dayIndex(now) });
    lines.push(...rec.lines);
    if (rec.reward) lines.push(`Raid-Belohnung: ${grantReward(save, rec.reward)}`);
  }
  return lines;
}
