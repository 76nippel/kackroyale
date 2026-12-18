// Keyboard + mouse state with pointer lock (falls back to drag-to-look).
export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.just = new Set();
    this.mouse = { dx: 0, dy: 0, left: false, leftJust: false, right: false, wheel: 0 };
    this.enabled = false;
    const isTyping = (e) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName);
    window.addEventListener('keydown', (e) => {
      if (!this.enabled || isTyping(e)) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.just.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
    el.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftJust = true; }
      if (e.button === 2) this.mouse.right = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      // without pointer lock: look around while the right mouse button is held
      if (this.locked || this.mouse.right) {
        this.mouse.dx += e.movementX || 0;
        this.mouse.dy += e.movementY || 0;
      }
    });
    el.addEventListener('wheel', (e) => { if (this.enabled) this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  }

  get locked() {
    return document.pointerLockElement === this.el;
  }

  requestLock() {
    try {
      const r = this.el.requestPointerLock?.();
      if (r && r.catch) r.catch(() => {});
    } catch { /* not supported: drag-to-look still works */ }
  }

  releaseLock() {
    if (this.locked) document.exitPointerLock();
  }

  down(code) {
    return this.keys.has(code);
  }

  pressed(code) {
    return this.just.has(code);
  }

  endFrame() {
    this.just.clear();
    this.mouse.dx = this.mouse.dy = this.mouse.wheel = 0;
    this.mouse.leftJust = false;
  }

  reset() {
    this.keys.clear();
    this.just.clear();
    this.mouse.left = this.mouse.right = false;
    this.endFrame();
  }
}
