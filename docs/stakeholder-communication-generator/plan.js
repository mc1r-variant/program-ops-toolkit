/*
 * Stakeholder Communication Generator: pure logic. No DOM, no storage.
 * Loads in the browser as window.CommPlan and in Node via require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CommPlan = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TYPES = ['Product Launch', 'System Migration', 'Process Change', 'Organizational Restructure', 'Technology Implementation', 'Policy Update', 'Other'];
  var PHASES = ['Planning/Initiation', 'Design/Development', 'Testing/Validation', 'Implementation/Go-live', 'Post-launch/Stabilization'];
  var DURATIONS = ['Less than 1 month', '1-3 months', '3-6 months', '6-12 months', 'More than 1 year'];
  var IMPACTS = [['low', 'Low (minimal disruption)'], ['medium', 'Medium (some workflow changes)'], ['high', 'High (significant changes required)']];

  // Cadence runs from most to least frequent. "As needed" is never reached by shifting, only by choosing it.
  var FREQUENCIES = [['daily', 'Daily'], ['weekly', 'Weekly'], ['biweekly', 'Every two weeks'], ['monthly', 'Monthly'], ['asneeded', 'As needed (event-driven)']];

  var PHASE_FOCUS = {
    'Planning/Initiation': 'Get sponsors and decision-makers aligned, and set expectations about scope and timing before detail is settled.',
    'Design/Development': 'Keep the project team and technical groups closely informed, and give affected groups an early, plain-language preview.',
    'Testing/Validation': 'Recruit testers from the groups affected, and tell everyone else what is being checked and when.',
    'Implementation/Go-live': 'Raise cadence for everyone affected. People need dates, what changes for them, and who to ask for help.',
    'Post-launch/Stabilization': 'Report on issues and fixes openly, collect feedback, and taper the cadence as things settle.'
  };

  // For each group: who it is, what it cares about, and how the plan treats it.
  // cadence: 'less' = one step less often than the baseline (unless impact is high), 'more' = one step more often, 'same' = the baseline.
  // engagement: 'high' always, or 'impact' = high when the project's impact is high, otherwise medium.
  var GROUPS = [
    { key: 'exec', label: 'Executive Leadership/C-Suite', engagement: 'high', detail: 'Executive summary', cadence: 'less',
      concerns: ['Budget impact', 'Timeline adherence', 'Strategic alignment', 'Risk mitigation'], templates: ['brief'] },
    { key: 'heads', label: 'Department Heads/Directors', engagement: 'impact', detail: 'Summary', cadence: 'same',
      concerns: ['Team impact', 'Resource allocation', 'Performance metrics', 'Change management'], templates: ['brief'] },
    { key: 'team', label: 'Project Team Members', engagement: 'high', detail: 'Detailed', cadence: 'more',
      concerns: ['Task clarity', 'Dependencies', 'Resource availability', 'Timeline pressure'], templates: ['team'] },
    { key: 'users', label: 'End Users/Employees', engagement: 'impact', detail: 'Plain-language detail', cadence: 'same',
      concerns: ['Job impact', 'Training needs', 'Support availability', 'Process changes'], templates: ['users'] },
    { key: 'it', label: 'IT/Technical Teams', engagement: 'high', detail: 'Technical', cadence: 'same',
      concerns: ['Technical requirements', 'System integration', 'Security implications', 'Maintenance needs'], templates: ['team'] },
    { key: 'legal', label: 'Legal/Compliance', engagement: 'impact', detail: 'Summary', cadence: 'same',
      concerns: ['Regulatory compliance', 'Risk assessment', 'Policy alignment', 'Documentation'], templates: ['brief'] },
    { key: 'hr', label: 'HR/People Operations', engagement: 'impact', detail: 'Summary', cadence: 'same',
      concerns: ['Employee impact', 'Training coordination', 'Policy updates', 'Change resistance'], templates: ['users'] },
    { key: 'vendors', label: 'External Vendors/Partners', engagement: 'impact', detail: 'Detailed', cadence: 'same',
      concerns: ['Contract implications', 'Integration requirements', 'Timeline coordination', 'Deliverable expectations'], templates: ['team'] },
    { key: 'support', label: 'Customer Support', engagement: 'impact', detail: 'Plain-language detail', cadence: 'same',
      concerns: ['Customer impact', 'Support process changes', 'Training requirements', 'FAQ updates'], templates: ['users'] },
    { key: 'marketing', label: 'Marketing/Communications', engagement: 'impact', detail: 'Summary', cadence: 'same',
      concerns: ['Messaging consistency', 'Customer communication', 'Brand impact', 'Timeline coordination'], templates: ['users'] }
  ];

  var ESCALATION = [
    { level: 'Level 1: Project team', timeframe: 'Immediate', issues: ['Day-to-day blockers', 'Resource conflicts', 'Technical issues'], contacts: ['Project manager', 'Tech lead', 'Team leads'] },
    { level: 'Level 2: Management', timeframe: '24-48 hours', issues: ['Budget concerns', 'Resource allocation', 'Timeline risks'], contacts: ['Department head', 'Sponsor', 'Program manager'] },
    { level: 'Level 3: Executive', timeframe: '1-3 days', issues: ['Strategic misalignment', 'Major budget overruns', 'Critical timeline slips'], contacts: ['Executive sponsor', 'C-suite', 'Steering committee'] }
  ];

  var METRICS = {
    communication: ['Email open rate above 70%', 'Meeting attendance above 80%', 'Stakeholder survey score above 4 out of 5', 'Response time to questions under 24 hours', 'Escalation resolution time under 48 hours'],
    project: ['On-time delivery (within 5% of timeline)', 'Budget adherence (within 10% of approved)', 'User adoption above 85% within 30 days', 'Stakeholder satisfaction above 4 out of 5', 'Post-launch issues affecting under 5% of users']
  };

  function findGroup(key) {
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].key === key) return GROUPS[i];
    return null;
  }
  function labelOf(list, key) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === key) return list[i][1];
    return '';
  }
  function freqIndex(key) {
    for (var i = 0; i < FREQUENCIES.length; i++) if (FREQUENCIES[i][0] === key) return i;
    return 1;
  }
  // delta -1 = more often, +1 = less often. Never moves into or out of "as needed".
  function shiftFrequency(key, delta) {
    var i = freqIndex(key);
    if (key === 'asneeded') return key;
    var j = Math.max(0, Math.min(3, i + delta));
    return FREQUENCIES[j][0];
  }

  // ---------- validation ----------
  // Returns { ok, errors: {field: message}, data } where data is cleaned.
  function validate(input) {
    var i = input || {};
    var errors = {};
    var name = typeof i.name === 'string' ? i.name.trim().slice(0, 120) : '';
    if (!name) errors.name = 'Give the project a name.';
    function pick(field, list, message, isPair) {
      var v = i[field];
      var ok = isPair ? list.some(function (p) { return p[0] === v; }) : list.indexOf(v) > -1;
      if (!ok) errors[field] = message;
      return ok ? v : '';
    }
    var type = pick('type', TYPES, 'Choose a project type.');
    var phase = pick('phase', PHASES, 'Choose the current phase.');
    var duration = pick('duration', DURATIONS, 'Choose the duration.');
    var impact = pick('impact', IMPACTS, 'Choose the impact level.', true);
    var frequency = pick('frequency', FREQUENCIES, 'Choose a baseline cadence.', true);
    var groups = (Array.isArray(i.groups) ? i.groups : []).filter(function (k, idx, a) { return findGroup(k) && a.indexOf(k) === idx; });
    if (!groups.length) errors.groups = 'Choose at least one stakeholder group.';
    return {
      ok: Object.keys(errors).length === 0,
      errors: errors,
      data: { name: name, type: type, phase: phase, duration: duration, impact: impact, frequency: frequency, groups: groups }
    };
  }

  // ---------- the plan ----------
  function matrixRow(group, data) {
    var high = data.impact === 'high';
    var cadence = data.frequency;
    if (group.cadence === 'more') cadence = shiftFrequency(data.frequency, -1);
    else if (group.cadence === 'less' && !high) cadence = shiftFrequency(data.frequency, 1);
    return {
      key: group.key,
      group: group.label,
      engagement: group.engagement === 'high' || high ? 'High' : 'Medium',
      detail: group.detail,
      cadence: labelOf(FREQUENCIES, cadence),
      concerns: group.concerns.slice()
    };
  }

  var TEMPLATES = {
    brief: {
      title: 'Executive brief',
      subject: function (n) { return n + ': executive brief'; },
      body: function (n) {
        return [
          'PROJECT STATUS: [Green / Yellow / Red]',
          '',
          'KEY HIGHLIGHTS',
          '- [Major milestone or achievement]',
          '- [Progress metric]',
          '- [Important decision made]',
          '',
          'ATTENTION NEEDED',
          '- [Decisions required from you]',
          '- [Resource requests]',
          '- [Risks to escalate]',
          '',
          'METRICS',
          '- Timeline: [X% complete, on or behind schedule]',
          '- Budget: [X% used]',
          '- Quality: [Key quality measure]',
          '',
          'NEXT 30 DAYS',
          '- [Key milestone]',
          '- [Major deliverable]',
          '- [Important meeting or decision]',
          '',
          'Full details for ' + n + ' are in [link to project plan or dashboard].'
        ].join('\n');
      }
    },
    team: {
      title: 'Team update',
      subject: function (n) { return n + ': team update'; },
      body: function (n) {
        return [
          'Hi team,',
          '',
          'THIS WEEK\u2019S FOCUS ON ' + n.toUpperCase(),
          '- [Priority 1]',
          '- [Priority 2]',
          '- [Priority 3]',
          '',
          'COMPLETED',
          '- [Achievement 1]',
          '- [Achievement 2]',
          '',
          'IN PROGRESS',
          '- [Work item 1] ([Owner])',
          '- [Work item 2] ([Owner])',
          '',
          'BLOCKERS',
          '- [Blocker]: [Action needed, and from whom]',
          '',
          'UPCOMING',
          '- [Date]: [Milestone or meeting]',
          '- [Date]: [Deliverable due]',
          '',
          'Reply if you need help with anything.',
          '',
          'Thanks,',
          '[Your name]'
        ].join('\n');
      }
    },
    users: {
      title: 'End-user announcement',
      subject: function (n) { return 'What is changing: ' + n; },
      body: function (n) {
        return [
          'Hello,',
          '',
          'We want to keep you informed about ' + n + ' and how it affects you.',
          '',
          'WHAT IS HAPPENING',
          '[Brief, non-technical explanation of the project]',
          '',
          'TIMELINE',
          '- [Key date]: [What happens]',
          '- [Key date]: [What happens]',
          '',
          'WHAT THIS MEANS FOR YOU',
          '- [Specific change 1]',
          '- [Specific change 2]',
          '- [What stays the same]',
          '',
          'GETTING READY',
          '- Training: [When and how]',
          '- Support: [Who to contact]',
          '- Resources: [Where to find help]',
          '',
          'Questions? [Contact information]',
          '',
          'We will keep you updated as we go.',
          '',
          '[Project team]'
        ].join('\n');
      }
    }
  };

  function buildTemplates(data) {
    var wanted = {};
    data.groups.forEach(function (k) { findGroup(k).templates.forEach(function (t) { wanted[t] = true; }); });
    var order = ['brief', 'team', 'users'];
    var keys = order.filter(function (k) { return wanted[k]; });
    if (!keys.length) keys = order;
    return keys.map(function (k) {
      var t = TEMPLATES[k];
      var forGroups = data.groups.filter(function (g) { return findGroup(g).templates.indexOf(k) > -1; }).map(function (g) { return findGroup(g).label; });
      return { key: k, title: t.title, subject: t.subject(data.name), body: t.body(data.name), forGroups: forGroups };
    });
  }

  function buildPlan(input) {
    var v = validate(input);
    if (!v.ok) return { ok: false, errors: v.errors };
    var d = v.data;
    return {
      ok: true,
      project: {
        name: d.name, type: d.type, phase: d.phase, duration: d.duration,
        impact: labelOf(IMPACTS, d.impact), baseline: labelOf(FREQUENCIES, d.frequency)
      },
      phaseFocus: PHASE_FOCUS[d.phase],
      matrix: d.groups.map(function (k) { return matrixRow(findGroup(k), d); }),
      templates: buildTemplates(d),
      escalation: ESCALATION,
      metrics: METRICS
    };
  }

  // ---------- markdown ----------
  function cell(s) { return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); }

  function toMarkdown(plan, opts) {
    var o = opts || {};
    var p = plan.project;
    var out = [];
    out.push('# ' + p.name + ': communication plan', '');
    out.push('## Project overview', '');
    out.push('- **Type:** ' + p.type, '- **Phase:** ' + p.phase, '- **Duration:** ' + p.duration, '- **Impact:** ' + p.impact, '- **Baseline cadence:** ' + p.baseline, '');
    out.push('**Focus for this phase:** ' + plan.phaseFocus, '');
    out.push('## Stakeholder matrix', '');
    out.push('| Group | Engagement | Detail level | Cadence | Primary concerns |', '|---|---|---|---|---|');
    plan.matrix.forEach(function (r) {
      out.push('| ' + [r.group, r.engagement, r.detail, r.cadence, r.concerns.join(', ')].map(cell).join(' | ') + ' |');
    });
    out.push('');
    if (o.short) {
      out.push('_Message templates, escalation paths and success metrics are in the downloaded plan._');
      return out.join('\n');
    }
    out.push('## Message templates', '');
    plan.templates.forEach(function (t) {
      out.push('### ' + t.title, '');
      if (t.forGroups.length) out.push('For: ' + t.forGroups.join(', '), '');
      out.push('**Subject:** ' + t.subject, '', '```', t.body, '```', '');
    });
    out.push('## Escalation paths', '');
    plan.escalation.forEach(function (l) {
      out.push('### ' + l.level, '', '- **Timeframe:** ' + l.timeframe, '- **Issues:** ' + l.issues.join(', '), '- **Contacts:** ' + l.contacts.join(', '), '');
    });
    out.push('## Success metrics', '', '### Communication', '');
    plan.metrics.communication.forEach(function (m) { out.push('- ' + m); });
    out.push('', '### Project', '');
    plan.metrics.project.forEach(function (m) { out.push('- ' + m); });
    out.push('', '---', '_Generated by the Stakeholder Communication Generator, part of the Program Ops Toolkit. Cadences, escalation paths and metric targets are starting points: adjust them to your organization._');
    return out.join('\n');
  }

  function slug(name) {
    var s = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return (s || 'project') + '-communication-plan.md';
  }

  // ---------- GitHub issue link ----------
  var MAX_URL = 7000; // GitHub rejects very long query strings, so fall back to a shorter body.

  function parseRepo(text) {
    var parts = String(text || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '').split('/');
    if (parts.length !== 2) return null;
    var ok = parts.every(function (p) { return /^[A-Za-z0-9_.-]+$/.test(p) && p !== '.' && p !== '..'; });
    return ok ? { owner: parts[0], repo: parts[1] } : null;
  }

  // Returns { url, shortened } or null when the repository is not valid.
  function issueUrl(plan, repoText) {
    var repo = parseRepo(repoText);
    if (!repo) return null;
    var base = 'https://github.com/' + encodeURIComponent(repo.owner) + '/' + encodeURIComponent(repo.repo) + '/issues/new';
    function build(body) {
      return base + '?title=' + encodeURIComponent('Communication plan: ' + plan.project.name) + '&body=' + encodeURIComponent(body);
    }
    var url = build(toMarkdown(plan));
    var shortened = false;
    if (url.length > MAX_URL) { url = build(toMarkdown(plan, { short: true })); shortened = true; }
    return { url: url, shortened: shortened, tooLong: url.length > MAX_URL };
  }

  return {
    TYPES: TYPES, PHASES: PHASES, DURATIONS: DURATIONS, IMPACTS: IMPACTS, FREQUENCIES: FREQUENCIES, GROUPS: GROUPS,
    validate: validate, buildPlan: buildPlan, toMarkdown: toMarkdown, slug: slug, parseRepo: parseRepo, issueUrl: issueUrl,
    shiftFrequency: shiftFrequency
  };
}));
