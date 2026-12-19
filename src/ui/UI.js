// UI manager: overlays, toasts, modals and screen switching.
import { HUD } from './HUD.js';
import { watchPixelEmoji } from './PixelEmoji.js';
import { MainMenu } from './MainMenu.js';
import { LobbyUI } from './LobbyUI.js';
import { Thumbnailer, creatureThumb } from './Thumbnailer.js';
import { getTier } from '../fusion/FusionDatabase.js';
import { BIOMES } from '../arena/ArenaBiomeDatabase.js';
import { esc, el, statBar } from './dom.js';
import { getSpecies, dexNumber, rarityTier, RARITY_TIERS } from '../creatures/CreatureDatabase.js';
import { computeStats, displayName, TRAITS } from '../creatures/Creature.js';
import { MUTATIONS } from '../creatures/MutationSystem.js';
import { RARITIES, ELEMENTS, ITEMS } from '../inventory/FoodDatabase.js';
import { SPECIALS } from '../game/CombatSystem.js';
import { specialKeysFor } from '../game/Player.js';

export class UI {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.thumbs = new Thumbnailer(128);
    this.flashEl = el('<div class="screen-flash"></div>');
    this.captionEl = el('<div class="caption"></div>');
    this.bigEl = el('<div class="bigtext"></div>');
    this.toastEl = el('<div class="toasts"></div>');
    this.modalEl = el('<div class="modal hidden"><div class="panel modal-box"></div></div>');
    root.append(this.flashEl, this.captionEl, this.bigEl);
    this.hud = new HUD(this);
    this.menu = new MainMenu(this);
    this.lobby = new LobbyUI(this);
    this.overlayEl = el('<div class="overlay hidden"></div>');
    root.append(this.overlayEl, this.modalEl, this.toastEl);
    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.closeModal();
    });
    watchPixelEmoji(root);
  }

  flash(color = '#ffffff', opacity = 0.9) {
    const f = this.flashEl;
    f.style.background = color;
    f.style.transition = 'none';
    f.style.opacity = opacity;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      f.style.transition = 'opacity 0.6s';
      f.style.opacity = 0;
    }));
  }

  caption(text) {
    this.captionEl.textContent = text;
    this.captionEl.classList.toggle('show', !!text);
  }

  bigText(text, color = '') {
    const b = this.bigEl;
    b.textContent = text;
    b.style.color = color;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  toast(html, kind = '') {
    const t = el(`<div class="toast ${kind}">${html}</div>`);
    this.toastEl.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3600);
    setTimeout(() => t.remove(), 4200);
  }

  modal(html, onAction) {
    const box = this.modalEl.querySelector('.modal-box');
    box.innerHTML = html;
    this.modalEl.classList.remove('hidden');
    box.onclick = (e) => {
      const a = e.target.closest('[data-m]');
      if (!a) return;
      this.game.audio.play('click');
      const keep = onAction ? onAction(a.dataset.m, box) : false;
      if (!keep) this.closeModal();
    };
    return box;
  }

  closeModal() {
    this.modalEl.classList.add('hidden');
  }

  confirm(text, yesLabel, onYes) {
    this.modal(`<h3>Sicher?</h3><p>${text}</p><div class="row end"><button class="btn" data-m="no">Abbrechen</button><button class="btn danger" data-m="yes">${esc(yesLabel)}</button></div>`, (a) => {
      if (a === 'yes') onYes();
      return false;
    });
  }

  // for irreversible actions on valuable things: the player has to type a word first
  confirmTyped(text, word, yesLabel, onYes) {
    this.modal(`<h3>Wirklich sicher?</h3><p>${text}</p><p class="small">Tippe <b>${esc(word)}</b> zur Bestätigung:</p><input type="text" class="wide" data-in autocomplete="off"><p class="small err"></p><div class="row end"><button class="btn" data-m="no">Abbrechen</button><button class="btn danger" data-m="yes">${esc(yesLabel)}</button></div>`, (a, box) => {
      if (a !== 'yes') return false;
      if (box.querySelector('[data-in]').value.trim().toUpperCase() !== word.toUpperCase()) {
        box.querySelector('.err').textContent = 'Falsches Wort – nichts ist passiert.';
        return true;
      }
      onYes();
      return false;
    });
  }

  showScreen(name) {
    this.menu.el.classList.toggle('hidden', name !== 'menu');
    this.lobby.el.classList.toggle('hidden', name !== 'lobby');
    if (name !== 'overlay') this.overlayEl.classList.add('hidden');
  }

  creatureCard(c, extra = '') {
    const sp = getSpecies(c.speciesId);
    const st = computeStats(c);
    const rar = RARITY_TIERS[rarityTier(sp)];
    return `
      <div class="ccard" style="--rar:${rar.color}">
        <img class="thumb big" data-thumb="${creatureThumb(c)}" alt="">
        <div class="ccard-body">
          <div class="ccard-title">${esc(displayName(c))} <small>${dexNumber(c.speciesId)}${displayName(c) !== sp.name ? ` · ${esc(sp.name)}` : ''}</small></div>
          ${c.fusionTier ? `<div class="small" style="color:${getTier(c.fusionTier).color}">⚛ ${getTier(c.fusionTier).name}${c.variant ? ` · Variante ${c.variant}` : ''}${c.fusionCount > 1 ? ` · ${c.fusionCount}× fusioniert` : ''}</div>` : ''}
          <div class="tags"><span class="tag" style="background:${rar.color}">${rar.name}</span><span class="tag" style="background:${ELEMENTS[sp.element].color}">${ELEMENTS[sp.element].name}</span><span class="tag">Stufe ${sp.stage}</span><span class="tag">Lv ${c.level}</span></div>
          ${statBar('LP', st.hp, 600, '#e84a4a')}${statBar('ANG', st.atk, 110, '#ff9a2a')}${statBar('TEMPO', st.spd, 13, '#4ac8ff')}${statBar('GRÖSSE', st.size, 3, '#c8a050')}
          <div class="tags">${c.mutations.map((m) => `<span class="tag mut" style="background:${MUTATIONS[m].color}">${MUTATIONS[m].name}</span>`).join('')}${c.traits.map((t) => `<span class="tag trait" title="${esc(TRAITS[t]?.desc)}">${esc(TRAITS[t]?.name || t)}</span>`).join('')}</div>
          <div class="abilities">${sp.abilities.map((a) => `<span>${esc(a)}</span>`).join(' · ')}</div>
          ${extra}
        </div>
      </div>`;
  }

  // card shown right after production; auto-starts the arena
  showReveal(creature, isNew, onArena, onLobby) {
    const sp = getSpecies(creature.speciesId);
    const tier = rarityTier(sp);
    const T = RARITY_TIERS[tier];
    const o = this.overlayEl;
    o.innerHTML = `
      <div class="panel reveal">
        <div class="reveal-head">${isNew ? '<span class="new">NEU ENTDECKT!</span>' : ''}<h2>${esc(sp.name)} wurde produziert!</h2>
          <div class="tier-banner tier-${tier}" style="--tier:${T.color}"><b>${T.name.toUpperCase()}</b><span>${T.de} · Größe: ${T.size}</span></div>
          <p>${esc(sp.description)}</p>
          <div class="small">Element: <b style="color:${ELEMENTS[sp.element].color}">${ELEMENTS[sp.element].name}</b> · Mutationen: ${creature.mutations.length ? creature.mutations.map((m) => `<b style="color:${MUTATIONS[m].color}">${MUTATIONS[m].name}</b>`).join(', ') : 'keine'} · Spezialfähigkeit: <b>${specialKeysFor(creature).map((k) => SPECIALS[k]?.name).filter(Boolean).join(' + ')}</b></div></div>
        ${this.creatureCard(creature)}
        <div class="row end">
          <button class="btn" data-r="lobby">Zur Lobby</button>
          <button class="btn big go" data-r="arena">IN DIE ARENA <span class="cd">(6)</span></button>
        </div>
      </div>`;
    o.classList.remove('hidden');
    this.thumbs.fill(o);
    let left = 6;
    const cdEl = o.querySelector('.cd');
    const timer = setInterval(() => {
      left--;
      cdEl.textContent = `(${left})`;
      if (left <= 0) { clearInterval(timer); finish('arena'); }
    }, 1000);
    const finish = (what) => {
      clearInterval(timer);
      o.classList.add('hidden');
      o.onclick = null;
      if (what === 'arena') onArena(); else onLobby();
    };
    o.onclick = (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (!r) return;
      this.game.audio.play('click');
      finish(r);
    };
  }

  showResults(res, info, onDone) {
    const o = this.overlayEl;
    const titles = { death: 'KALLE IST GEPLATZT', portal: 'DURCH DEN ABFLUSS ENTKOMMEN', quit: 'RUNDE BEENDET', secured: 'BEUTE GESICHERT', dungeon_clear: 'DUNGEON BEZWUNGEN', raid_win: 'RAID GEWONNEN' };
    const items = Object.entries(res.items).map(([id, n]) => {
      const it = ITEMS[id];
      return `<div class="res-item" style="border-color:${RARITIES[it.rarity].color}" title="${esc(it.name)}"><span>${it.icon}</span><b>${n}</b></div>`;
    }).join('') || '<p class="muted">Nichts eingesammelt. Peinlich.</p>';
    o.innerHTML = `
      <div class="panel results">
        <h2>${titles[res.reason] || 'ERGEBNIS'}</h2>
        ${info.rank ? `<div class="new">HIGHSCORE PLATZ ${info.rank}!</div>` : ''}
        <div class="res-grid">
          <div><span>Punkte</span><b>${res.score}</b></div>
          <div><span>Welle</span><b>${res.wave}</b></div>
          <div><span>Kills</span><b>${res.kills}</b></div>
          <div><span>Bosse</span><b>${res.bossKills}</b></div>
          <div><span>🪙 Kackcoins</span><b>+${res.currency}</b></div>
          <div><span>💠 Kristalle</span><b>+${res.crystals}</b></div>
          <div><span>XP</span><b>+${res.xp}</b></div>
          <div><span>Elite</span><b>${res.eliteKills}</b></div>
          <div><span>Events</span><b>${res.events}</b></div>
        </div>
        ${info.biome ? `<div class="small" style="color:${info.biome.accent}">${info.biome.icon} ${esc(info.biome.name)} · Belohnungs-Faktor ×${info.biome.reward}</div>` : ''}
        ${info.biomeInfo?.completedNow ? `<div class="lvlup">🏆 ${esc(info.biome.name)} ABGESCHLOSSEN!</div>` : ''}
        ${info.biomeInfo?.unlocked ? `<div class="lvlup">🔓 Neue Arena freigeschaltet: ${esc(BIOMES[info.biomeInfo.unlocked].name)}</div>` : ''}
        ${(info.modeLines || []).map((l) => `<div class="lvlup">${esc(l)}</div>`).join('')}
        ${res.bossRewardText ? `<div class="small">Boss-Belohnung: ${esc(res.bossRewardText)}</div>` : ''}
        ${res.overflowCoins ? `<div class="small muted">Volle Stapel in ${res.overflowCoins} Kackcoins umgewandelt.</div>` : ''}
        ${res.boostersUsed?.length ? `<div class="small muted">Booster aktiv: ${res.boostersUsed.map((k) => ({ coins: 'Münzen ×2', xp: 'XP ×2', luck: 'Glück', elite: 'Elite-Lockstoff' }[k])).join(', ')}</div>` : ''}
        ${info.playerUps ? `<div class="lvlup">⭐ Spielerlevel ${info.playerLevel}!</div>` : ''}
        ${info.levelUps ? `<div class="lvlup">⬆ ${esc(info.name)} ist jetzt Level ${info.level}! (+${info.levelUps})</div>` : ''}
        ${res.secretFound ? '<div class="lvlup">Geheimraum gefunden!</div>' : ''}
        <h3>Beute (${res.itemCount}) – ins Inventar übertragen</h3>
        <div class="res-items">${items}</div>
        ${info.achievements.length ? `<h3>Erfolge</h3>${info.achievements.map((a) => `<div class="ach-row done"><b>🏆 ${esc(a.name)}</b><span>${esc(a.desc)}</span>${a.rewardText ? `<small class="reward">🎁 ${esc(a.rewardText)}</small>` : ''}</div>`).join('')}` : ''}
        <div class="row end"><button class="btn big" data-r="ok">Zurück zur Lobby</button></div>
      </div>`;
    o.classList.remove('hidden');
    o.onclick = (e) => {
      if (!e.target.closest('[data-r]')) return;
      this.game.audio.play('click');
      o.classList.add('hidden');
      o.onclick = null;
      onDone();
    };
  }
}
