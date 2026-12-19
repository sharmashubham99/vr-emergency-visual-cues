import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';

import { CueController } from './cues.js';
import { CueRenderer, drawPanel, textSprite } from './cueRenderer.js';
import { DesktopControls, thumbstickMove } from './controls.js';
import { SessionLog } from './logger.js';
import { LAYOUT, buildScene, setHazards, updateTraffic } from './scene.js';
import { TASKS, TaskRunner } from './tasks.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---- renderer, camera, rig -------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 400);
camera.position.y = 1.7; // eye height on desktop; in VR the headset sets it
const rig = new THREE.Group();
rig.add(camera);

const world = buildScene();
const { scene, interactables } = world;
scene.add(rig);

const START = { x: 9.2, z: 2.2, yaw: Math.PI / 2 - 0.5 }; // passenger side, off the road, facing the car
const controls = new DesktopControls(camera, renderer.domElement);
const cueRenderer = new CueRenderer(scene);

// in-headset HUD (the DOM overlay is not visible in VR)
const vrHud = textSprite();
vrHud.scale.set(0.9, 0.28, 1);
vrHud.position.set(0, -0.35, -1.2);
vrHud.visible = false;
camera.add(vrHud);

// ---- VR controllers --------------------------------------------------------
const controllerFactory = new XRControllerModelFactory();
const controllers = [0, 1].map((i) => {
  const c = renderer.xr.getController(i);
  const ray = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  );
  ray.scale.z = 4;
  c.add(ray);
  c.addEventListener('selectstart', () => tryInteract(c));
  rig.add(c);
  const grip = renderer.xr.getControllerGrip(i);
  grip.add(controllerFactory.createControllerModel(grip));
  rig.add(grip);
  return c;
});
renderer.xr.addEventListener('sessionstart', () => {
  camera.position.y = 0;
  vrHud.visible = true;
  if (!state) start();
});
renderer.xr.addEventListener('sessionend', () => {
  camera.position.y = 1.7;
  vrHud.visible = false;
});

// ---- session state ---------------------------------------------------------
let state = null;

function start() {
  const condition = $('condition').value;
  const participant = $('participant').value.trim() || 'anon';
  state = {
    t: 0,
    runner: new TaskRunner(),
    cues: new CueController(condition),
    log: new SessionLog(condition, participant),
    hazardsOn: false,
    wearingVest: false,
    carrying: false,
    onRoad: false,
    finished: false,
  };
  rig.position.set(START.x, 0, START.z);
  controls.yaw = START.yaw;
  controls.pitch = -0.15;
  resetProps();
  state.log.add(0, 'start', state.runner.current.id, condition);
  $('start').hidden = true;
  $('end').hidden = true;
  $('hud').hidden = false;
  updateHud();
  if (!renderer.xr.isPresenting) controls.lock();
}

function resetProps() {
  for (const k of ['vest', 'trunkTriangle', 'phone', 'triangleZone']) interactables[k].visible = true;
  world.placedTriangle.visible = false;
}

// ---- interaction -----------------------------------------------------------
const raycaster = new THREE.Raycaster();
const REACH = { triangleZone: 2.5, casualty: 3.2, default: 3.5 };
const LABELS = {
  hazardButton: 'hazard light switch',
  vest: 'hi-vis vest',
  trunkTriangle: 'warning triangle',
  triangleZone: 'place triangle here',
  phone: 'phone',
  casualty: 'injured driver',
};

function idOf(obj) {
  while (obj) {
    const id = Object.keys(interactables).find((k) => interactables[k] === obj);
    if (id) return id;
    obj = obj.parent;
  }
  return null;
}

function pick(origin, direction) {
  raycaster.set(origin, direction);
  raycaster.far = 6;
  const targets = Object.values(interactables).filter((o) => o.visible);
  const hit = raycaster.intersectObjects(targets, true)[0];
  if (!hit) return null;
  const id = idOf(hit.object);
  const reach = REACH[id] ?? REACH.default;
  const playerPos = new THREE.Vector3();
  camera.getWorldPosition(playerPos);
  const flat = Math.hypot(hit.point.x - playerPos.x, hit.point.z - playerPos.z);
  return flat <= reach ? id : null;
}

function cameraRay() {
  const o = new THREE.Vector3();
  const d = new THREE.Vector3();
  camera.getWorldPosition(o);
  camera.getWorldDirection(d);
  return [o, d];
}

function tryInteract(controller) {
  if (!state || state.finished) return;
  let id;
  if (controller) {
    const o = new THREE.Vector3().setFromMatrixPosition(controller.matrixWorld);
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(new THREE.Quaternion()));
    id = pick(o, d);
  } else {
    id = pick(...cameraRay());
  }
  if (!id) return;
  if (id === 'triangleZone' && !state.carrying) return toast('You need the warning triangle first.');

  const task = state.runner.current;
  const res = state.runner.interact(id, state.t);
  if (res.ok) {
    applyEffect(id);
    state.log.add(state.t, 'task_done', task.id);
    state.cues.onTaskChanged(state.t);
    if (state.runner.finished) return finish();
    state.log.add(state.t, 'task_start', state.runner.current.id);
    toast(`Done: ${task.title}`, 'good');
  } else if (res.violation) {
    state.cues.onError(state.t);
    state.log.add(state.t, 'error', task.id, id, res.violation.code);
    toast(`Not yet. ${task.why}`, 'warn');
  }
  updateHud();
}

function applyEffect(id) {
  switch (id) {
    case 'hazardButton':
      state.hazardsOn = true;
      break;
    case 'vest':
      state.wearingVest = true;
      interactables.vest.visible = false;
      break;
    case 'trunkTriangle':
      state.carrying = true;
      interactables.trunkTriangle.visible = false;
      break;
    case 'triangleZone':
      state.carrying = false;
      interactables.triangleZone.visible = false;
      world.placedTriangle.visible = true;
      break;
    case 'phone':
      interactables.phone.visible = false;
      toast('112: "Where are you, what happened, how many injured?" You give the details. Help is on its way.', 'good', 5000);
      break;
  }
}

addEventListener('keydown', (e) => {
  if (e.code === 'KeyE') tryInteract();
});
renderer.domElement.addEventListener('mousedown', () => {
  if (!state || state.finished) return;
  if (!controls.locked) return controls.lock();
  tryInteract();
});

// ---- HUD -------------------------------------------------------------------
let toastTimer;
function toast(msg, kind = 'info', ms = 3000) {
  const el = $('toast');
  el.textContent = msg;
  el.className = `toast ${kind}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
  if (renderer.xr.isPresenting) drawPanel(vrHud, kind === 'warn' ? 'Not yet' : 'Update', msg);
}

function updateHud() {
  const r = state.runner;
  const step = Math.min(r.index + 1, TASKS.length);
  $('step').textContent = `Step ${step} of ${TASKS.length}`;
  $('task').textContent = r.current ? r.current.title : 'Scene secured';
  $('vest-status').textContent = state.wearingVest ? 'Vest on' : 'No vest';
  $('vest-status').className = state.wearingVest ? 'chip ok' : 'chip';
  if (renderer.xr.isPresenting && r.current) drawPanel(vrHud, `Step ${step}/${TASKS.length}`, r.current.title);
}

function finish() {
  state.finished = true;
  document.exitPointerLock?.();
  const s = state.log.summary();
  $('summary').innerHTML = `
    <tr><th>Total time</th><td>${s.totalSeconds.toFixed(1)} s</td></tr>
    <tr><th>Steps out of order</th><td>${s.errors}</td></tr>
    <tr><th>Safety violations</th><td>${s.violations}</td></tr>
    <tr><th>Cue escalations</th><td>${s.cueEscalations} (highest level ${s.maxCueLevel})</td></tr>
    <tr><th>Condition</th><td>${s.condition}</td></tr>`;
  $('hud').hidden = true;
  $('end').hidden = false;
  if (renderer.xr.isPresenting) drawPanel(vrHud, 'Scene secured', `Finished in ${s.totalSeconds.toFixed(0)} s. Take off the headset to see your results.`);
}

$('download').addEventListener('click', () => {
  const blob = new Blob([state.log.toCSV()], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `session_${state.log.participant}_${state.log.condition}.csv`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
});
$('go').addEventListener('click', start);
$('again').addEventListener('click', start);
if (params.get('condition')) $('condition').value = params.get('condition');
if (params.get('participant')) $('participant').value = params.get('participant');

const vrButton = VRButton.createButton(renderer);
$('vr-slot').appendChild(vrButton);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---- main loop -------------------------------------------------------------
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
const box = new THREE.Box3();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  updateTraffic(world.traffic, dt, state?.hazardsOn);
  setHazards(world.own, state?.hazardsOn, t);
  world.smoke.scale.setScalar(1 + 0.2 * Math.sin(t * 1.3));

  if (state && !state.finished) {
    state.t += dt;
    const moved = renderer.xr.isPresenting
      ? thumbstickMove(renderer.xr.getSession(), camera, rig, dt)
      : controls.update(dt, rig);

    // keep the trainee within the scene
    rig.position.x = THREE.MathUtils.clamp(rig.position.x, -8, 12);
    rig.position.z = THREE.MathUtils.clamp(rig.position.z, -60, 70);

    // safety check: walking onto the carriageway without the vest
    camera.getWorldPosition(tmp);
    const onRoad = tmp.x < LAYOUT.roadHalfWidth;
    if (onRoad && !state.onRoad && !state.wearingVest) {
      const v = state.runner.flag('road_without_vest', state.t);
      state.log.add(state.t, 'violation', state.runner.current?.id ?? '', '', v.code);
      state.cues.onError(state.t);
      toast('You are on the road without the hi-vis vest. Drivers will see you late.', 'warn', 4000);
    }
    state.onRoad = onRoad;

    // is the trainee looking at the current target?
    const task = state.runner.current;
    const target = task && interactables[task.target];
    let gaze = false;
    if (target) {
      box.setFromObject(target).getCenter(tmp);
      const eye = new THREE.Vector3();
      const dir = new THREE.Vector3();
      camera.getWorldPosition(eye);
      camera.getWorldDirection(dir);
      const to = tmp.clone().sub(eye);
      gaze = to.length() < 60 && dir.angleTo(to) < THREE.MathUtils.degToRad(12);
    }

    const before = state.cues.level;
    const level = state.cues.update({ t: state.t, dt, gazeOnTarget: gaze, moving: moved });
    if (level !== before) state.log.add(state.t, 'cue', task?.id ?? '', level, before);

    camera.getWorldPosition(tmp);
    cueRenderer.update(level, target, task, tmp, t);

    // hover prompt (desktop)
    if (!renderer.xr.isPresenting) {
      const hover = pick(...cameraRay());
      $('prompt').hidden = !hover;
      if (hover) $('prompt').textContent = `E / click: ${LABELS[hover]}`;
    }
  } else {
    cueRenderer.update(0, null, null, tmp, t);
  }

  renderer.render(scene, camera);
});

// expose a tiny hook for automated smoke tests
window.__vrcues = { get state() { return state; }, start, interact: tryInteract, rig, controls, interactables };
