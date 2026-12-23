// Run with: node --test
// Covers the delivery side of From Intake to Delivery: projects, milestones, tasks, risks and issues, status updates.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../docs/flow/logic.js');

L.setToday('2026-12-23');

function base() {
  return L.cleanState({
    items: [{ id: 'req1', name: 'Dashboard', inPlay: true, cut: { value: 4, days: 6 } }],
    assumptions: [{ id: 'as1', itemId: 'req1', name: 'People will use it', impact: 'sink', sure: 'guess', test: 'Show a mock-up', owner: 'Priya', due: '2027-01-05', status: 'open' }],
    projects: [{ id: 'prj1', itemId: 'req1', name: 'Dashboard', status: 'active', start: '2026-12-01', end: '2027-02-01' }],
    milestones: [
      { id: 'mil1', projectId: 'prj1', name: 'Design', due: '2026-12-10', doneOn: '2026-12-09' },
      { id: 'mil2', projectId: 'prj1', name: 'Pilot', due: '2027-01-05' }
    ],
    tasks: [
      { id: 'tsk1', projectId: 'prj1', milestoneId: 'mil1', title: 'Sketch', owner: 'Ana', due: '2026-12-08', status: 'done', doneOn: '2026-12-09' },
      { id: 'tsk2', projectId: 'prj1', milestoneId: 'mil2', title: 'Build', owner: 'Sam', due: '2026-12-30', status: 'doing' },
      { id: 'tsk3', projectId: 'prj1', milestoneId: 'mil2', title: 'Sign-off', owner: 'ana', due: '2026-12-20', status: 'blocked', notes: 'Waiting' },
      { id: 'tsk4', projectId: 'prj1', title: 'Write guide', due: '', status: 'todo' }
    ]
  });
}

test('cleanState: old exports without delivery data load with empty lists', () => {
  const s = L.cleanState({ items: [{ id: 'aaa1', name: 'x', inPlay: true }] });
  for (const k of ['projects', 'milestones', 'tasks', 'raid', 'updates']) assert.deepEqual(s[k], []);
});

test('cleanState: drops records that point at a project that does not exist', () => {
  const s = L.cleanState({
    projects: [{ id: 'prj1', name: 'P' }],
    milestones: [{ projectId: 'nope', name: 'x' }, { projectId: 'prj1', name: 'ok' }],
    tasks: [{ projectId: 'nope', title: 'x' }, { projectId: 'prj1', title: 'ok' }],
    raid: [{ projectId: 'nope', title: 'x' }],
    updates: [{ projectId: 'nope', summary: 'x' }]
  });
  assert.equal(s.milestones.length, 1);
  assert.equal(s.tasks.length, 1);
  assert.equal(s.raid.length, 0);
  assert.equal(s.updates.length, 0);
});

test('cleanState: a task cannot point at a milestone from another project, and bad values fall back', () => {
  const s = L.cleanState({
    projects: [{ id: 'prj1', name: 'A' }, { id: 'prj2', name: 'B' }],
    milestones: [{ id: 'mil1', projectId: 'prj1', name: 'M' }],
    tasks: [{ projectId: 'prj2', milestoneId: 'mil1', title: 'T', status: 'sideways', due: 'soon' }]
  });
  assert.equal(s.tasks[0].milestoneId, '');
  assert.equal(s.tasks[0].status, 'todo');
  assert.equal(s.tasks[0].due, '');
});

test('cleanState: end date before the start date is dropped; empty names are rejected', () => {
  const s = L.cleanState({ projects: [{ name: 'A', start: '2026-12-10', end: '2026-12-01' }, { name: '   ' }] });
  assert.equal(s.projects.length, 1);
  assert.equal(s.projects[0].end, '');
});

test('cleanState: a done task gets a done date, and a reopened one loses it', () => {
  const s = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], tasks: [{ projectId: 'prj1', title: 'T', status: 'done' }] });
  assert.equal(s.tasks[0].doneOn, '2026-12-23');
  L.setTaskStatus(s.tasks[0], 'todo');
  assert.equal(s.tasks[0].doneOn, '');
  assert.equal(L.setTaskStatus(s.tasks[0], 'nonsense'), false);
});

test('cleanState: issues and dependencies count as certain, only risks keep their likelihood', () => {
  const s = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], raid: [
    { projectId: 'prj1', kind: 'risk', title: 'r', likelihood: 'low', impact: 'high' },
    { projectId: 'prj1', kind: 'issue', title: 'i', likelihood: 'low', impact: 'high' }
  ] });
  assert.equal(s.raid[0].likelihood, 'low');
  assert.equal(s.raid[1].likelihood, 'high');
  assert.equal(L.raidScore(s.raid[0]), 3);
  assert.equal(L.raidScore(s.raid[1]), 9);
});

test('cleanState: a blank update is dropped; one with any text is kept', () => {
  const s = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], updates: [{ projectId: 'prj1' }, { projectId: 'prj1', attention: 'Help' }] });
  assert.equal(s.updates.length, 1);
});

test('removing a request keeps its project but unlinks it; removing a project removes everything under it', () => {
  const s = base();
  L.removeItem(s, 'req1');
  assert.equal(s.projects[0].itemId, '');
  L.removeProject(s, 'prj1');
  assert.equal(s.projects.length + s.milestones.length + s.tasks.length, 0);
});

test('removing a milestone leaves its tasks, unassigned', () => {
  const s = base();
  L.removeMilestone(s, 'mil2');
  assert.equal(s.milestones.length, 1);
  assert.equal(s.tasks.find(t => t.id === 'tsk2').milestoneId, '');
});

test('progress counts tasks by status and flags the late ones', () => {
  const s = base();
  const p = L.projectProgress(s, 'prj1');
  assert.deepEqual([p.total, p.done, p.doing, p.blocked, p.todo, p.late, p.pct], [4, 1, 1, 1, 1, 1, 25]);
  assert.match(L.progressLine(s, 'prj1'), /1 of 4 tasks done \(25%\), 1 blocked, 1 overdue/);
  assert.equal(L.progressLine(L.emptyState(), 'x'), 'No tasks yet.');
});

test('milestone progress and the next milestone', () => {
  const s = base();
  const m2 = s.milestones.find(m => m.id === 'mil2');
  assert.deepEqual(L.milestoneProgress(s, m2), { total: 2, done: 0, pct: 0 });
  assert.equal(L.nextMilestone(s, 'prj1').id, 'mil2');
  L.setMilestoneDone(m2, true);
  assert.equal(L.nextMilestone(s, 'prj1'), null);
});

test('board: overdue first, then by due date; done newest first; filters by owner without caring about case', () => {
  const s = base();
  const cols = L.boardColumns(s, 'prj1');
  assert.deepEqual(cols.todo.map(t => t.id), ['tsk4']);
  assert.deepEqual(cols.blocked.map(t => t.id), ['tsk3']);
  const mine = L.boardColumns(s, 'prj1', { owner: 'ANA' });
  assert.equal(mine.blocked.length + mine.done.length, 2);
  assert.equal(mine.doing.length, 0);
  assert.equal(L.boardColumns(s, 'prj1', { owner: '__none' }).todo.length, 1);
  assert.equal(L.boardColumns(s, 'prj1', { milestone: 'mil1' }).done.length, 1);
  assert.deepEqual(L.taskOwners(s, 'prj1'), ['Ana', 'Sam']);
});

test('dueInfo: today, future, overdue and finished', () => {
  assert.equal(L.dueInfo('2026-12-23').text, 'Due today');
  assert.match(L.dueInfo('2026-12-25').text, /in 2 days/);
  assert.equal(L.dueInfo('2026-12-22').overdue, true);
  assert.equal(L.dueInfo('2026-12-22', true).overdue, false);
  assert.equal(L.dueInfo('').none, true);
});

test('risks: scored, banded, and sorted with the worst first; closed ones go last', () => {
  const s = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], raid: [
    { projectId: 'prj1', title: 'small', kind: 'risk', likelihood: 'low', impact: 'low' },
    { projectId: 'prj1', title: 'big', kind: 'risk', likelihood: 'high', impact: 'high' },
    { projectId: 'prj1', title: 'done', kind: 'risk', likelihood: 'high', impact: 'high', status: 'closed' }
  ] });
  const sp = L.raidSplit(s, 'prj1');
  assert.deepEqual(sp.open.map(r => r.title), ['big', 'small']);
  assert.deepEqual(sp.closed.map(r => r.title), ['done']);
  assert.equal(L.raidBand(9), 'high');
  assert.equal(L.raidBand(3), 'medium');
  assert.equal(L.raidBand(2), 'low');
  assert.match(L.raidSummary(s, 'prj1'), /2 open\. 1 is high priority/);
});

test('an unchecked assumption can become a risk, once', () => {
  const s = base();
  const list = L.untrackedAssumptions(s, 'prj1');
  assert.equal(list.length, 1);
  const rec = L.raidFromAssumption(list[0]);
  assert.equal(rec.likelihood, 'high'); // "just a guess"
  assert.equal(rec.impact, 'high');     // "would sink it"
  assert.equal(rec.fromAssumption, 'as1');
  s.raid.push(L.cleanState({ items: s.items, assumptions: s.assumptions, projects: s.projects, raid: [Object.assign({ projectId: 'prj1' }, rec)] }).raid[0]);
  assert.equal(L.untrackedAssumptions(s, 'prj1').length, 0);
});

test('suggested status: green when clear, amber for slips and high risks, red for long delays', () => {
  const clear = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], tasks: [{ projectId: 'prj1', title: 'x', due: '2027-01-30' }] });
  assert.equal(L.suggestRag(clear, 'prj1').rag, 'green');
  assert.equal(L.suggestRag(base(), 'prj1').rag, 'amber'); // one overdue, one blocked
  const late = base();
  late.milestones.find(m => m.id === 'mil2').due = '2026-12-01'; // 22 days late
  const r = L.suggestRag(late, 'prj1');
  assert.equal(r.rag, 'red');
  assert.match(r.reasons[0], /22 days late/);
  const issue = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], raid: [{ projectId: 'prj1', kind: 'issue', title: 'Outage', impact: 'high' }] });
  assert.equal(L.suggestRag(issue, 'prj1').rag, 'red');
  const mid = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], raid: [{ projectId: 'prj1', kind: 'issue', title: 'Slow', impact: 'medium' }] });
  assert.equal(L.suggestRag(mid, 'prj1').rag, 'amber');
  const past = L.cleanState({ projects: [{ id: 'prj1', name: 'A', start: '2026-10-01', end: '2026-12-01', status: 'active' }] });
  assert.equal(L.suggestRag(past, 'prj1').rag, 'red');
});

test('status draft: lists what finished since the last update, what is coming, and what needs attention', () => {
  const s = base();
  const d = L.statusDraft(s, 'prj1');
  assert.match(d.summary, /1 of 4 tasks done/);
  assert.match(d.summary, /Next milestone: Pilot on Jan 5, 2027/);
  assert.equal(d.rag, 'amber');
  assert.match(d.attention, /Overdue: Sign-off \(ana\), was due Dec 20\. Blocked: Waiting/);
  assert.match(d.next, /Build \(Sam\), due Dec 30/);
  assert.equal(d.done, ''); // finished Dec 9, which is before the 14 day window
  s.updates.push({ id: 'upd1', projectId: 'prj1', date: '2026-12-05', rag: 'green', summary: 'ok', done: '', next: '', attention: '' });
  const d2 = L.statusDraft(s, 'prj1');
  assert.match(d2.done, /Milestone reached: Design/);
  assert.match(d2.done, /Sketch \(Ana\)/);
});

test('updates: newest first, with the later save winning on the same day', () => {
  const s = L.cleanState({ projects: [{ id: 'prj1', name: 'A' }], updates: [
    { id: 'upda', projectId: 'prj1', date: '2026-12-01', summary: 'old' },
    { id: 'updb', projectId: 'prj1', date: '2026-12-10', summary: 'same day, first' },
    { id: 'updc', projectId: 'prj1', date: '2026-12-10', summary: 'same day, second' }
  ] });
  assert.deepEqual(L.updatesFor(s, 'prj1').map(u => u.id), ['updc', 'updb', 'upda']);
  assert.equal(L.latestUpdate(s, 'prj1').id, 'updc');
});

test('update text and plan text read well when pasted into an email', () => {
  const s = base();
  const u = { projectId: 'prj1', date: '2026-12-23', rag: 'amber', summary: 'Going OK.', done: '- Sketch', next: '', attention: '- Sign-off' };
  const t = L.updateText(s, u);
  assert.match(t, /^STATUS UPDATE: Dashboard \(2026-12-23\)\nStatus: At risk\n\nGoing OK\.\n\nDone:\n- Sketch\n\nNeeds attention:\n- Sign-off$/);
  assert.doesNotMatch(t, /Coming up/);
  const plan = L.planText(s, 'prj1');
  assert.match(plan, /^PROJECT: Dashboard/);
  assert.match(plan, /MILESTONES/);
  assert.match(plan, /BLOCKED\n- Sign-off \(ana\), due Dec 20/);
});

test('starting a project from a request fills in what is already known; only requests that made the cut are offered', () => {
  const s = L.cleanState({ capacity: 10, items: [
    { id: 'aaa1', name: 'Fits', inPlay: true, cut: { value: 5, days: 4 }, brief: { goal: 'Save time', asker: 'Ada' } },
    { id: 'aaa2', name: 'Too big', inPlay: true, cut: { value: 1, days: 20 } }
  ] });
  assert.deepEqual(L.readyToStart(s).map(i => i.id), ['aaa1']);
  const f = L.newProjectFields(s, 'aaa1');
  assert.equal(f.name, 'Fits');
  assert.equal(f.goal, 'Save time');
  assert.equal(f.sponsor, 'Ada');
  assert.equal(f.start, '2026-12-23');
  assert.ok(f.end > f.start);
  s.projects.push(L.cleanState({ items: s.items, projects: [Object.assign({}, f)] }).projects[0]);
  assert.deepEqual(L.readyToStart(s), []);
});

test('the journey for a request now ends with its delivery', () => {
  const s = L.exampleState();
  const t = L.journeyText(s, s.items.find(i => i.id === 'ex-dash'));
  assert.match(t, /5\. Delivery \(1 project\)/);
  assert.match(t, /Weekly summary email/);
  const none = L.journeyText(s, s.items.find(i => i.id === 'ex-news'));
  assert.match(none, /No project started/);
});

test('the example is consistent: ids are stable and every record links to something real', () => {
  const a = L.exampleState(), b = L.exampleState();
  const strip = st => { const c = JSON.parse(JSON.stringify(st)); c.assumptions.forEach(x => delete x.id); c.decisions.forEach(x => delete x.id); return c; };
  assert.deepEqual(strip(a), strip(b)); // assumptions and decisions get random ids; everything delivery-side is fixed
  const pids = new Set(a.projects.map(p => p.id));
  for (const k of ['milestones', 'tasks', 'raid', 'updates']) a[k].forEach(r => assert.ok(pids.has(r.projectId), k));
  assert.equal(L.cleanState(JSON.parse(JSON.stringify(a))).tasks.length, a.tasks.length);
});

test('makeRecord and updateRecord apply the same rules as loading', () => {
  const s = base();
  assert.equal(L.makeRecord(s, 'tasks', { projectId: 'prj1', title: '   ' }), null);
  const t = L.makeRecord(s, 'tasks', { projectId: 'prj1', milestoneId: 'mil2', title: 'New', status: 'done' });
  assert.equal(t.milestoneId, 'mil2');
  assert.equal(t.doneOn, '2026-12-23');
  const target = s.tasks.find(x => x.id === 'tsk1');
  assert.equal(L.updateRecord(s, 'tasks', target, { title: 'Sketch v2', milestoneId: 'nope' }), true);
  assert.equal(target.title, 'Sketch v2');
  assert.equal(target.milestoneId, '');
  assert.equal(target.id, 'tsk1');           // editing keeps the id
  assert.equal(target.doneOn, '2026-12-09');  // and keeps when it was finished
  assert.equal(L.updateRecord(s, 'tasks', target, { title: '' }), false);
  assert.equal(target.title, 'Sketch v2');    // a failed edit changes nothing
});
