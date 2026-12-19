// First start: Mama brings food, then the player makes the first Kackwurst for real in the Füttern tab.
import * as THREE from 'three';
import { buildHuman } from './HumanModel.js';
import { disposeObject, mat } from '../render/ps1.js';

const MAMA = {
  head: 'ei', face: 'rouge', eyes: 'klein', nose: 'knolle', mouth: 'grinsen', hair: 'afro', beard: 'keiner',
  clothing: 'latzhose', shoes: 'latschen', accessory: 'brille',
  skinColor: '#f0c8a0', hairColor: '#c8c8d0', eyeColor: '#3a6a3a', shirtColor: '#d86a9a', pantsColor: '#5a7ab8', shoeColor: '#7a3a2a',
  height: 0.95, belly: 1.3,
};

function plate() {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.05, 10), mat('#f4f4ea'));
  g.add(p);
  ['#c86a2a', '#e8d040', '#7a4a21'].forEach((c, i) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), mat(c));
    f.position.set(Math.cos(i * 2.1) * 0.13, 0.07, Math.sin(i * 2.1) * 0.13);
    g.add(f);
  });
  return g;
}

// one dialog line; resolves on Weiter/Enter/Space, or skips the rest via the skip button
function say(root, who, text, state) {
  return new Promise((resolve) => {
    if (state.skip) return resolve();
    const box = document.createElement('div');
    box.className = 'intro-box';
    box.innerHTML = `${who ? '<b></b>' : ''}<p></p><div class="intro-btns"><button class="btn small" data-a="skip">Intro überspringen</button><button class="btn primary" data-a="next">Weiter ▶</button></div>`;
    if (who) box.querySelector('b').textContent = who;
    box.querySelector('p').textContent = text;
    root.appendChild(box);
    const done = (skip) => {
      if (skip) state.skip = true;
      window.removeEventListener('keydown', key);
      box.remove();
      resolve();
    };
    const key = (e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); done(false); } };
    window.addEventListener('keydown', key);
    box.addEventListener('click', (e) => { const a = e.target.dataset.a; if (a) done(a === 'skip'); });
  });
}

export async function playIntro(game) {
  const lobby = game.lobby;
  const root = game.ui.root;
  const state = { skip: false };
  lobby.busy = true;
  game.ui.showScreen('none');
  lobby.setPreset('feed');
  const mama = buildHuman({ ...game.save.human, ...MAMA });
  const dish = plate();
  dish.position.set(0, 1.05, 0.45);
  mama.add(dish);
  mama.position.set(-7, lobby.floorY, 0.7);
  mama.rotation.y = Math.PI / 2;
  lobby.scene.add(mama);
  const walk = (from, to, time) => lobby.tweens.add(time, (t) => {
    mama.position.x = from + (to - from) * t;
    mama.position.y = lobby.floorY + Math.abs(Math.sin(t * time * 9)) * 0.06;
  });
  try {
    await say(root, '', 'Irgendwo in einer kleinen Wohnung … ein Magen knurrt.', state);
    game.audio.play('gurgle');
    if (!state.skip) await walk(-7, -1.5, 2.2);
    mama.rotation.y = 0.6;
    await say(root, 'Mama', 'Junge! Du hast seit Stunden nichts gegessen. Ich hab dir was gekocht!', state);
    if (!state.skip) {
      // the plate goes down on the feeding spot
      mama.remove(dish);
      dish.position.set(-0.7, 1.0, 0.6);
      lobby.scene.add(dish);
      game.audio.play('pickup');
    }
    await say(root, 'Mama', 'Und danach spülst du ordentlich, hörst du? Nicht wieder so eine Sauerei wie letztes Mal!', state);
    mama.rotation.y = -Math.PI / 2;
    if (!state.skip) await walk(-1.5, -7, 1.6);
    await say(root, '', 'Dein Bauch grummelt gewaltig … Leg das Essen in die Futterplätze und drück PRODUZIEREN. Gleich kommt deine erste Kackwurst!', state);
  } finally {
    mama.removeFromParent();
    dish.removeFromParent();
    disposeObject(mama);
    disposeObject(dish);
    lobby.busy = false;
  }
}
