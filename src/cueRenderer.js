// Draws the cue levels decided by CueController.
//   L1 GLOW  pulsing halo around the target (perception)
//   L2 PATH  + bobbing arrow above the target and a dashed ground path from the trainee (comprehension)
//   L3 TEXT  + a floating instruction panel next to the target (projection: what to do and why)
import * as THREE from 'three';
import { LEVELS } from './cues.js';

const CUE_COLOR = 0x33ddff; // cyan: stands out from the red/orange/yellow of the scene itself

export function textSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(3.2, 1, 1);
  sprite.renderOrder = 10;
  sprite.userData = { canvas, tex, text: '' };
  return sprite;
}

export function drawPanel(sprite, title, hint) {
  const key = title + hint;
  if (sprite.userData.text === key) return;
  sprite.userData.text = key;
  const { canvas, tex } = sprite.userData;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(8, 20, 30, 0.85)';
  ctx.beginPath();
  ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 28);
  ctx.fill();
  ctx.strokeStyle = '#33ddff';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(title, 44, 90);
  ctx.font = '38px system-ui, sans-serif';
  ctx.fillStyle = '#cfefff';
  // simple word wrap
  const words = hint.split(' ');
  let line = '';
  let y = 160;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > canvas.width - 88) {
      ctx.fillText(line, 44, y);
      line = w;
      y += 50;
    } else line = test;
  }
  ctx.fillText(line, 44, y);
  tex.needsUpdate = true;
}

export class CueRenderer {
  constructor(scene) {
    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: CUE_COLOR, transparent: true, opacity: 0.25, depthWrite: false }),
    );
    this.arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.25, 0.6, 16),
      new THREE.MeshBasicMaterial({ color: CUE_COLOR }),
    );
    this.arrow.rotation.x = Math.PI; // point down
    const pathGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.path = new THREE.Line(
      pathGeom,
      new THREE.LineDashedMaterial({ color: CUE_COLOR, dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.9 }),
    );
    this.panel = textSprite();
    for (const o of [this.halo, this.arrow, this.path, this.panel]) {
      o.visible = false;
      scene.add(o);
    }
    this._box = new THREE.Box3();
    this._center = new THREE.Vector3();
    this._size = new THREE.Vector3();
  }

  update(level, target, task, playerPos, t) {
    const show = target && task;
    this.halo.visible = show && level >= LEVELS.GLOW;
    this.arrow.visible = this.path.visible = show && level >= LEVELS.PATH;
    this.panel.visible = show && level >= LEVELS.TEXT;
    if (!show) return;

    this._box.setFromObject(target).getCenter(this._center);
    this._box.getSize(this._size);
    const radius = THREE.MathUtils.clamp(this._size.length() * 0.6, 0.3, 1.2);

    if (this.halo.visible) {
      const pulse = 1 + 0.15 * Math.sin(t * 5);
      this.halo.position.copy(this._center);
      this.halo.scale.setScalar(radius * pulse);
      this.halo.material.opacity = 0.18 + 0.12 * (0.5 + 0.5 * Math.sin(t * 5));
    }
    if (this.arrow.visible) {
      this.arrow.position.set(this._center.x, this._box.max.y + 0.6 + 0.15 * Math.sin(t * 3), this._center.z);
      const from = new THREE.Vector3(playerPos.x, 0.05, playerPos.z);
      const to = new THREE.Vector3(this._center.x, 0.05, this._center.z);
      this.path.geometry.setFromPoints([from, to]);
      this.path.computeLineDistances();
    }
    if (this.panel.visible) {
      drawPanel(this.panel, task.title, task.hint);
      this.panel.position.set(this._center.x, this._box.max.y + 1.2, this._center.z);
    }
  }
}
