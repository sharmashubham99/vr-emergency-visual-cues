import { describe, expect, it } from 'vitest';
import { TASKS, TaskRunner } from '../src/tasks.js';
import { SessionLog } from '../src/logger.js';

describe('TaskRunner', () => {
  it('walks through every task in order', () => {
    const r = new TaskRunner();
    TASKS.forEach((task, i) => {
      expect(r.current.id).toBe(task.id);
      expect(r.interact(task.target, i).ok).toBe(true);
    });
    expect(r.finished).toBe(true);
    expect(r.progress).toBe(1);
  });

  it('flags trying a later step too early', () => {
    const r = new TaskRunner();
    const res = r.interact('casualty', 3);
    expect(res.ok).toBe(false);
    expect(res.violation.code).toBe('out_of_order');
    expect(r.current.id).toBe('hazards');
  });

  it('ignores unrelated objects without a violation', () => {
    const r = new TaskRunner();
    expect(r.interact('tree', 1)).toEqual({ ok: false });
    expect(r.violations).toHaveLength(0);
  });

  it('puts safety steps before helping the casualty', () => {
    const order = TASKS.map((t) => t.id);
    for (const step of ['hazards', 'vest', 'triangle_place', 'call']) {
      expect(order.indexOf(step)).toBeLessThan(order.indexOf('casualty'));
    }
  });
});

describe('SessionLog', () => {
  it('summarises and exports CSV with escaping', () => {
    const log = new SessionLog('adaptive', 'P01');
    log.add(1.234, 'cue', 'vest', 1, 0);
    log.add(2, 'error', 'vest', '', 'clicked "phone", too early');
    log.add(5, 'task_done', 'vest');
    const s = log.summary();
    expect(s).toMatchObject({ tasksCompleted: 1, totalSeconds: 5, errors: 1, cueEscalations: 1, maxCueLevel: 1 });
    const csv = log.toCSV().trim().split('\n');
    expect(csv[0]).toBe('participant,condition,t,type,task,value,detail');
    expect(csv[1]).toBe('P01,adaptive,1.23,cue,vest,1,0');
    expect(csv[2]).toContain('"clicked ""phone"", too early"');
  });
});
