// Run with: node --test
// Covers the pure logic behind Decision Flow (docs/flow/logic.js). No dependencies.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../docs/flow/logic.js');

L.setToday('2026-12-19');

function brief(over) { return Object.assign(L.blankBrief(), over || {}); }

test('Request Brief: suggests learning when who or goal is missing', () => {
  const a = L.analyzeBrief(brief({ request: 'Add a dashboard' }));
  assert.equal(a.suggestion, 'learn');
  assert.match(a.reason, /who has it/);
});

test('Request Brief: suggests deferring a mild problem that few people have', () => {
  const a = L.analyzeBrief(brief({ request: 'x', who: 'Ops', goal: 'Save a click', reach: 'few', pain: 'mild' }));
  assert.equal(a.suggestion, 'defer');
});

test('Request Brief: suggests exploring when evidence, reach and pain are known, and maps to a rating', () => {
  const a = L.analyzeBrief(brief({ request: 'x', who: 'AMs', goal: 'Prep calls', evidence: 'seen', reach: 'group', pain: 'time' }));
  assert.equal(a.suggestion, 'explore');
  assert.equal(a.rating, 3); // reach 2 x pain 2 = 4, which maps to "Important"
  const small = L.analyzeBrief(brief({ request: 'x', who: 'AMs', goal: 'Prep calls', evidence: 'seen', reach: 'most', pain: 'block' }));
  assert.equal(small.rating, 5); // 3 x 3 = 9, "Critical"
});

test('Request Brief: lists the specific gaps when the problem is clear but evidence is thin', () => {
  const a = L.analyzeBrief(brief({ request: 'x', who: 'AMs', goal: 'Prep calls', evidence: 'one' }));
  assert.equal(a.suggestion, 'learn');
  assert.match(a.reason, /real evidence/);
  assert.match(a.reason, /how many people are affected/);
});

test('Request Brief: an explicit decision overrides the suggestion', () => {
  const a = L.analyzeBrief(brief({ request: 'x', decision: 'defer' }));
  assert.equal(a.effective, 'defer');
});

test('review-by date survives cleaning (it was silently dropped in the old standalone tool)', () => {
  const s = L.cleanState({ items: [{ name: 'A', brief: { request: 'A', reviewBy: '2027-01-15' } }] });
  assert.equal(s.items[0].brief.reviewBy, '2027-01-15');
  const bad = L.cleanState({ items: [{ name: 'A', brief: { request: 'A', reviewBy: '2027-02-31' } }] });
  assert.equal(bad.items[0].brief.reviewBy, '');
});

test('cleanState drops junk, keeps stable ids and unlinks references to missing items', () => {
  const s = L.cleanState({
    capacity: '12.5',
    items: [
      { id: 'abc', name: 'Keep me', inPlay: true, cut: { value: 4, days: 3 } },
      { id: 'abc', name: 'Duplicate id', inPlay: true, cut: { value: 2, days: 1 } },
      { name: '' },
      'not an object',
      { name: 'Bad numbers', inPlay: true, cut: { value: 9, days: -1 } }
    ],
    assumptions: [
      { name: 'ok', impact: 'big', sure: 'guess', itemId: 'abc' },
      { name: 'orphan', impact: 'big', sure: 'guess', itemId: 'nope' },
      { name: 'bad enum', impact: 'huge', sure: 'guess' }
    ],
    decisions: [{ decision: 'D', itemId: 'abc' }, { decision: '' }]
  });
  assert.equal(s.capacity, 12.5);
  assert.equal(s.items.length, 3);
  assert.equal(s.items[0].id, 'abc');
  assert.notEqual(s.items[1].id, 'abc');
  assert.equal(s.items[2].inPlay, false); // unusable numbers cannot be on the list
  assert.equal(s.assumptions.length, 2);
  assert.equal(s.assumptions[0].itemId, 'abc');
  assert.equal(s.assumptions[1].itemId, '');
  assert.equal(s.decisions.length, 1);
});

test('cleanState tolerates garbage input', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}]) {
    const s = L.cleanState(bad);
    assert.deepEqual([s.items.length, s.assumptions.length, s.decisions.length], [0, 0, 0]);
    assert.equal(s.capacity, 20);
  }
});

test('example data: the story runs through all four stages and the line falls where expected', () => {
  const s = L.exampleState();
  assert.equal(s.example, true);
  const c = L.computeCut(s);
  assert.equal(c.list.length, 7);
  assert.equal(c.cut, 4);
  assert.equal(c.used, 17);
  assert.equal(L.itemName(c.list[0]), 'Fix the broken sign-up form');
  const dash = s.items.find((i) => i.id === 'ex-dash');
  assert.equal(L.assumptionsFor(s, dash.id).length, 5);
  assert.equal(L.decisionsFor(s, dash.id).length, 2);
  // survives a JSON round trip unchanged
  const again = L.cleanState(JSON.parse(JSON.stringify(s)));
  assert.equal(again.items.length, s.items.length);
  assert.equal(L.computeCut(again).cut, 4);
});

test('Cut Line: nothing fits, everything fits, and no-capacity summaries', () => {
  const s = L.exampleState();
  s.capacity = 1;
  assert.match(L.cutSummary(s, L.computeCut(s)), /Nothing fits yet/);
  s.capacity = 500;
  assert.match(L.cutSummary(s, L.computeCut(s)), /Everything fits: 7 ideas/);
  s.capacity = 0;
  assert.match(L.cutSummary(s, L.computeCut(s)), /Enter how many days/);
});

test('Cut Line: moving an item switches to manual order and the line follows', () => {
  const s = L.exampleState();
  const first = L.computeCut(s).list[0].id;
  assert.ok(L.moveInPlay(s, first, 1));
  assert.equal(s.cutMode, 'manual');
  const after = L.computeCut(s).list;
  assert.equal(after[1].id, first);
  assert.equal(L.moveInPlay(s, after[after.length - 1].id, 1), false); // cannot move past the end
  // the item that is not on the list keeps its place in the registry
  assert.equal(s.items.some((i) => !i.inPlay), true);
});

test('Cut Line: reordering does not reshuffle the request list, and manual order survives saving', () => {
  const s = L.exampleState();
  const registry = s.items.map((i) => i.id);
  const first = L.computeCut(s).list[0].id;
  L.moveInPlay(s, first, 1);
  L.moveInPlay(s, first, 1);
  assert.deepEqual(s.items.map((i) => i.id), registry);
  const reloaded = L.cleanState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(L.computeCut(reloaded).list.map((i) => i.id), L.computeCut(s).list.map((i) => i.id));
  // an idea added while in manual order goes to the bottom
  assert.ok(L.putOnList(reloaded, 'ex-csv', 3, 2));
  const order = L.computeCut(reloaded).list;
  assert.equal(order[order.length - 1].id, 'ex-csv');
});

test('Cut Line: putOnList validates numbers and names the idea from the brief goal', () => {
  const s = L.exampleState();
  const csv = s.items.find((i) => i.id === 'ex-csv');
  assert.equal(L.putOnList(s, 'ex-csv', 3, 0), false);
  assert.equal(L.putOnList(s, 'ex-csv', 7, 2), false);
  assert.equal(csv.inPlay, false);
  assert.equal(L.putOnList(s, 'ex-csv', 3, 2), true);
  assert.equal(csv.inPlay, true);
  assert.equal(csv.name, ''); // the name is not copied, so it follows later edits to the request
  assert.equal(L.itemName(csv), 'Can we get a CSV export for finance?');
  csv.brief.request = 'Can we get a CSV export for finance and audit?';
  assert.equal(L.itemName(csv), 'Can we get a CSV export for finance and audit?');
});

test('removing an item keeps its assumptions and decisions but unlinks them', () => {
  const s = L.exampleState();
  L.removeItem(s, 'ex-dash');
  assert.equal(s.items.some((i) => i.id === 'ex-dash'), false);
  assert.equal(s.assumptions.length, 5);
  assert.ok(s.assumptions.every((a) => a.itemId === ''));
  assert.equal(s.decisions.filter((d) => d.itemId === '').length, 3);
});

test('Assumption Board: riskiest first, filtered by idea, checked ones leave the ranking', () => {
  const s = L.exampleState();
  const all = L.activeAssumptions(s, 'all');
  assert.equal(all.length, 4);
  assert.equal(all[0].name, 'Account managers will actually use a dashboard'); // sink x guess = 9
  assert.equal(L.band(L.risk(all[0])), 'first');
  assert.equal(L.activeAssumptions(s, 'ex-search').length, 0);
  assert.equal(L.activeAssumptions(s, 'general').length, 0);
  assert.equal(L.checkedAssumptions(s, 'ex-dash').length, 1);
  assert.match(L.assumptionSummary(s, 'ex-dash'), /4 assumptions left to check. 2 need checking first/);
});

test('Assumption Board: checked assumptions become the starting point for the decision reason', () => {
  const s = L.exampleState();
  assert.equal(L.whyFromAssumptions(s, 'ex-dash'), 'Checked and true: Account managers spend time gathering numbers by hand');
  s.assumptions[0].status = 'wrong';
  assert.match(L.whyFromAssumptions(s, 'ex-dash'), /^Turned out wrong: Account managers will actually use a dashboard\. Checked and true:/);
  assert.equal(L.whyFromAssumptions(s, 'ex-search'), '');
});

test('Assumption Board: due text counts days in both directions', () => {
  assert.deepEqual(L.assumptionDue({ due: '2026-12-19' }), { text: 'Check by today', overdue: false });
  assert.match(L.assumptionDue({ due: '2026-12-22' }).text, /in 3 days/);
  const late = L.assumptionDue({ due: '2026-12-18' });
  assert.equal(late.overdue, true);
  assert.match(late.text, /1 day ago/);
});

test('Decision Log: due decisions rise to the top, replaced ones sink', () => {
  const s = L.exampleState();
  const g = L.decisionGroups(s, '');
  assert.equal(g.due.length, 1);
  assert.match(g.due[0].decision, /weekly summary email/);
  assert.equal(g.rest[g.rest.length - 1].status, 'replaced');
  assert.match(L.decisionSummary(s), /4 decisions recorded. 1 is due/);
});

test('Decision Log: search also matches the idea a decision is about', () => {
  const s = L.exampleState();
  const g = L.decisionGroups(s, 'spanish');
  assert.equal(g.due.length + g.rest.length, 1);
  const dash = L.decisionGroups(s, 'call-prep'); // matches by the linked idea's name, not just the decision text
  assert.equal(dash.rest.length + dash.due.length, 2);
});

test('Decision Log: review dates and month arithmetic', () => {
  assert.equal(L.addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(L.addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(L.addMonths('2026-11-15', 3), '2027-02-15');
  assert.match(L.reviewInfo({ status: 'active', review: '2026-12-19' }).text, /due today/);
  assert.equal(L.reviewInfo({ status: 'dropped', review: '2026-12-19' }), null);
});

test('journey text pulls the whole story for one idea together', () => {
  const s = L.exampleState();
  const t = L.journeyText(s, s.items.find((i) => i.id === 'ex-dash'));
  assert.match(t, /DECISION FLOW: Call-prep view for account managers/);
  assert.match(t, /Original request: Can you add a dashboard/);
  assert.match(t, /Rank 3 of 7: makes the cut/);
  assert.match(t, /3\. Assumptions \(5\)/);
  assert.match(t, /4\. Decisions \(2\)/);
  const csv = L.journeyText(s, s.items.find((i) => i.id === 'ex-csv'));
  assert.match(csv, /Not on the list\./);
  assert.match(csv, /None recorded\./);
});

test('migration: the four standalone tools\u2019 saved data lands in one state', () => {
  const m = L.migrateLegacy({
    brief: { request: 'Add SSO', who: 'IT', goal: 'Fewer passwords', evidence: 'seen', reach: 'most', pain: 'time' },
    cut: { capacity: 30, mode: 'manual', items: [{ name: 'Fix login', value: 5, days: 2 }, { name: 'Bad', value: 'x', days: 0 }] },
    assumptions: { items: [{ name: 'IT will approve', impact: 'big', sure: 'hints', status: 'open' }] },
    decisions: { items: [{ decision: 'Stay on current login', undo: 'easy' }] }
  });
  assert.equal(m.capacity, 30);
  assert.equal(m.cutMode, 'manual');
  assert.equal(m.example, false);
  assert.equal(m.items.filter((i) => i.inPlay).length, 1);
  assert.equal(m.items.length, 3); // fix login, the unusable one (kept as a draft by name), the brief
  assert.equal(m.assumptions.length, 1);
  assert.equal(m.decisions.length, 1);
});

test('migration: returns null when there is nothing worth keeping', () => {
  assert.equal(L.migrateLegacy(null), null);
  assert.equal(L.migrateLegacy({ brief: {}, cut: { items: [] }, assumptions: { items: [] }, decisions: null }), null);
});

test('a link to a blank request survives cleaning (it used to be dropped on reload)', () => {
  const s = L.cleanState({
    items: [{ id: 'blank1' }, { id: 'blank2' }],
    assumptions: [{ name: 'Linked', impact: 'big', sure: 'guess', itemId: 'blank1' }],
    decisions: []
  });
  assert.deepEqual(s.items.map((i) => i.id), ['blank1']); // referenced one kept, unreferenced blank dropped
  assert.equal(s.assumptions[0].itemId, 'blank1');
  assert.equal(L.itemName(s.items[0]), 'Untitled request');
});

test('capacity compares decimals safely and shows what it compares', () => {
  const s = L.cleanState({ capacity: 0.3, items: [
    { name: 'A', inPlay: true, cut: { value: 3, days: 0.1 } },
    { name: 'B', inPlay: true, cut: { value: 3, days: 0.2 } }
  ] });
  s.cutMode = 'manual';
  const c = L.computeCut(s);
  assert.equal(c.cut, 2);
  assert.equal(c.used, 0.3);
  assert.equal(L.fmtNum(10.04), '10.04');
  assert.equal(L.fmtNum(17), '17');
  assert.equal(L.fmtNum(2.5), '2.5');
});
