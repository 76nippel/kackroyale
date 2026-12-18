// Panel: player profile — statistics computed from real game events, masteries, titles, trophies, secrets, prestige.
import { TRACKS, MASTERY_MAX, masteryLevel, threshold, unlockedTitles, trophies, creatureStars, canPrestige, doPrestige, prestigeBonus, PRESTIGE_LEVEL, PRESTIGE_WORD } from '../progression/MasterySystem.js';
import { SECRETS, SECRET_COUNT, foundCount } from '../progression/SecretSystem.js';
import { getSpecies, rarityTier, RARITY_TIERS, TIER_KEYS } from '../creatures/CreatureDatabase.js';
import { displayName } from '../creatures/Creature.js';
import { dexProgress } from '../creatures/Kackdex.js';
import { MUTATION_KEYS } from '../creatures/MutationSystem.js';
import { DUNGEON_DIFFS } from '../progression/DungeonSystem.js';
import { esc } from './dom.js';

export class ProfileUI {
  constructor(lobbyUI) {
    this.lui = lobbyUI;
    this.game = lobbyUI.game;
    this.preset = 'collection';
  }

  render(root) {
    const s = this.game.save;
    const st = s.stats;
    const dp = dexProgress(s);
    const cs = s.creatures;
    const tierOf = (c) => rarityTier(getSpecies(c.speciesId) || getSpecies('mini_kack'));
    const rarest = [...cs].sort((a, b) => TIER_KEYS.indexOf(tierOf(b)) - TIER_KEYS.indexOf(tierOf(a)) || b.level - a.level)[0];
    const best = [...cs].sort((a, b) => b.kills - a.kills)[0];
    const top = [...cs].sort((a, b) => b.level - a.level)[0];
    const mutSeen = s.kackdex.mutationsSeen.length;
    const row = (k, v) => `<tr><td>${k}</td><td>${v}</td></tr>`;
    const titles = unlockedTitles(s);
    const pErr = canPrestige(s);
    root.innerHTML = `
      <h2>📊 Profil ${s.prestige ? `<span class="prestige">${'★'.repeat(Math.min(10, s.prestige))}</span>` : ''}</h2>
      <p>${s.mastery.title ? `<b class="title-badge">${esc(s.mastery.title)}</b> · ` : ''}Spielerlevel ${s.player.level}${s.prestige ? ` · Prestige ${s.prestige} (+${Math.round((prestigeBonus(s) - 1) * 100)} % Kackcoins und XP)` : ''}</p>
      <table class="stats">
        ${row('Arena-Siege / Niederlagen', `${st.arenaWins || 0} / ${st.arenaLosses || 0}`)}
        ${row('Gewonnene Bosskämpfe', `${st.bossKills} (davon Raids: ${st.raidWins || 0})`)}
        ${row('Produzierte Kreaturen', `${st.produced} · geschlüpft ${st.eggsHatched || 0}`)}
        ${row('Entdeckte Kreaturen', `${dp.found}/${dp.total} (${dp.percent} %)`)}
        ${row('Erfolgreiche Fusionen', st.fusions)}
        ${row('Entdeckte Mutationen', `${mutSeen}/${MUTATION_KEYS.length}`)}
        ${row('Seltenste Kreatur', rarest ? `<b style="color:${RARITY_TIERS[tierOf(rarest)].color}">${esc(displayName(rarest))}</b> (${RARITY_TIERS[tierOf(rarest)].de})` : '–')}
        ${row('Höchster Kreaturenlevel', top ? `${top.level} (${esc(displayName(top))})` : '–')}
        ${row('Verursachter Schaden', Math.round(st.damageDealt || 0).toLocaleString('de-DE'))}
        ${row('Beste Arena-Kreatur', best ? `${esc(displayName(best))} · ${best.kills} Kills · ${'⭐'.repeat(creatureStars(best)) || 'noch keine Sterne'}` : '–')}
        ${row('Dungeon-Rekorde', Object.entries(DUNGEON_DIFFS).map(([k, D]) => `${D.icon} ${s.dungeon.best[k] || 0}`).join(' · ') + ` Räume · ${st.dungeonClears || 0} bezwungen`)}
        ${row('Erfolge', `${Object.keys(s.achievements).length}`)}
        ${row('Geheimnisse', `${foundCount(s)}/${SECRET_COUNT}`)}
        ${row('Gesamte Kills / beste Welle', `${st.kills} / ${st.bestWave}`)}
      </table>
      <h3>Meisterschaften</h3>
      ${Object.entries(TRACKS).map(([k, T]) => {
        const l = masteryLevel(s, k);
        const v = T.value(s) || 0;
        const next = l < MASTERY_MAX ? threshold(k, l + 1) : null;
        const prev = l ? threshold(k, l) : 0;
        return `<div class="mastery"><b>${T.icon} ${esc(T.name)} · Stufe ${l}/${MASTERY_MAX}</b>
          <div class="sbar"><i style="width:${next ? Math.min(100, ((v - prev) / (next - prev)) * 100) : 100}%"></i></div>
          <small>${v} ${esc(T.unit)}${next ? ` · nächste Stufe bei ${next}` : ' · gemeistert!'} · Titel: ${Object.entries(T.titles).map(([lv, n]) => `${l >= lv ? '✔' : '🔒'} ${esc(n)} (Stufe ${lv})`).join(', ')}</small></div>`;
      }).join('')}
      <h3>Titel</h3>
      ${titles.length ? `<select class="mini" data-title><option value="">Kein Titel</option>${titles.map((t) => `<option ${s.mastery.title === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : '<p class="small muted">Titel gibt es ab Meisterschaftsstufe 3.</p>'}
      <h3>Trophäen</h3>
      <p>${trophies(s).join(' · ') || '<span class="small muted">Eine Meisterschaft auf Stufe 10 bringt eine Trophäe.</span>'}</p>
      <h3>Geheimnisse (${foundCount(s)}/${SECRET_COUNT})</h3>
      <div class="secrets">${Object.entries(SECRETS).map(([id, d]) => s.secrets[id]
        ? `<span class="secret got">🔮 ${esc(d.name)}</span>`
        : `<span class="secret">❔ ${d.hint ? esc(d.hint) : '???'}</span>`).join('')}</div>
      <h3>Prestige</h3>
      <p class="small">Ab Spielerlevel ${PRESTIGE_LEVEL}: Spielerlevel zurück auf 1, dafür dauerhaft +5 % Kackcoins und XP, 10 Kristalle und ein Prestige-Stern. <b>Kreaturen, Gegenstände, Währung, Kackdex, Erfolge und Meisterschaften bleiben vollständig erhalten.</b></p>
      <button class="btn danger" data-prestige ${pErr ? `disabled title="${esc(pErr)}"` : ''}>${pErr ? esc(pErr) : '★ Prestige aktivieren…'}</button>`;

    root.onchange = (e) => {
      if (e.target.dataset.title != null) { s.mastery.title = e.target.value || null; this.game.persist(); this.lui.refresh(); }
    };
    root.onclick = (e) => {
      if (!e.target.closest('[data-prestige]')) return;
      this.lui.ui.modal(`<h3>★ Prestige aktivieren?</h3>
        <p>Dein Spielerlevel (${s.player.level}) wird auf 1 zurückgesetzt. Alles andere bleibt: alle ${s.creatures.length} Kreaturen, Inventar, Kackcoins, Kristalle, Kackdex, Erfolge.</p>
        <p>Tippe <b>${PRESTIGE_WORD}</b> zur Bestätigung:</p><input type="text" class="wide" data-in maxlength="12">
        <div class="row end"><button class="btn" data-m="cancel">Abbrechen</button><button class="btn danger" data-m="ok">Prestige</button></div>`, (a, box) => {
        if (a !== 'ok') return false;
        const n = s.creatures.length;
        const err = doPrestige(s, box.querySelector('[data-in]').value);
        if (err) { this.game.audio.play('deny'); this.lui.ui.toast(esc(err)); return true; }
        console.assert(s.creatures.length === n, 'prestige must never remove creatures');
        this.game.audio.play('fusionLegendary');
        this.lui.ui.flash('#ffd23f', 0.7);
        this.lui.ui.bigText(`PRESTIGE ${s.prestige}!`, '#ffd23f');
        this.game.persist();
        this.lui.refresh();
        return false;
      });
    };
  }
}
