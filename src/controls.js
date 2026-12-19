// Desktop controls: click to lock the pointer, WASD / arrows to walk, mouse to look.
// VR: the headset handles looking; the left thumbstick walks.
import * as THREE from 'three';

export class DesktopControls {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.keys = new Set();
    this.yaw = Math.PI; // start facing the crash (towards -z)... see main.js for the actual start
    this.pitch = 0;
    this.locked = false;
    this.speed = 6; // brisk walk, a little faster than real life so the session stays short

    addEventListener('keydown', (e) => this.keys.add(e.code));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    document.addEventListener('pointerlockchange', () => (this.locked = document.pointerLockElement === dom));
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0022, -1.3, 1.3);
    });
  }

  lock() {
    this.dom.requestPointerLock?.();
  }

  // Returns true if the player moved this frame.
  update(dt, rig) {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    let f = 0;
    let s = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) s += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) s -= 1;
    if (!f && !s) return false;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    rig.position.addScaledVector(fwd.multiplyScalar(f).add(right.multiplyScalar(s)).normalize(), this.speed * dt);
    return true;
  }
}

export function thumbstickMove(session, camera, rig, dt, speed = 4) {
  if (!session) return false;
  for (const src of session.inputSources) {
    if (src.handedness !== 'left' || !src.gamepad) continue;
    const [, , x = 0, y = 0] = src.gamepad.axes;
    if (Math.hypot(x, y) < 0.15) return false;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    rig.position.addScaledVector(dir, -y * speed * dt).addScaledVector(right, x * speed * dt);
    return true;
  }
  return false;
}
