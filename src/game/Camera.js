// Third-person orbit camera that follows the player.
import * as THREE from 'three';

export class ThirdPersonCamera {
  constructor(aspect, bounds) {
    this.camera = new THREE.PerspectiveCamera(65, aspect, 0.1, 140);
    this.yaw = 0;
    this.pitch = 0.5;
    this.dist = 7.5;
    this.target = new THREE.Vector3();
    this.shakeAmt = 0;
    this.bounds = bounds;
  }

  update(dt, focus, input, settings) {
    const sens = 0.0026 * (settings.sensitivity || 1);
    this.yaw -= input.mouse.dx * sens;
    this.pitch += input.mouse.dy * sens * (settings.invertY ? -1 : 1);
    this.pitch = Math.max(-0.25, Math.min(1.25, this.pitch));
    if (input.mouse.wheel) this.dist = Math.max(3.5, Math.min(14, this.dist + input.mouse.wheel * 0.8));
    this.target.lerp(focus, 1 - Math.exp(-dt * 12));
    const c = this.camera;
    const horiz = Math.cos(this.pitch) * this.dist;
    c.position.set(
      this.target.x + Math.sin(this.yaw) * horiz,
      this.target.y + Math.sin(this.pitch) * this.dist + 1,
      this.target.z + Math.cos(this.yaw) * horiz,
    );
    // keep the camera inside the arena walls
    const b = this.bounds;
    // 1.3 m off the walls so the camera never ends up inside the wall pipes
    c.position.x = Math.max(b.minX + 1.3, Math.min(b.maxX - 1.3, c.position.x));
    c.position.z = Math.max(b.minZ + 1.3, Math.min(b.maxZ - 1.3, c.position.z));
    c.position.y = Math.max(0.6, c.position.y);
    if (this.ceiling) c.position.y = Math.min(c.position.y, this.ceiling(c.position.x, c.position.z));
    if (this.shakeAmt > 0) {
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.5);
      c.position.x += (Math.random() - 0.5) * this.shakeAmt;
      c.position.y += (Math.random() - 0.5) * this.shakeAmt;
    }
    c.lookAt(this.target.x, this.target.y + 1, this.target.z);
  }

  // horizontal forward / right vectors for movement
  basis() {
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    return { f, r };
  }
}
