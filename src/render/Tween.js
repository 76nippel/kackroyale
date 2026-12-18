// Minimal frame-driven tweens and waits for scripted sequences (async/await).
export class Tweens {
  constructor() {
    this.list = [];
    this.cancelled = false;
  }
  // onUpdate(t in 0..1) called every frame; resolves when done
  add(duration, onUpdate, ease = (t) => t) {
    return new Promise((resolve) => {
      this.list.push({ time: 0, duration: Math.max(0.0001, duration), onUpdate, ease, resolve });
    });
  }
  wait(duration) {
    return this.add(duration, () => {});
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const tw = this.list[i];
      tw.time += dt;
      const t = Math.min(1, tw.time / tw.duration);
      tw.onUpdate(tw.ease(t), dt);
      if (t >= 1) {
        this.list.splice(i, 1);
        tw.resolve();
      }
    }
  }
}
