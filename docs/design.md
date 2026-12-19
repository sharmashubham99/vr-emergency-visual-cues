# Design notes

Seminar project, University of Siegen (Design track: VR/XR, Cognitive Load Theory, Situation Awareness).

## Problem

First-aid courses teach how to secure an accident scene, but people rarely practise it under stress. In a real crash, untrained helpers often skip steps that protect themselves: they walk onto the road without a vest, put the triangle too close, or go straight to the casualty while traffic is still passing. VR lets people rehearse this safely. The open question is **how much guidance to give**. Too little, and novices freeze. Too much, and the guidance itself competes for the limited attention a stressed person has.

## Theoretical framing

**Cognitive Load Theory** (Sweller): working memory is small, and stress shrinks it further. Every on-screen element adds *extraneous* load unless it directly serves the task. So the default state of the interface is **no cues at all**. Guidance is added only when there is evidence it is needed and removed once it has done its job.

**Situation Awareness** (Endsley, 1995) has three levels: perceiving relevant elements, comprehending what they mean, and projecting what will happen next. The cue levels map onto them:

| Level | Cue | SA level it supports |
|---|---|---|
| 0 | none | trainee is coping |
| 1 | pulsing halo on the target object | **Perception**: "this thing matters" |
| 2 | + arrow above target and a dashed path on the ground | **Comprehension**: "go there, it's that one" |
| 3 | + floating panel with the step and how to do it | **Projection**: "do this, because…" |

**Ecological Interface Design / affordances** (Vicente & Rasmussen; Gibson): cues are attached to the objects in the world, not to a floating menu. The halo sits on the hazard switch itself, and the path runs along the hard shoulder the trainee should actually walk on. Cue colour is cyan, a colour that does not appear in a road scene, so it never gets confused with hazard lights, the red triangle or the yellow vest.

## Adaptation rule

`src/cues.js` estimates when the trainee is stuck from three observable signals:

1. **Time on task** without progress: thresholds at 8 s, 16 s and 26 s.
2. **Wrong actions**: trying a step out of order or stepping onto the road without a vest. Each one raises the level immediately and overrides any cooldown.
3. **Hesitation**: standing still while *not* looking at the target adds to the stuck time once it passes 4 s.

Cues step **down** one level when the trainee holds gaze on the target for 1.5 s, since they have clearly found it. A 6 s cooldown follows so the cue doesn't flicker back. The level rises one step at a time, never jumping from 0 to 3, so the change itself stays low-key.

Gaze is approximated by head direction (within 12° of the target), which works on any headset without eye tracking.

## Procedure being trained

Based on the standard German first-aid course sequence for securing an accident site (*Unfallstelle absichern*):

1. Hazard lights on
2. Hi-vis vest on, before stepping out on the road side
3. Take the warning triangle
4. Place it well before the scene, against the direction of traffic (about 100 m on country roads, 200 m on the Autobahn; shortened in the scene to keep sessions short)
5. Call 112 (where, what, how many, which injuries, wait for questions)
6. Then go to the casualty

## Study design (planned)

Within-subjects, three conditions, counterbalanced: **adaptive** cues, **static** cues (level 2 always on), **no** cues. The `condition` and `participant` URL parameters set these, e.g. `?condition=static&participant=P07`.

Measures:
- Completion time per step and in total, from the CSV log
- Errors (out-of-order attempts) and safety violations (on the road without a vest)
- Cue exposure: number of escalations and the highest level reached
- NASA-TLX after each condition for perceived workload
- SART (Situation Awareness Rating Technique) for perceived SA
- Short semi-structured interview: which cues helped, which were distracting

Hypotheses: adaptive cues give fewer safety violations than no cues and lower NASA-TLX scores than static cues, with completion times close to static.

## Limitations of the prototype

- Head direction is a rough stand-in for gaze. A headset with eye tracking would give a cleaner signal.
- Stress is not measured directly. Heart rate or electrodermal activity could feed the controller in a later version.
- Distances are shortened and the scene is stylised. It is built to compare cue strategies, not to look photorealistic.
