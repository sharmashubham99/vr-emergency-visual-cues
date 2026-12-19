// Procedural accident scene: a two-lane country road at dusk, the trainee's car on the
// hard shoulder, a car that has hit a tree further ahead, passing traffic.
// Everything is built from primitives, so there are no model files to download.
import * as THREE from 'three';

export const LAYOUT = {
  roadHalfWidth: 4, // lanes from x=-4 to x=4, right lane is x 0..4 (traffic drives towards -z)
  shoulderOuter: 7,
  ownCar: new THREE.Vector3(5.5, 0, 0),
  crash: new THREE.Vector3(6.2, 0, -22),
  triangleZone: new THREE.Vector3(5.2, 0, 48),
  minTriangleDistance: 35,
};

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

function box(w, h, d, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function car(color) {
  const g = new THREE.Group();
  const body = box(1.8, 0.7, 4.2, mat(color, { metalness: 0.4, roughness: 0.4 }));
  body.position.y = 0.6;
  const cabin = box(1.6, 0.6, 2.2, mat(0x223344, { transparent: true, opacity: 0.45, roughness: 0.1 }));
  cabin.position.set(0, 1.25, -0.2);
  g.add(body, cabin);
  for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 16), mat(0x111111));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.35, z);
    g.add(wheel);
  }
  // indicator lights, used for the hazard lights
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x663300, emissive: 0x000000 });
  const lamps = [];
  for (const [x, z] of [[-0.75, 2.11], [0.75, 2.11], [-0.75, -2.11], [0.75, -2.11]]) {
    const l = box(0.25, 0.15, 0.05, lampMat);
    l.position.set(x, 0.75, z);
    g.add(l);
    lamps.push(l);
  }
  g.userData.lampMat = lampMat;
  return g;
}

function person(color) {
  const g = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 8), mat(color));
  torso.position.y = 0.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), mat(0xd9a77f));
  head.position.y = 1.05;
  g.add(torso, head);
  return g;
}

function triangleMesh() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.3, 0);
  shape.lineTo(0.3, 0);
  shape.lineTo(0, 0.52);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.17, 0.07);
  hole.lineTo(0.17, 0.07);
  hole.lineTo(0, 0.37);
  hole.closePath();
  shape.holes.push(hole);
  const m = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0x440000, side: THREE.DoubleSide }),
  );
  m.castShadow = true;
  return m;
}

export function buildScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x4a5a80);
  scene.fog = new THREE.Fog(0x4a5a80, 40, 160);

  scene.add(new THREE.HemisphereLight(0xaabbee, 0x334422, 1.6));
  const sun = new THREE.DirectionalLight(0xffc79a, 1.8);
  sun.position.set(-30, 25, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 70, bottom: -70, far: 150 });
  scene.add(sun);

  // ground, road, markings
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat(0x2f4a24));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  scene.add(grass);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 400), mat(0x2a2a2e));
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.01;
  road.receiveShadow = true;
  scene.add(road);

  const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(3, 400), mat(0x4a4740));
  shoulder.rotation.x = -Math.PI / 2;
  shoulder.position.set(5.5, 0.012, 0);
  shoulder.receiveShadow = true;
  scene.add(shoulder);

  const white = new THREE.MeshBasicMaterial({ color: 0xdddddd });
  for (let z = -200; z < 200; z += 6) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 3), white);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.02, z);
    scene.add(dash);
  }
  for (const x of [-3.9, 3.9]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 400), white);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(x, 0.02, 0);
    scene.add(edge);
  }

  // trees and reflector posts along the road
  const trunkMat = mat(0x4b3621);
  const leafMat = mat(0x1f3d1a);
  for (let z = -190; z < 190; z += 9) {
    for (const side of [-1, 1]) {
      if (Math.abs(z + 22) < 5 && side === 1) continue; // keep the crash tree unique
      const x = side * (10 + ((z * 7919) % 5));
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.5), trunkMat);
      trunk.position.y = 1.25;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4, 8), leafMat);
      crown.position.y = 4;
      t.add(trunk, crown);
      t.position.set(x, 0, z);
      scene.add(t);
    }
    const post = box(0.12, 1, 0.12, mat(0xeeeeee));
    post.position.set(7.2, 0.5, z);
    scene.add(post);
  }

  const interactables = {};

  // trainee's car on the hard shoulder
  const own = car(0x2255aa);
  own.position.copy(LAYOUT.ownCar);
  scene.add(own);

  const hazardButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.06, 3),
    new THREE.MeshStandardMaterial({ color: 0xcc1111, emissive: 0x330000 }),
  );
  hazardButton.rotation.x = Math.PI / 2;
  hazardButton.position.set(LAYOUT.ownCar.x - 0.6, 1.15, LAYOUT.ownCar.z - 1.15);
  scene.add(hazardButton);
  interactables.hazardButton = hazardButton;

  const vest = box(0.5, 0.08, 0.6, new THREE.MeshStandardMaterial({ color: 0xd9ff00, emissive: 0x222800 }));
  vest.position.set(LAYOUT.ownCar.x + 0.4, 1.0, LAYOUT.ownCar.z - 0.4);
  scene.add(vest);
  interactables.vest = vest;

  const phone = box(0.09, 0.02, 0.17, new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x112244 }));
  phone.position.set(LAYOUT.ownCar.x, 1.57, LAYOUT.ownCar.z + 0.3);
  scene.add(phone);
  interactables.phone = phone;

  const trunkTriangle = triangleMesh();
  trunkTriangle.position.set(LAYOUT.ownCar.x - 0.3, 1.0, LAYOUT.ownCar.z + 2.15);
  scene.add(trunkTriangle);
  interactables.trunkTriangle = trunkTriangle;

  // a filled disc (easy to point at) with a brighter ring around the edge
  const zone = new THREE.Mesh(
    new THREE.CircleGeometry(0.8, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide }),
  );
  zone.add(
    new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    ),
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.copy(LAYOUT.triangleZone).setY(0.03);
  scene.add(zone);
  interactables.triangleZone = zone;

  const placedTriangle = triangleMesh();
  placedTriangle.position.copy(LAYOUT.triangleZone);
  placedTriangle.visible = false;
  scene.add(placedTriangle);

  // the crash: car into a tree, driver still inside
  const crashed = car(0xbbbbbb);
  crashed.position.copy(LAYOUT.crash);
  crashed.rotation.y = 0.5;
  crashed.rotation.z = 0.05;
  scene.add(crashed);
  const crashTree = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 5), trunkMat);
  crashTree.position.set(LAYOUT.crash.x + 1.4, 2.5, LAYOUT.crash.z - 2.3);
  scene.add(crashTree);
  const smoke = new THREE.Mesh(
    new THREE.SphereGeometry(0.8, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.25 }),
  );
  smoke.position.set(LAYOUT.crash.x + 0.8, 1.6, LAYOUT.crash.z - 1.8);
  scene.add(smoke);

  const casualty = person(0x884444);
  casualty.position.set(LAYOUT.crash.x - 0.4, 0.25, LAYOUT.crash.z + 0.2);
  casualty.rotation.z = 0.35;
  scene.add(casualty);
  interactables.casualty = casualty;

  // passing traffic
  const traffic = [];
  const colors = [0x993333, 0x336633, 0xcccc44, 0x555555, 0x7744aa];
  for (let i = 0; i < 5; i++) {
    const c = car(colors[i]);
    const lane = i % 2 === 0 ? 2 : -2; // right lane drives towards -z, left lane towards +z
    c.position.set(lane, 0, -180 + i * 80);
    if (lane < 0) c.rotation.y = Math.PI;
    c.userData.speed = 18 + i * 2; // m/s, ~65-90 km/h
    c.userData.dir = lane > 0 ? -1 : 1;
    scene.add(c);
    traffic.push(c);
  }

  return { scene, interactables, own, placedTriangle, smoke, traffic };
}

export function setHazards(carGroup, on, t) {
  const blink = on && Math.floor(t * 1.5) % 2 === 0;
  carGroup.userData.lampMat.emissive.setHex(blink ? 0xff8800 : 0x000000);
}

export function updateTraffic(traffic, dt, hazardsOn) {
  for (const c of traffic) {
    // drivers in the right lane slow down once they can see the hazard lights
    const slow = hazardsOn && c.userData.dir < 0 && c.position.z > -30 && c.position.z < 120 ? 0.55 : 1;
    c.position.z += c.userData.dir * c.userData.speed * slow * dt;
    if (c.position.z < -200) c.position.z = 200;
    if (c.position.z > 200) c.position.z = -200;
  }
}
