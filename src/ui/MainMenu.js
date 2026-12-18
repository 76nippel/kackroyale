// Title screen.
import { el } from './dom.js';
import { dexProgress } from '../creatures/Kackdex.js';
import { SPECIES_LIST } from '../creatures/CreatureDatabase.js';

export class MainMenu {
  constructor(ui) {
    this.ui = ui;
    this.el = el(`
      <div class="menu hidden">
        <div class="menu-title">
          <div class="logo-poop">💩</div>
          <h1>KACKROYALE</h1>
          <h2>THE LAST SHIT</h2>
        </div>
        <div class="menu-buttons">
          <button class="btn big" data-a="play">SPIELEN</button>
          <button class="btn" data-a="kackdex">KACKDEX</button>
          <button class="btn" data-a="help">STEUERUNG &amp; ANLEITUNG</button>
          <button class="btn" data-a="options">OPTIONEN</button>
        </div>
        <div class="menu-foot"></div>
      </div>`);
    ui.root.appendChild(this.el);
    this.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      const g = ui.game;
      g.audio.unlock();
      g.audio.play('click');
      if (a === 'play') g.goLobby('mensch');
      if (a === 'kackdex') g.goLobby('kackdex');
      if (a === 'options') g.goLobby('optionen');
      if (a === 'help') this.showHelp();
    });
  }

  refresh() {
    const s = this.ui.game.save;
    const dp = dexProgress(s);
    const best = s.highscores[0]?.score ?? 0;
    this.el.querySelector('.menu-foot').textContent = `Kackdex ${dp.found}/${dp.total} (${dp.percent}%) · Highscore ${best} · 🪙 ${s.currency} · 💠 ${s.crystals}`;
  }

  showHelp() {
    this.ui.modal(`
      <h3>So funktioniert KACKROYALE</h3>
      <ol class="help">
        <li><b>Mensch customizen</b> – in der Lobby unter „Customizing“.</li>
        <li><b>Füttern</b> – Lebensmittel in die Futterplätze legen. Die Zutaten bestimmen Art, Werte, Mutationen und Eigenschaften der Kackwurst.</li>
        <li><b>PRODUZIEREN</b> – dein Mensch frisst, bläht sich auf und … PLOPP.</li>
        <li><b>Arena</b> – 5 Biome mit eigenen Gegnern, Gefahren, Events und Bossen. Besiege den Boss eines Bioms, um das nächste freizuschalten.</li>
        <li><b>Shop</b> – Kackcoins 🪙 und Mutationskristalle 💠 ausgeben: Kapseln, Futter, Materialien, Skins, Accessoires, Booster, Tages- und Wochenangebote.</li>
        <li><b>Fusionslabor</b> – zwei Kreaturen verschmelzen. Jede Fusion bekommt einen einzigartigen Namen. Kristalle und Fusionsmaterialien verbessern die Chancen.</li>
        <li><b>Evolutionslabor</b> – Kreaturen füttern, entwickeln, mutieren und vergleichen.</li>
        <li><b>Aufgaben</b> – tägliche und wöchentliche Aufgaben mit Belohnungen.</li>
        <li><b>Kackdex</b> – sammle alle ${SPECIES_LIST.length} Arten. Mutationskombinationen erzeugen geheime Spezialformen!</li>
      </ol>
      <h3>Arena-Steuerung</h3>
      <p>WASD bewegen · Maus umsehen (Klick fängt die Maus, ohne Fangen: rechte Maustaste halten) · Linksklick angreifen, jeder 3. Treffer ist ein Slam · Leertaste Furz-Jump, in der Luft nochmal = Doppel-Furz, harte Landung = Stampfer · Shift Sprint · E Spezialfähigkeit · Mausrad Zoom · Esc oder P Pause</p>
      <p class="muted">Tipp: Die rissige Wand im Norden verbirgt etwas … und in jeder Arena liegen 3 versteckte Kristalle.</p>
      <div class="row end"><button class="btn" data-m="ok">Alles klar</button></div>`);
  }
}
