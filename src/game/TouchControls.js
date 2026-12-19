// On-screen controls for phones and tablets. They feed the normal Input object (virtual keys + mouse),
// so the arena code does not know whether it is played with touch or keyboard.
export const isTouch = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

const BUTTONS = [
  ['attack', 'HAU', null],
  ['jump', 'SPRUNG', 'Space'],
  ['roll', 'ROLLE', 'KeyC'],
  ['sprint', 'SPRINT', 'ShiftLeft'],
  ['special', 'E', 'KeyE'],
  ['active', 'Q', 'KeyQ'],
];

export class TouchControls {
  constructor(hudEl, input) {
    this.input = input;
    this.el = document.createElement('div');
    this.el.className = 'touch';
    this.el.innerHTML = `
      <div class="t-look"></div>
      <div class="t-stick"><i></i></div>
      <div class="t-btns">${BUTTONS.map(([id, label]) => `<button class="t-btn t-${id}" data-t="${id}">${label}</button>`).join('')}</div>
      <div class="t-team">${[1, 2, 3].map((n) => `<button class="t-btn small" data-key="Digit${n}">${n}</button>`).join('')}<button class="t-btn small" data-key="Escape">II</button></div>`;
    hudEl.appendChild(this.el);
    this.stick = this.el.querySelector('.t-stick');
    this.knob = this.stick.querySelector('i');
    this.stickId = null;
    this.lookId = null;
    this.bind();
  }

  press(code, down) {
    const k = this.input;
    if (down) { if (!k.keys.has(code)) k.just.add(code); k.keys.add(code); } else k.keys.delete(code);
  }

  // joystick → WASD (with a dead zone)
  setStick(dx, dy) {
    const r = 46;
    const len = Math.hypot(dx, dy);
    const s = len > r ? r / len : 1;
    this.knob.style.transform = `translate(${dx * s}px, ${dy * s}px)`;
    const dead = 12;
    this.press('KeyW', dy < -dead);
    this.press('KeyS', dy > dead);
    this.press('KeyA', dx < -dead);
    this.press('KeyD', dx > dead);
  }

  bind() {
    const opt = { passive: false };
    const stickStart = (e) => {
      const t = e.changedTouches[0];
      this.stickId = t.identifier;
      const b = this.stick.getBoundingClientRect();
      this.center = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      this.setStick(t.clientX - this.center.x, t.clientY - this.center.y);
      e.preventDefault();
    };
    this.stick.addEventListener('touchstart', stickStart, opt);
    const look = this.el.querySelector('.t-look');
    look.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      this.lookId = t.identifier;
      this.last = { x: t.clientX, y: t.clientY };
      e.preventDefault();
    }, opt);
    window.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stickId) this.setStick(t.clientX - this.center.x, t.clientY - this.center.y);
        if (t.identifier === this.lookId) {
          this.input.mouse.dx += (t.clientX - this.last.x) * 2.2;
          this.input.mouse.dy += (t.clientY - this.last.y) * 2.2;
          this.last = { x: t.clientX, y: t.clientY };
        }
      }
    }, opt);
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stickId) { this.stickId = null; this.setStick(0, 0); }
        if (t.identifier === this.lookId) this.lookId = null;
      }
    };
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    for (const b of this.el.querySelectorAll('[data-t], [data-key]')) {
      const def = BUTTONS.find((x) => x[0] === b.dataset.t);
      const code = b.dataset.key || def?.[2];
      const down = (e) => {
        e.preventDefault();
        b.classList.add('on');
        if (b.dataset.t === 'attack') { this.input.mouse.left = true; this.input.mouse.leftJust = true; } else this.press(code, true);
      };
      const up = (e) => {
        e.preventDefault();
        b.classList.remove('on');
        if (b.dataset.t === 'attack') this.input.mouse.left = false; else this.press(code, false);
      };
      b.addEventListener('touchstart', down, opt);
      b.addEventListener('touchend', up, opt);
      b.addEventListener('touchcancel', up, opt);
    }
  }
}
