// Task model for securing an accident scene (German "Unfallstelle absichern").
// Pure logic: no three.js, so it is unit tested in Node.
//
// Order matters for safety: hazard lights and the hi-vis vest come before stepping
// onto the road, the warning triangle goes out before you turn to the casualty.

export const TASKS = [
  {
    id: 'hazards',
    target: 'hazardButton',
    title: 'Switch on the hazard lights',
    hint: 'Press the red triangle button on your car\'s dashboard.',
    why: 'Warns traffic behind you before anyone gets out of the car.',
  },
  {
    id: 'vest',
    target: 'vest',
    title: 'Put on the high-visibility vest',
    hint: 'The yellow vest is on the passenger seat of your car. Put it on before you step onto the road.',
    why: 'Drivers see you up to three times earlier.',
  },
  {
    id: 'triangle_take',
    target: 'trunkTriangle',
    title: 'Take the warning triangle from the boot',
    hint: 'Open the boot at the back of your car and pick up the triangle.',
    why: 'You need it to warn traffic well before the bend.',
  },
  {
    id: 'triangle_place',
    target: 'triangleZone',
    title: 'Place the triangle well behind the scene',
    hint: 'Walk back along the hard shoulder, against the traffic, to the marked spot and set the triangle down.',
    why: 'On a country road the rule is about 100 m (200 m on the Autobahn). At 100 km/h a car needs roughly 80 m to stop.',
  },
  {
    id: 'call',
    target: 'phone',
    title: 'Call 112',
    hint: 'Your phone is on the roof of your car. Say where, what happened, how many injured, what injuries, then wait for questions.',
    why: 'Help is on the way while you start first aid.',
  },
  {
    id: 'casualty',
    target: 'casualty',
    title: 'Check on the casualty',
    hint: 'Go to the crashed car and speak to the driver. Check if they respond.',
    why: 'Now the scene is safe enough for you to help.',
  },
];

// Things the trainee can do wrong, and why it matters. Used for feedback and the log.
export const VIOLATIONS = {
  road_without_vest: 'Stepped onto the road without the hi-vis vest',
  out_of_order: 'Tried a step before the steps that make it safe',
};

export class TaskRunner {
  constructor(tasks = TASKS) {
    this.tasks = tasks;
    this.index = 0;
    this.done = new Set();
    this.violations = [];
  }

  get current() {
    return this.tasks[this.index] ?? null;
  }

  get finished() {
    return this.index >= this.tasks.length;
  }

  get progress() {
    return this.done.size / this.tasks.length;
  }

  // Returns { ok, task?, violation? }.
  interact(targetId, t) {
    if (this.finished) return { ok: false };
    const cur = this.current;
    if (targetId === cur.target) {
      this.done.add(cur.id);
      this.index += 1;
      return { ok: true, task: cur, next: this.current };
    }
    const laterIdx = this.tasks.findIndex((x) => x.target === targetId);
    if (laterIdx > this.index) {
      return { ok: false, violation: this.flag('out_of_order', t, targetId) };
    }
    return { ok: false };
  }

  flag(code, t, detail = '') {
    const v = { code, message: VIOLATIONS[code], t, detail };
    this.violations.push(v);
    return v;
  }
}
