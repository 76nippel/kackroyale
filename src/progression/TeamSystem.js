// The arena team: up to three of the player's own creatures. team[0] is always the leader (= activeCreature),
// so every older place that sets save.activeCreature keeps working.
export const TEAM_SIZE = 3;

// cleans the team against the real creature list and returns the creatures in slot order
export function teamOf(save) {
  const byUid = new Map(save.creatures.map((c) => [c.uid, c]));
  let team = (save.team || []).filter((u, i, all) => byUid.has(u) && all.indexOf(u) === i);
  if (save.activeCreature != null && byUid.has(save.activeCreature)) team = [save.activeCreature, ...team.filter((u) => u !== save.activeCreature)];
  save.team = team.slice(0, TEAM_SIZE);
  return save.team.map((u) => byUid.get(u));
}

// put a creature into a slot (0..2); slot 0 makes it the leader. A creature already in the team swaps places.
export function setTeamSlot(save, slot, uid) {
  teamOf(save);
  const team = [...save.team];
  const from = team.indexOf(uid);
  const prev = team[slot];
  if (from >= 0) team[from] = prev; // swap places
  team[Math.min(slot, team.length)] = uid; // no gaps: slot 3 of a 1-creature team becomes slot 2
  save.team = team.filter((u) => u != null);
  save.activeCreature = save.team[0];
  return teamOf(save);
}

export function removeFromTeam(save, uid) {
  teamOf(save);
  if (save.team[0] === uid && save.team.length === 1) return teamOf(save); // the leader can only be replaced
  save.team = save.team.filter((u) => u !== uid);
  save.activeCreature = save.team[0] ?? save.activeCreature;
  return teamOf(save);
}

// Why a creature counts as valuable (empty = not valuable). Valuable creatures need a typed confirmation
// before they can be flushed or fused, so they are never lost by a misclick.
const VALUABLE_TIERS = ['epic', 'legendary', 'mythical', 'divine', 'secret'];
export function valuableReason(save, c, tierOf) {
  const r = [];
  if (VALUABLE_TIERS.includes(tierOf(c.speciesId))) r.push('hohe Seltenheit');
  if (c.level >= 20) r.push(`Level ${c.level}`);
  if ((save.team || []).includes(c.uid)) r.push('im Arena-Team');
  if (c.fusionCount >= 2) r.push(`${c.fusionCount}× fusioniert`);
  if (c.skills?.length >= 3) r.push(`${c.skills.length} Fähigkeiten gelernt`);
  return r.join(', ');
}
