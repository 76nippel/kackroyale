import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import './styles/main.css';
import { Game } from './game/Game.js';

const root = document.getElementById('app');
try {
  const game = new Game(root);
  game.start();
  window.__kackroyale = game; // handy for debugging in the console
} catch (err) {
  console.error(err);
  root.innerHTML = `<div class="fatal"><h1>💩 Verstopfung!</h1><p>Das Spiel konnte nicht starten. WebGL wird benötigt.</p><pre>${String(err.message).replace(/</g, '&lt;')}</pre></div>`;
}
