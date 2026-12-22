// Run with: node --test
// Covers the logic behind the Stakeholder Communication Generator.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../docs/stakeholder-communication-generator/plan.js');

function input(over) {
  return Object.assign({
    name: 'CRM migration', type: 'System Migration', phase: 'Planning/Initiation', duration: '3-6 months',
    impact: 'medium', frequency: 'weekly', groups: ['exec', 'team', 'users']
  }, over || {});
}
function row(plan, key) { return plan.matrix.find((r) => r.key === key); }

test('validation reports every missing field and keeps clean data', () => {
  const v = P.validate({});
  assert.equal(v.ok, false);
  assert.deepEqual(Object.keys(v.errors).sort(), ['duration', 'frequency', 'groups', 'impact', 'name', 'phase', 'type']);
  const ok = P.validate(input({ name: '  Padded  ', groups: ['exec', 'exec', 'bogus', 'team'] }));
  assert.equal(ok.ok, true);
  assert.equal(ok.data.name, 'Padded');
  assert.deepEqual(ok.data.groups, ['exec', 'team']);
});

test('the chosen cadence now drives the matrix (it used to be ignored)', () => {
  const weekly = P.buildPlan(input({ frequency: 'weekly' }));
  const monthly = P.buildPlan(input({ frequency: 'monthly' }));
  assert.equal(row(weekly, 'users').cadence, 'Weekly');
  assert.equal(row(monthly, 'users').cadence, 'Monthly');
});

test('executives hear less often unless impact is high; the project team hears more often', () => {
  const med = P.buildPlan(input({ impact: 'medium', frequency: 'weekly' }));
  assert.equal(row(med, 'exec').cadence, 'Every two weeks');
  assert.equal(row(med, 'team').cadence, 'Daily');
  const high = P.buildPlan(input({ impact: 'high', frequency: 'weekly' }));
  assert.equal(row(high, 'exec').cadence, 'Weekly');
});

test('cadence shifts stop at the ends and never move into or out of "as needed"', () => {
  assert.equal(P.shiftFrequency('daily', -1), 'daily');
  assert.equal(P.shiftFrequency('monthly', 1), 'monthly');
  assert.equal(P.shiftFrequency('asneeded', -1), 'asneeded');
  const p = P.buildPlan(input({ frequency: 'asneeded' }));
  assert.equal(row(p, 'team').cadence, 'As needed (event-driven)');
});

test('engagement rises with impact for groups that are not always high', () => {
  assert.equal(row(P.buildPlan(input({ impact: 'low' })), 'users').engagement, 'Medium');
  assert.equal(row(P.buildPlan(input({ impact: 'high' })), 'users').engagement, 'High');
  assert.equal(row(P.buildPlan(input({ impact: 'low' })), 'exec').engagement, 'High');
});

test('templates follow the selected groups, and fall back to all three', () => {
  const only = P.buildPlan(input({ groups: ['exec'] }));
  assert.deepEqual(only.templates.map((t) => t.key), ['brief']);
  const mix = P.buildPlan(input({ groups: ['it', 'support'] }));
  assert.deepEqual(mix.templates.map((t) => t.key), ['team', 'users']);
  assert.ok(P.buildPlan(input()).templates.every((t) => t.body.includes('CRM migration') || t.subject.includes('CRM migration')));
});

test('the project name is plain text in markdown and cannot break the table', () => {
  const plan = P.buildPlan(input({ name: 'A | B <img src=x onerror=alert(1)>' }));
  const md = P.toMarkdown(plan);
  assert.match(md, /^# A \| B <img src=x onerror=alert\(1\)>: communication plan/);
  const tableLines = md.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Group'));
  assert.equal(tableLines.length, 3);
  tableLines.forEach((l) => assert.equal(l.replace(/\\\|/g, '').split('|').length, 7));
});

test('markdown has every section; the short form defers the rest to the download', () => {
  const plan = P.buildPlan(input());
  const md = P.toMarkdown(plan);
  ['## Project overview', '## Stakeholder matrix', '## Message templates', '## Escalation paths', '## Success metrics'].forEach((h) => assert.ok(md.includes(h), h));
  assert.ok(!md.includes('Program Management Showcase'));
  const short = P.toMarkdown(plan, { short: true });
  assert.ok(short.includes('## Stakeholder matrix') && !short.includes('## Escalation paths'));
});

test('file names are safe and never empty', () => {
  assert.equal(P.slug('CRM Migration 2027!'), 'crm-migration-2027-communication-plan.md');
  assert.equal(P.slug('***'), 'project-communication-plan.md');
  assert.equal(P.slug(''), 'project-communication-plan.md');
});

test('repository input: accepts owner/repo and github URLs, rejects the rest', () => {
  assert.deepEqual(P.parseRepo('acme/tools'), { owner: 'acme', repo: 'tools' });
  assert.deepEqual(P.parseRepo(' https://github.com/acme/tools/ '), { owner: 'acme', repo: 'tools' });
  for (const bad of ['', 'acme', 'a/b/c', '../etc', 'acme/..', 'ac me/tools', 'acme/tools?x=1']) assert.equal(P.parseRepo(bad), null, bad);
});

test('issue link: full body when it fits, shorter body when it would exceed the URL limit', () => {
  const small = P.issueUrl(P.buildPlan(input({ groups: ['exec'] })), 'acme/tools');
  assert.ok(small.url.startsWith('https://github.com/acme/tools/issues/new?title='));
  const big = P.issueUrl(P.buildPlan(input({ groups: P.GROUPS.map((g) => g.key) })), 'acme/tools');
  assert.equal(big.shortened, true);
  assert.ok(big.url.length <= 7000, String(big.url.length));
  assert.equal(P.issueUrl(P.buildPlan(input()), 'nonsense'), null);
});
