// Adaptive visual cue controller.
//
// Design rationale (see docs/design.md):
// - Cognitive Load Theory: under stress, every extra element competes for working
//   memory. So the default is NO cue, and the system only adds guidance when there
//   are signs the trainee is stuck.
// - Situation Awareness (Endsley): cue levels map to the three SA levels.
//     L1 perception    -> the target glows, nothing else
//     L2 comprehension -> plus an arrow and a ground path showing where to go
//     L3 projection    -> plus a short text instruction saying what to do and why
// - Cues step back down as soon as the trainee is clearly attending to the target
//   (sustained gaze), so guidance fades instead of piling up.
//
// The controller is pure: feed it observations each frame, read back `level`.

export const LEVELS = { NONE: 0, GLOW: 1, PATH: 2, TEXT: 3 };

export const DEFAULTS = {
  // seconds of no progress on the current task before escalating to L1/L2/L3
  stuckThresholds: [8, 16, 26],
  // wrong interactions count as strong evidence of confusion
  errorsPerLevel: 1,
  // seconds of standing still (and not looking at the target) that count as hesitation
  idleBoost: 4,
  // seconds of continuous gaze on the target that let the cue step down one level
  gazeToRelax: 1.5,
  // after relaxing, wait this long before escalating again
  cooldown: 6,
};

export class CueController {
  // mode: 'adaptive' | 'static' | 'none'
  constructor(mode = 'adaptive', options = {}) {
    this.mode = mode;
    this.opt = { ...DEFAULTS, ...options };
    this.reset(0);
    this.events = [];
  }

  reset(t) {
    this.taskStart = t;
    this.errors = 0;
    this.level = this.mode === 'static' ? LEVELS.PATH : LEVELS.NONE;
    this.gazeTime = 0;
    this.idleTime = 0;
    this.relaxedUntil = -Infinity;
    this.floor = LEVELS.NONE; // level reached by evidence; relaxing only lowers the shown level
  }

  onTaskChanged(t) {
    this.reset(t);
  }

  onError(t) {
    this.errors += 1;
    this.relaxedUntil = -Infinity; // an error overrides the cooldown
    this.update({ t, dt: 0, gazeOnTarget: false, moving: true });
  }

  // obs: { t, dt, gazeOnTarget: bool, moving: bool }
  update({ t, dt, gazeOnTarget, moving }) {
    if (this.mode !== 'adaptive') return this.level;

    this.gazeTime = gazeOnTarget ? this.gazeTime + dt : 0;
    this.idleTime = !moving && !gazeOnTarget ? this.idleTime + dt : 0;

    const stuck = t - this.taskStart + (this.idleTime > this.opt.idleBoost ? this.idleTime : 0);
    const byTime = this.opt.stuckThresholds.filter((s) => stuck >= s).length;
    const byErrors = Math.floor(this.errors / this.opt.errorsPerLevel);
    const evidence = Math.min(LEVELS.TEXT, Math.max(byTime, byErrors));

    const prev = this.level;
    if (this.gazeTime >= this.opt.gazeToRelax && this.level > LEVELS.NONE) {
      // They have found it. Step back one level and hold off escalating for a while.
      this.level -= 1;
      this.gazeTime = 0;
      this.relaxedUntil = t + this.opt.cooldown;
      this.floor = this.level;
    } else if (evidence > this.floor && t >= this.relaxedUntil) {
      this.floor = evidence;
      this.level = Math.max(this.level, Math.min(evidence, this.level + 1));
    }
    if (this.level !== prev) this.events.push({ t, from: prev, to: this.level });
    return this.level;
  }
}
