// Session log for evaluation: task completion times, cue changes, errors, violations.
// Exported as CSV so it drops straight into pandas, R or Excel.

export class SessionLog {
  constructor(condition, participant = 'anon') {
    this.condition = condition;
    this.participant = participant;
    this.rows = [];
  }

  add(t, type, task = '', value = '', detail = '') {
    this.rows.push({ t: +t.toFixed(2), type, task, value, detail });
  }

  summary() {
    const done = this.rows.filter((r) => r.type === 'task_done');
    const total = done.length ? done[done.length - 1].t : 0;
    return {
      participant: this.participant,
      condition: this.condition,
      tasksCompleted: done.length,
      totalSeconds: total,
      errors: this.rows.filter((r) => r.type === 'error').length,
      violations: this.rows.filter((r) => r.type === 'violation').length,
      cueEscalations: this.rows.filter((r) => r.type === 'cue' && Number(r.value) > Number(r.detail)).length,
      maxCueLevel: Math.max(0, ...this.rows.filter((r) => r.type === 'cue').map((r) => Number(r.value))),
    };
  }

  toCSV() {
    const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const head = 'participant,condition,t,type,task,value,detail';
    const lines = this.rows.map((r) =>
      [this.participant, this.condition, r.t, r.type, r.task, r.value, r.detail].map(esc).join(','),
    );
    return [head, ...lines].join('\n') + '\n';
  }
}
