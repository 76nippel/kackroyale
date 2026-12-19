// In-arena heads-up display (DOM overlay).
import { RARITIES } from '../inventory/FoodDatabase.js';
import { getSpecies } from '../creatures/CreatureDatabase.js';
import { displayName } from '../creatures/Creature.js';
import { esc } from './dom.js';
import { comboMult } from '../game/CombatSystem.js';
import { TouchControls, isTouch } from '../game/TouchControls.js';

export class HUD {
  constructor(ui) {
    this.ui = ui;
    this.el = document.createElement('div');
    this.el.className = 'hud hidden';
    this.el.innerHTML = `
      <div class="hud-biome"></div>
      <div class="hud-event hidden"><b></b><span></span></div>
      <div class="hud-top">
        <div class="hud-stat"><span>WELLE</span><b data-h="wave">0</b></div>
        <div class="hud-stat"><span>PUNKTE</span><b data-h="score">0</b></div>
        <div class="hud-stat"><span>KILLS</span><b data-h="kills">0</b></div>
        <div class="hud-stat"><span>🪙</span><b data-h="cur">0</b></div>
        <div class="hud-stat"><span>💠</span><b data-h="crys">0</b></div>
        <div class="hud-stat"><span>BEUTE</span><b data-h="items">0</b></div>
        <div class="hud-stat"><span>ZEIT</span><b data-h="time">0:00</b></div>
      </div>
      <div class="hud-boss hidden"><div class="hud-boss-name"></div><div class="bar boss"><i></i></div></div>
      <div class="hud-banner"><h2></h2><p></p></div>
      <div class="hud-hint hidden"></div>
      <div class="hud-loot"></div>
      <div class="hud-cross">+</div>
      <div class="hud-guide hidden"><small></small><span></span></div>
      <div class="hud-combo hidden"><b data-h="combo">0</b><span>COMBO</span><small data-h="combob"></small></div>
      <div class="hud-team"></div>
      <div class="hud-bottom">
        <div class="hud-name"></div>
        <div class="bar hp"><i></i><span></span></div>
        <div class="bar stamina"><i></i></div>
      </div>
      <div class="hud-special"><div class="sp-icon"></div><div class="sp-cd"></div><small>E</small><div class="sp-name"></div></div>
      <div class="hud-special hud-active hidden"><div class="sp-icon"></div><div class="sp-cd"></div><small>Q</small><div class="sp-name"></div></div>
      <div class="hud-vignette"></div>
      <div class="hud-floats"></div>
      <div class="hud-lock hidden">Klicke ins Spiel, um die Maus zu fangen · Rechte Maustaste halten = umsehen</div>
      <div class="pause hidden">
        <div class="panel pause-box">
          <h2>PAUSE</h2>
          <button class="btn big" data-act="resume">Weiterspielen</button>
          <button class="btn" data-act="quit">Runde beenden (Beute behalten)</button>
          <div class="pause-help">
            <b>Steuerung</b><br>WASD bewegen · Maus umsehen · Linksklick angreifen (3. Treffer = Slam)<br>
            Leertaste Furz-Jump (2× = Doppelsprung, harte Landung = Stampfer)<br>Shift Sprint · C Ausweichrolle · E Spezialfähigkeit · Mausrad Zoom · Esc/P Pause
          </div>
        </div>
      </div>`;
    ui.root.appendChild(this.el);
    this.q = (s) => this.el.querySelector(s);
    this.refs = {};
    for (const n of this.el.querySelectorAll('[data-h]')) this.refs[n.dataset.h] = n;
    this.floats = this.q('.hud-floats');
    this.el.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act || !this.arena) return;
      this.ui.game.audio.play('click');
      if (act === 'resume') {
        this.arena.setPaused(false);
        this.arena.input.requestLock();
      }
      if (act === 'quit') this.arena.endRun('quit');
    });
    this.bannerTimer = null;
    this.lockShown = null;
  }

  show(arena) {
    this.arena = arena;
    // phones/tablets: on-screen stick and buttons (created once, fed into the same Input)
    if (isTouch() && !this.touch) { this.touch = new TouchControls(this.el, arena.input); this.el.classList.add('is-touch'); }
    this.el.classList.remove('hidden');
    this.q('.pause').classList.add('hidden');
    this.q('.hud-boss').classList.add('hidden');
    this.q('.hud-loot').innerHTML = '';
    this.hint(null);
    this.guide(null);
    const p = arena.player;
    const sp = getSpecies(p.creature.speciesId);
    this.q('.hud-name').innerHTML = `${esc(displayName(p.creature))} <small>Lv ${p.creature.level} · ${esc(sp.name)}</small>`;
    this.q('.sp-name').textContent = p.special.name;
    const act = this.q('.hud-active');
    act.classList.toggle('hidden', !p.activeSkill);
    if (p.activeSkill) { act.querySelector('.sp-icon').textContent = p.activeSkill.icon; act.querySelector('.sp-name').textContent = p.activeSkill.name; }
    const icons = { erde: '💨', gift: '☠️', feuer: '🔥', eis: '❄️', strom: '⚡', schleim: '🟢', radio: '☢️', daemon: '😈', gold: '🪙', kosmos: '☄️', salmonellen: '🦠', haemorrhoiden: '🔴' };
    this.q('.sp-icon').textContent = p.specialKeys.map((k) => icons[k] || '💨').join('');
    this.q('.sp-icon').classList.toggle('dual', p.specialKeys.length > 1);
    // team bar: 1/2/3 to switch
    const team = arena.team || [];
    this.q('.hud-team').innerHTML = team.length > 1 ? team.map((m, i) => `<div class="tm ${i === arena.teamIdx ? 'on' : ''}" data-tm="${i}"><kbd>${i + 1}</kbd><span>${esc(displayName(m.c))}</span><div class="bar"><i></i></div></div>`).join('') + `<div class="tm-cd"></div>${arena.synergy?.list.length ? `<div class="tm-syn">${arena.synergy.list.map((s) => `<span title="${esc(s.desc)}">${s.icon} ${esc(s.name)}</span>`).join('')}</div>` : ''}` : '';
    this.q('.hud-biome').innerHTML = `${arena.biome.icon} ${esc(arena.biome.name)}`;
    this.q('.hud-biome').style.color = arena.biome.accent;
    this.event(null);
  }

  hide() {
    this.el.classList.add('hidden');
    this.floats.innerHTML = '';
    this.arena = null;
  }

  update(a) {
    const p = a.player;
    const r = a.run;
    this.refs.wave.textContent = r.wave;
    this.refs.score.textContent = r.score;
    this.refs.kills.textContent = r.kills;
    this.refs.cur.textContent = r.currency;
    this.refs.items.textContent = r.itemCount;
    this.refs.crys.textContent = r.crystals;
    const n = a.chain?.n || 0;
    this.q('.hud-combo').classList.toggle('hidden', n < 3);
    if (n >= 3) { this.refs.combo.textContent = `×${n}`; this.refs.combob.textContent = `+${Math.round((comboMult(n) - 1) * 100)} % Punkte`; }
    const t = Math.floor(r.startTime);
    this.refs.time.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    this.q('.bar.hp i').style.width = `${(p.hp / p.maxHp) * 100}%`;
    this.q('.bar.hp span').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    this.q('.bar.stamina i').style.width = `${(p.stamina / p.maxStamina) * 100}%`;
    if (a.team?.length > 1) {
      a.team.forEach((m, i) => {
        const el = this.q(`[data-tm="${i}"]`);
        if (!el) return;
        const hp = i === a.teamIdx ? p.hp / p.maxHp : m.dead ? 0 : m.hp == null ? 1 : Math.min(1, m.hp / Math.max(1, m.hpMax || m.hp));
        el.querySelector('i').style.width = `${hp * 100}%`;
        el.classList.toggle('dead', m.dead);
      });
      this.q('.tm-cd').textContent = a.switchCd > 0 ? `Wechsel in ${Math.ceil(a.switchCd)} s` : 'Wechsel bereit (1/2/3)';
    }
    if (p.activeSkill) {
      const af = p.activeCd / p.activeMax;
      const act = this.q('.hud-active');
      act.querySelector('.sp-cd').style.height = `${af * 100}%`;
      act.classList.toggle('ready', af <= 0);
    }
    const cdFrac = p.specialCd / p.specialMax;
    const cd = this.q('.sp-cd');
    cd.style.height = `${cdFrac * 100}%`;
    this.q('.hud-special').classList.toggle('ready', cdFrac <= 0);
  }

  banner(title, sub = '') {
    const b = this.q('.hud-banner');
    b.querySelector('h2').textContent = title;
    b.querySelector('p').textContent = sub;
    b.classList.remove('show');
    void b.offsetWidth; // restart animation
    b.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), 2800);
  }

  // first-fight guide box (step i of n)
  guide(text, i = 0, n = 0) {
    const g = this.q('.hud-guide');
    g.classList.toggle('hidden', !text);
    if (!text) return;
    g.querySelector('small').textContent = `ERSTER KAMPF ${i}/${n}`;
    g.querySelector('span').textContent = text;
  }

  hint(text) {
    const h = this.q('.hud-hint');
    h.classList.toggle('hidden', !text);
    if (text && h.textContent !== text) h.textContent = text;
  }

  // active arena event: name + remaining seconds
  event(name, left = 0) {
    const e = this.q('.hud-event');
    e.classList.toggle('hidden', !name);
    if (!name) return;
    e.querySelector('b').textContent = name;
    e.querySelector('span').textContent = `${Math.ceil(left)} s`;
  }

  lockHint(show) {
    if (this.touch) show = false; // no mouse to capture on touch screens
    if (this.lockShown === show) return;
    this.lockShown = show;
    this.q('.hud-lock').classList.toggle('hidden', !show);
  }

  loot(item) {
    const list = this.q('.hud-loot');
    const row = document.createElement('div');
    row.className = 'loot-row';
    row.style.borderColor = RARITIES[item.rarity].color;
    row.innerHTML = `<span class="ico">${item.icon}</span><span>${esc(item.name)}</span><small style="color:${RARITIES[item.rarity].color}">${RARITIES[item.rarity].name}</small>`;
    list.prepend(row);
    while (list.children.length > 6) list.lastChild.remove();
    setTimeout(() => row.classList.add('fade'), 3500);
    setTimeout(() => row.remove(), 4200);
  }

  bossBar(name, frac) {
    const b = this.q('.hud-boss');
    if (name === null) { b.classList.add('hidden'); return; }
    b.classList.remove('hidden');
    this.q('.hud-boss-name').textContent = name;
    b.querySelector('i').style.width = `${Math.max(0, frac) * 100}%`;
  }

  hurt() {
    const v = this.q('.hud-vignette');
    v.classList.remove('hit');
    void v.offsetWidth;
    v.classList.add('hit');
  }

  floatText(text, cls, color) {
    const el = document.createElement('div');
    el.className = `float ${cls}`;
    el.textContent = text;
    if (color) el.style.color = color;
    this.floats.appendChild(el);
    return el;
  }

  showPause(p) {
    this.q('.pause').classList.toggle('hidden', !p);
  }
}
