import { describe, expect, it } from 'vitest';
import { CueController, LEVELS } from '../src/cues.js';

// Step the controller forward in fixed frames.
function run(c, from, to, obs = {}) {
  const dt = 0.1;
  let t = from;
  while (t < to - 1e-9) {
    t += dt;
    c.update({ t, dt, gazeOnTarget: false, moving: true, ...obs });
  }
  return c.level;
}

describe('CueController (adaptive)', () => {
  it('starts with no cue', () => {
    expect(new CueController('adaptive').level).toBe(LEVELS.NONE);
  });

  it('stays quiet while the trainee is making progress quickly', () => {
    const c = new CueController('adaptive');
    expect(run(c, 0, 7)).toBe(LEVELS.NONE);
  });

  it('escalates one level at a time as time passes', () => {
    const c = new CueController('adaptive');
    expect(run(c, 0, 8.5)).toBe(LEVELS.GLOW);
    expect(run(c, 8.5, 16.5)).toBe(LEVELS.PATH);
    expect(run(c, 16.5, 27)).toBe(LEVELS.TEXT);
    expect(run(c, 27, 60)).toBe(LEVELS.TEXT); // capped
  });

  it('escalates immediately on a wrong interaction', () => {
    const c = new CueController('adaptive');
    c.onError(2);
    expect(c.level).toBe(LEVELS.GLOW);
    c.onError(3);
    expect(c.level).toBe(LEVELS.PATH);
  });

  it('standing still without looking at the target speeds up escalation', () => {
    const still = new CueController('adaptive');
    const moving = new CueController('adaptive');
    run(still, 0, 5, { moving: false });
    run(moving, 0, 5, { moving: true });
    expect(still.level).toBeGreaterThan(moving.level);
  });

  it('relaxes one level after sustained gaze on the target, then holds off', () => {
    const c = new CueController('adaptive');
    run(c, 0, 17); // PATH
    expect(c.level).toBe(LEVELS.PATH);
    run(c, 17, 18.7, { gazeOnTarget: true });
    expect(c.level).toBe(LEVELS.GLOW);
    // during cooldown, time alone does not push it back up
    expect(run(c, 18.7, 24)).toBe(LEVELS.GLOW);
  });

  it('an error overrides the cooldown', () => {
    const c = new CueController('adaptive');
    run(c, 0, 17);
    run(c, 17, 18.7, { gazeOnTarget: true });
    c.onError(19);
    expect(c.level).toBe(LEVELS.PATH);
  });

  it('resets on a new task and logs changes', () => {
    const c = new CueController('adaptive');
    run(c, 0, 17);
    c.onTaskChanged(17);
    expect(c.level).toBe(LEVELS.NONE);
    expect(c.events.map((e) => e.to)).toEqual([1, 2]);
  });
});

describe('CueController (control conditions)', () => {
  it('static always shows the path cue', () => {
    const c = new CueController('static');
    expect(run(c, 0, 40)).toBe(LEVELS.PATH);
    c.onError(41);
    expect(c.level).toBe(LEVELS.PATH);
  });

  it('none never shows a cue', () => {
    const c = new CueController('none');
    c.onError(1);
    expect(run(c, 0, 40)).toBe(LEVELS.NONE);
  });
});
