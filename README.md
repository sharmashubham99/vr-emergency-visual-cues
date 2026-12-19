# Adaptive Visual Cues for Emergency Securing

A WebXR prototype for practising how to **secure a road accident scene** before giving first aid. Visual guidance appears **only when the trainee seems stuck** and fades once they have found what they need. The idea is to give help without adding to the load on a stressed person.

Runs in the browser on desktop (mouse + keyboard) and in VR headsets that support WebXR (Meta Quest browser, or a PC VR headset with Chrome).

![Cue level 3: halo, arrow, ground path and instruction panel on the hazard light switch](docs/img/cue-level-3.png)

Seminar project at the University of Siegen (Design track: VR/XR, Cognitive Load Theory, Situation Awareness). The design rationale, adaptation rule and study plan are in **[docs/design.md](docs/design.md)**.

## What the trainee does

You arrive first at a crash on a country road at dusk. Your car is on the hard shoulder and traffic is still passing. In order:

1. Switch on the hazard lights
2. Put on the hi-vis vest, before stepping onto the road
3. Take the warning triangle from the boot
4. Walk back against the traffic and place it at the marked spot
5. Call 112
6. Go to the injured driver

Trying a later step too early, or walking onto the carriageway without the vest, is logged as an error and makes the guidance step up.

## Adaptive cues

| Level | What appears | Triggered by |
|---|---|---|
| 0 | nothing | default |
| 1 | pulsing cyan halo on the target | ~8 s without progress, or 1 error |
| 2 | + arrow and dashed ground path | ~16 s, or 2 errors |
| 3 | + floating instruction panel | ~26 s, or 3 errors |

Standing still while looking elsewhere speeds this up. Looking at the target for 1.5 s steps the cue back down. Two control conditions are built in for comparison: **static** (level 2 always on) and **none**.

## Run it

```bash
git clone https://github.com/sharmashubham99/vr-emergency-visual-cues.git
cd vr-emergency-visual-cues
npm install
npm run dev          # http://localhost:5173
npm test             # cue logic, task order, CSV export
npm run build        # static site in dist/
```

**Desktop:** click to capture the mouse, `W A S D` to walk, `E` or click to interact, `Esc` to release the mouse.

**VR:** open the page in the headset browser and press *Enter VR*. Point and pull the trigger to interact, and use the left thumbstick to walk. WebXR needs HTTPS (or localhost). The GitHub Pages deployment below gives you an HTTPS link you can open on a Quest. For a dev server on your network, use `npm run dev -- --host` with an HTTPS tunnel.

**Study mode:** `?condition=adaptive|static|none&participant=P07` pre-fills the start screen. At the end you can download a CSV log with every task start and finish, every cue change, error and violation, all time-stamped.

```
participant,condition,t,type,task,value,detail
P07,adaptive,0,start,hazards,adaptive,
P07,adaptive,8.01,cue,hazards,1,0
P07,adaptive,10.62,task_done,hazards,,
...
```

## Deploy to GitHub Pages

The included workflow (`.github/workflows/pages.yml`) builds and publishes on every push to `main`. Enable it once under **Settings → Pages → Source: GitHub Actions**. The app will then be live at `https://sharmashubham99.github.io/vr-emergency-visual-cues/`.

## Code

| File | Purpose |
|---|---|
| `src/cues.js` | adaptive cue controller (pure logic, unit tested) |
| `src/tasks.js` | task sequence and safety rules (pure logic, unit tested) |
| `src/logger.js` | session log and CSV export |
| `src/cueRenderer.js` | draws halo, arrow, path and text panel in three.js |
| `src/scene.js` | procedural road scene, cars, traffic, props (no model files) |
| `src/controls.js` | desktop pointer-lock controls and VR thumbstick locomotion |
| `src/main.js` | wires everything together: interaction, HUD, VR controllers, main loop |

Built with [three.js](https://threejs.org) and [Vite](https://vitejs.dev). No backend.

## Licence

MIT
