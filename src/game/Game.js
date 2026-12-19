// Game orchestrator: renderer, main loop, mode switching and the core gameplay cycle.
import * as THREE from 'three';
import { teamOf, setTeamSlot } from '../progression/TeamSystem.js';
import { inTraining } from '../progression/TrainingSystem.js';
import { clockOk } from '../progression/DailyRewards.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AudioSystem } from '../systems/Audio.js';
import { checkAchievements, recordHighscore, addPlayerXp, grantReward } from '../systems/ProgressionSystem.js';
import { recordBiomeRun, bossReward, getBiome, BIOMES } from '../arena/ArenaBiomeDatabase.js';
import { refreshQuests } from '../progression/DailyQuestSystem.js';
import { Inventory } from '../inventory/Inventory.js';
import { ITEMS } from '../inventory/FoodDatabase.js';
import { Lobby } from '../lobby/Lobby.js';
import { computeProduction } from '../lobby/FeedingSystem.js';
import { createCreature, addXp, displayName } from '../creatures/Creature.js';
import { registerCreature, updateBestLevel } from '../creatures/Kackdex.js';
import { Arena } from './Arena.js';
import { finishMode } from '../modes/finishMode.js';
import { discoverSecret, secretRecipe, CODEWORD } from '../progression/SecretSystem.js';
import { checkMastery, TRACKS, prestigeBonus } from '../progression/MasterySystem.js';
import { Input } from './Input.js';
import { UI } from '../ui/UI.js';
import { esc } from '../ui/dom.js';
import { disposeObject } from '../render/ps1.js';
import { Particles } from '../render/Particles.js';
import { effectiveGfx } from '../systems/Settings.js';
import { playIntro } from '../lobby/Intro.js';
import { checkTutorial, startTutorial, tutorialFlag } from '../progression/TutorialSystem.js';

export class Game {
  constructor(root) {
    this.root = root;
    this.saveSystem = new SaveSystem();
    this.save = this.saveSystem.load();
    this.inventory = new Inventory(this.save);
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'game-canvas';
    root.appendChild(this.renderer.domElement);
    this.audio = new AudioSystem(this.save.settings);
    this.input = new Input(this.renderer.domElement);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.mode = 'menu';
    this.ui = new UI(this, root);
    this.lobby = new Lobby(this);
    this.arena = null;
    this.timer = new THREE.Timer();
    this.saveTimer = null;
    window.addEventListener('resize', () => this.resize());
    // audio needs a user gesture
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: false });
    window.addEventListener('keydown', (e) => {
      this.audio.unlock();
      // easter egg: type the codeword in the lobby (not while typing in a text field)
      if (this.mode !== 'lobby' || e.target.closest?.('input, textarea') || e.key.length !== 1) return;
      this.typed = (this.typed + e.key.toLowerCase()).slice(-CODEWORD.length);
      if (this.typed === CODEWORD) this.secret('codewort');
    });
    this.typed = '';
    this.clicks = {};
    this.renderer.domElement.addEventListener('click', () => {
      if (this.mode === 'arena' && this.arena && !this.arena.paused && !this.arena.over && !this.input.locked) this.input.requestLock();
    });
    window.addEventListener('beforeunload', () => this.persist(true));
    // autosave: every minute and whenever the tab is hidden (mobile browsers may kill hidden tabs)
    this.autosave = setInterval(() => this.persist(true), 60000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist(true); });
    this.applySettings();
    this.resize();
  }

  get aspect() {
    return this.width / this.height;
  }

  start() {
    this.goMenu();
    this.renderer.setAnimationLoop((t) => this.frame(t));
    if (this.saveSystem.recovered) this.ui.toast(`⚠ Der Spielstand war beschädigt. Geladen wurde: <b>${esc(this.saveSystem.recovered)}</b>.`, 'bad');
  }

  // the tutorial watches real actions; tab visits and inventory clicks arrive here
  tutorialFlag(flag) {
    if (tutorialFlag(this.save, flag)) this.persistSoon();
  }

  // ---------- persistence ----------
  persist(silent = false) {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    teamOf(this.save); // team always matches the real creature list
    clockOk(this.save); // remembers the latest time seen (login-reward clock guard)
    const unlocked = checkAchievements(this.save);
    const masteries = checkMastery(this.save);
    if (!silent) for (const m of masteries) {
      this.ui.toast(`${TRACKS[m.track].icon} <b>${esc(TRACKS[m.track].name)} Stufe ${m.level}!</b>${m.title ? `<br><small>Neuer Titel: ${esc(m.title)}</small>` : ''}<br><small>🎁 ${esc(m.text)}</small>`, 'ach');
      this.audio.play('levelup');
    }
    for (const t of checkTutorial(this.save)) {
      this.ui.toast(t.final ? `🎓 <b>Tutorial abgeschlossen!</b>${t.text ? `<br><small>🎁 ${esc(t.text)}</small>` : ''}` : `🎓 Tutorial: <b>${esc(t.step.title)}</b> erledigt${t.text ? ` · ${esc(t.text)}` : ''}`, 'good');
    }
    if (masteries.length) unlocked.push(...masteries.map((m) => ({ name: `${TRACKS[m.track].name} Stufe ${m.level}`, desc: m.title ? `Titel: ${m.title}` : '', rewardText: m.text })));
    this.saveSystem.save(this.save);
    if (!silent) for (const a of unlocked) {
      this.ui.toast(`🏆 Erfolg freigeschaltet: <b>${esc(a.name)}</b><br><small>${esc(a.desc)}</small>${a.rewardText ? `<br><small>🎁 ${esc(a.rewardText)}</small>` : ''}`, 'ach');
      this.audio.play('levelup');
    }
    if (unlocked.length) this.saveSystem.save(this.save); // rewards were granted after the first save
    return unlocked;
  }

  // a secret was found: big reveal, reward toast
  secret(id) {
    const r = discoverSecret(this.save, id);
    if (!r) return null;
    this.audio.play('secret');
    this.ui.flash('#c46bff', 0.5);
    this.ui.bigText('GEHEIMNIS ENTDECKT!', '#c46bff');
    this.ui.toast(`🔮 <b>${esc(r.def.name)}</b>${r.text ? `<br><small>🎁 ${esc(r.text)}</small>` : ''}`, 'ach');
    this.persist();
    if (this.mode === 'lobby') this.ui.lobby.refreshTop();
    return r;
  }

  // clicks on objects in the lobby room (some are easter eggs)
  onLobbyClick(id) {
    this.clicks[id] = (this.clicks[id] || 0) + 1;
    this.audio.play(id === 'kuehlschrank' ? 'chomp' : 'click');
    if (id === 'poster' && this.clicks[id] >= 7) this.secret('poster');
    if (id === 'kuehlschrank' && this.clicks[id] >= 5) this.secret('kuehlschrank');
  }

  persistSoon() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.persist(), 400);
  }

  replaceSave(data) {
    this.save = data;
    this.inventory = new Inventory(data);
    this.audio.settings = data.settings;
    this.saveSystem.save(data);
    this.applySettings();
    this.lobby.setHuman(data.human);
    this.lobby.setActiveCreature(this.activeCreature());
    this.ui.lobby.feed = [];
    this.ui.lobby.labUid = null;
    this.ui.lobby.refresh();
  }

  applySettings() {
    const st = this.save.settings;
    const g = (this.gfx = effectiveGfx(st, window.devicePixelRatio || 1));
    this.renderer.setPixelRatio(g.pixelRatio);
    this.renderer.domElement.classList.toggle('pixel', st.pixel);
    this.renderer.setSize(this.width, this.height);
    Particles.density = g.particles;
    this.renderer.shadowMap.enabled = g.shadowSize > 0;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.arena?.applyShadows(g.shadowSize);
    this.audio.applyVolume();
  }

  activeCreature() {
    return this.save.creatures.find((c) => c.uid === this.save.activeCreature) || null;
  }

  // ---------- modes ----------
  goMenu() {
    this.mode = 'menu';
    this.input.enabled = false;
    this.ui.showScreen('menu');
    this.ui.menu.refresh();
    this.lobby.setPreset('menu', true);
    this.lobby.setActiveCreature(this.activeCreature());
    this.audio.music('lobby');
  }

  async goLobby(tab) {
    // very first start: Mama brings food, then the player produces for real
    if (!this.save.introSeen) {
      this.save.introSeen = true;
      this.persist();
      if (!this.save.creatures.length) {
        this.mode = 'intro';
        this.input.enabled = false;
        this.lobby.setActiveCreature(null);
        await playIntro(this);
        tab = 'fuettern';
        this.save.tutorialSeen = true; // the intro replaces the help popup
      }
    }
    this.mode = 'lobby';
    this.input.enabled = false;
    this.clearProduced();
    this.ui.showScreen('lobby');
    this.lobby.setActiveCreature(this.activeCreature());
    // first visit: if the player is out of food and creatures, mom brings some
    if (!this.save.creatures.length && !this.inventory.list({ category: 'food' }).length) {
      this.inventory.add('normales_essen', 3);
      this.ui.toast('Mama hat dir 3× Normales Essen gebracht. Iss was, Junge!');
      this.persist();
    }
    if (refreshQuests(this.save)) this.persist(true);
    this.ui.lobby.open(tab || this.ui.lobby.tab);
    this.audio.music('lobby');
    if (!this.save.tutorial.started) { startTutorial(this.save); this.persist(true); }
    if (!this.save.tutorialSeen) {
      this.save.tutorialSeen = true;
      this.persist();
      this.ui.menu.showHelp();
    }
  }

  clearProduced() {
    const m = this.lobby.producedModel;
    if (m) {
      m.removeFromParent();
      disposeObject(m);
      this.lobby.producedModel = null;
    }
  }

  // Core loop step 2+3: feed the human and produce a Kackwurst
  async produce(foodIds) {
    if (this.mode !== 'lobby' || this.lobby.busy) return;
    const counts = {};
    for (const id of foodIds) counts[id] = (counts[id] || 0) + 1;
    if (!this.inventory.removeAll(counts)) {
      this.audio.play('deny');
      this.ui.toast('Dir fehlt etwas von dem Essen.');
      return;
    }
    const res = computeProduction(foodIds);
    const recipe = secretRecipe(foodIds);
    if (recipe) res.speciesId = recipe.species;
    const c = createCreature(this.save.nextUid++, res.speciesId, { mutations: res.mutations, traits: res.traits, bonus: res.bonus, fed: res.fed });
    this.save.creatures.push(c);
    this.save.activeCreature = c.uid;
    const isNew = registerCreature(this.save, c);
    this.save.stats.produced++;
    this.persist();
    if (recipe) setTimeout(() => this.secret(recipe.secret), 6500); // after the reveal card

    this.mode = 'production';
    this.ui.showScreen('none');
    await this.lobby.playProduction(foodIds, c);
    this.ui.showReveal(c, isNew, () => this.startArena(c.uid), () => this.goLobby('kollektion'));
    if (isNew) this.audio.play('rarePickup');
  }

  // Core loop step 4: fight in the arena
  startArena(uid, biomeId = this.save.arena.selected, mode = null) {
    const c = this.save.creatures.find((x) => x.uid === uid);
    if (!c) return;
    if (inTraining(this.save, uid)) { this.audio.play('deny'); this.ui.toast(`${esc(displayName(c))} trainiert gerade. Hol sie im Trainingszentrum ab.`); return; }
    // the selected creature leads; the other team slots come along unless they are training
    if (teamOf(this.save)[0]?.uid !== uid) setTeamSlot(this.save, 0, uid);
    const team = teamOf(this.save).filter((x) => !inTraining(this.save, x.uid));
    if (!BIOMES[biomeId] || (!mode && !this.save.arena.unlocked.includes(biomeId))) biomeId = 'kloake';
    this.save.activeCreature = uid;
    if (!mode) this.save.arena.selected = biomeId;
    this.clearProduced();
    this.ui.showScreen('none');
    this.ui.closeModal();
    this.mode = 'arena';
    this.input.reset();
    this.input.enabled = true;
    this.arena = new Arena(this, c, biomeId, team, mode);
    this.arena.resize(this.width, this.height);
    this.input.requestLock();
  }

  // Core loop step 5-7: bring loot back to the lobby
  finishArena(res) {
    const save = this.save;
    const biome = getBiome(res.biome);
    // boosters bought in the shop last a number of runs
    const b = save.boosters;
    const coinMult = (b.coins > 0 ? 2 : 1) * biome.reward * prestigeBonus(save);
    const xpMult = (b.xp > 0 ? 2 : 1) * prestigeBonus(save);
    const boostersUsed = Object.entries(b).filter(([, n]) => n > 0).map(([k]) => k);
    for (const k of boostersUsed) b[k]--;
    res.currency = Math.round(res.currency * coinMult);
    res.xp = Math.round(res.xp * xpMult);
    // full stacks turn into coins instead of vanishing
    let overflow = 0;
    for (const [id, n] of Object.entries(res.items)) {
      const added = this.inventory.add(id, n);
      if (added < n) overflow += (n - added) * Math.max(1, ITEMS[id]?.value || 1);
    }
    res.overflowCoins = overflow;
    save.currency += res.currency + overflow;
    save.crystals += res.crystals;
    save.stats.coinsEarned += res.currency + overflow;
    save.stats.crystalsEarned += res.crystals;
    save.stats.eliteKills += res.eliteKills;
    save.stats.eventsSeen += res.events;
    let biomeInfo = {};
    const modeLines = [];
    if (res.mode) {
      // dungeon / raid: own records and rewards, the normal arena progress is untouched
      modeLines.push(...finishMode(save, res.mode));
    } else {
      const firstBossKill = res.mainBossKilled && !save.arena.completed[res.biome];
      biomeInfo = recordBiomeRun(save, res.biome, { wave: res.wave, score: res.score, mainBossKilled: res.mainBossKilled, bossKills: res.bossKills });
      res.bossRewardText = res.bossKills ? grantReward(save, bossReward(res.biome, firstBossKill)) : '';
    }
    const playerUps = addPlayerXp(save, Math.round(res.score / 20 + res.wave * 10));
    res.boostersUsed = boostersUsed;
    const c = save.creatures.find((x) => x.uid === res.creatureUid);
    let levelUps = 0;
    if (c) {
      levelUps = addXp(c, res.xp);
      updateBestLevel(save, c);
    }
    // team members that fought get 70 % of the XP
    for (const uid of res.teamUids || []) {
      const m = uid !== res.creatureUid && save.creatures.find((x) => x.uid === uid);
      if (m) { addXp(m, Math.round(res.xp * 0.7)); updateBestLevel(save, m); }
    }
    const st = save.stats;
    st.runs++;
    st.kills += res.kills;
    st.bossKills += res.bossKills;
    st.itemsCollected += res.itemCount;
    st.bestWave = Math.max(st.bestWave, res.wave);
    st.playTime += res.time;
    if (res.secretFound) st.secretsFound++;
    st.damageDealt = (st.damageDealt || 0) + (res.damage || 0);
    if (res.reason === 'death') st.arenaLosses = (st.arenaLosses || 0) + 1; else if (res.wave >= 5 || res.bossKills || res.mode?.cleared || res.mode?.won) st.arenaWins = (st.arenaWins || 0) + 1;
    const rank = res.score > 0 && !res.mode ? recordHighscore(save, { score: res.score, wave: res.wave, kills: res.kills, species: c?.speciesId || '?' }) : 0;
    if (res.secretFound) discoverSecret(save, `raum_${res.biome}`) && (res.secretText = `🔮 Geheimnis entdeckt: Geheimraum ${biome.name}`);
    if (res.mode?.kind === 'raid' && res.mode.won && res.mode.boss === 'urkacker' && discoverSecret(save, 'urkacker_sieg')) res.secretText = '🔮 Der Ur-Kacker ist besiegt. Der Ur-Haufen schließt sich dir an!';
    if (res.opaDone && discoverSecret(save, 'opa')) res.secretText = '🔮 Opa Ratte ist glücklich und schenkt dir 2 Entwicklungs-Kerne.';
    const achievements = this.persist(true);

    this.input.enabled = false;
    this.input.releaseLock();
    this.arena.dispose();
    this.arena = null;
    this.mode = 'results';
    this.lobby.setPreset('collection', true);
    this.lobby.setActiveCreature(c);
    this.audio.music('lobby');
    if (levelUps) this.audio.play('levelup');
    if (biomeInfo.completedNow) this.audio.play('bossDefeated');
    this.ui.showResults(res, { rank, levelUps, level: c?.level, name: c ? displayName(c) : '', achievements, biome, biomeInfo, modeLines: res.secretText ? [...modeLines, res.secretText] : modeLines, playerUps, playerLevel: save.player.level }, () => this.goLobby('kollektion'));
  }

  // ---------- loop ----------
  frame(timestamp) {
    // FPS limit: skip frames that come too early (small slack so 60 Hz screens still get 60)
    const lim = this.gfx?.fpsLimit;
    if (lim && timestamp - (this.lastFrame || 0) < 1000 / lim - 2) return;
    this.lastFrame = timestamp;
    this.timer.update(timestamp);
    const dt = Math.min(0.05, this.timer.getDelta());
    if (this.mode === 'arena' && this.arena) {
      this.arena.update(dt);
      this.renderer.render(this.arena.scene, this.arena.camera);
      if (this.arena.result) this.finishArena(this.arena.result);
    } else {
      this.lobby.update(dt);
      this.renderer.render(this.lobby.scene, this.lobby.camera);
    }
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height);
    this.lobby.resize(this.width, this.height);
    if (this.arena) this.arena.resize(this.width, this.height);
  }
}
