/*
 * Decision Flow: pure logic. No DOM, no storage.
 * Loads in the browser as window.FlowLogic and in Node via require().
 *
 * One state object holds everything the four stages share:
 *   { v, capacity, cutMode, example,
 *     items:       [{ id, name, createdAt, brief{...}, cut{value,days}, inPlay }],
 *     assumptions: [{ id, itemId, name, impact, sure, test, owner, due, status }],
 *     decisions:   [{ id, itemId, decision, why, considered, change, owner, decidedOn, undo, review, status }],
 *     projects:    [{ id, itemId, name, goal, owner, sponsor, start, end, status }],
 *     milestones:  [{ id, projectId, name, due, doneOn }],
 *     tasks:       [{ id, projectId, milestoneId, title, owner, due, status, doneOn, notes }],
 *     raid:        [{ id, projectId, kind, title, likelihood, impact, owner, due, response, status, closedOn, fromAssumption }],
 *     updates:     [{ id, projectId, date, rag, summary, done, next, attention }] }
 *
 * The first four lists are the decide stages. The last five are the deliver stages.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlowLogic = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 1;
  var LIMITS = { items: 100, assumptions: 200, decisions: 200, projects: 30, milestones: 300, tasks: 1000, raid: 500, updates: 300 };

  // ---------- option lists ----------
  var EVIDENCE = [['one', 'Just this one request'], ['few', 'A few people have mentioned it'], ['seen', 'I have seen it happen myself'], ['data', 'I have numbers or records']];
  var REACH = [['unsure', 'I am not sure'], ['few', 'One or two people'], ['group', 'A team or group'], ['most', 'Most of our users']];
  var PAIN = [['unsure', 'I am not sure'], ['mild', 'A mild annoyance'], ['time', 'It costs them time'], ['block', 'It blocks them completely']];
  var TIMING = [['none', 'No specific timing'], ['planning', 'Within a future planning period'], ['date', 'Before a known date or event'], ['blocked', 'Work is blocked now']];
  var LISTS = { evidence: EVIDENCE, reach: REACH, pain: PAIN, timing: TIMING };
  var REACH_N = { few: 1, group: 2, most: 3 };
  var PAIN_N = { mild: 1, time: 2, block: 3 };
  var SCORE_TO_RATING = { 1: 1, 2: 1, 3: 2, 4: 3, 6: 4, 9: 5 };
  var VALUES = [[1, 'Nice to have'], [2, 'Helpful'], [3, 'Important'], [4, 'Very important'], [5, 'Critical']];
  var STEP = { explore: 'Explore further', learn: 'Learn before deciding', defer: 'Defer' };

  var IMPACT = [['small', 'A small problem'], ['big', 'A big problem'], ['sink', 'It would sink the idea']];
  var SURE = [['guess', 'Just a guess'], ['hints', 'I have some hints'], ['solid', 'I have solid evidence']];
  var A_STATUS = [['open', 'Not checked yet'], ['testing', 'Being checked'], ['right', "Checked: it's true"], ['wrong', 'Checked: it was wrong']];
  var IMPACT_N = { small: 1, big: 2, sink: 3 };
  var UNSURE_N = { solid: 1, hints: 2, guess: 3 };
  var BAND_LABEL = { first: 'Test first', soon: 'Test soon', low: 'Low worry' };
  var MAP_ROWS = [['sink', 'Would sink it'], ['big', 'A big problem'], ['small', 'A small problem']];
  var MAP_COLS = [['guess', 'Just a guess'], ['hints', 'Some hints'], ['solid', 'Solid evidence']];

  var UNDO = [['easy', 'Easy to undo'], ['costly', 'Possible, but it would cost us'], ['hard', 'Hard to undo']];
  var D_STATUS = [['active', 'In effect'], ['replaced', 'Replaced by a newer decision'], ['dropped', 'Dropped']];
  var D_STATUS_SHORT = { active: 'In effect', replaced: 'Replaced', dropped: 'Dropped' };

  var P_STATUS = [['planning', 'Planning'], ['active', 'In progress'], ['hold', 'On hold'], ['done', 'Done'], ['cancelled', 'Cancelled']];
  var T_STATUS = [['todo', 'To do'], ['doing', 'In progress'], ['blocked', 'Blocked'], ['done', 'Done']];
  var RAID_KIND = [['risk', 'Risk'], ['issue', 'Issue'], ['dependency', 'Dependency']];
  var LEVEL = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
  var LEVEL_N = { low: 1, medium: 2, high: 3 };
  var R_STATUS = [['open', 'Open'], ['mitigating', 'Being handled'], ['closed', 'Closed']];
  var RAG = [['green', 'On track'], ['amber', 'At risk'], ['red', 'Off track']];

  var BRIEF_TEXT = { request: 160, asker: 60, who: 120, goal: 300, today: 300, success: 300 };

  // ---------- small helpers ----------
  function plural(n, one, many) { return n === 1 ? one : many; }
  function labelOf(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === v) return list[i][1];
    return '';
  }
  function validIn(list, v) { return list.some(function (p) { return p[0] === v; }); }
  function str(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
  function listJoin(a) {
    if (a.length <= 1) return a.join('');
    if (a.length === 2) return a[0] + ' and ' + a[1];
    return a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1];
  }
  function fmtNum(n) { return String(Math.round(n * 100) / 100); }

  var seq = 0;
  function uid(prefix) {
    seq += 1;
    return prefix + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }
  function findById(list, id) {
    if (!id) return null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // ---------- dates ----------
  var todayOverride = null;
  function setToday(iso) { todayOverride = iso || null; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return todayOverride || localISO(new Date()); }
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt;
  }
  function addDays(iso, n) {
    var d = parseISO(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  // Adds whole months and clamps the day (Jan 31 + 1 month = Feb 28 or 29).
  function addMonths(iso, n) {
    var d = parseISO(iso);
    var y = d.getUTCFullYear();
    var m = d.getUTCMonth() + n;
    var day = d.getUTCDate();
    y += Math.floor(m / 12);
    m = ((m % 12) + 12) % 12;
    var dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    if (day > dim) day = dim;
    return y + '-' + pad(m + 1) + '-' + pad(day);
  }
  function daysFromToday(iso) { return Math.round((parseISO(iso) - parseISO(today())) / 86400000); }
  function fmtDate(iso) {
    var d = parseISO(iso);
    var o = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    if (d.getUTCFullYear() !== parseISO(today()).getUTCFullYear()) o.year = 'numeric';
    return d.toLocaleDateString('en-US', o);
  }

  // ---------- cleaning (used on load, import and migration) ----------
  function takeId(raw, prefix, used) {
    var id = raw && typeof raw.id === 'string' && /^[A-Za-z0-9_-]{3,48}$/.test(raw.id) && !used[raw.id] ? raw.id : uid(prefix);
    while (used[id]) id = uid(prefix);
    used[id] = true;
    return id;
  }

  function blankBrief() {
    var b = { request: '', asker: '', who: '', goal: '', today: '', success: '', evidence: '', reach: '', pain: '', timing: '', reviewBy: '', decision: '' };
    return b;
  }

  function cleanBrief(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    var out = blankBrief();
    Object.keys(BRIEF_TEXT).forEach(function (k) { out[k] = str(r[k], BRIEF_TEXT[k]); });
    Object.keys(LISTS).forEach(function (k) { out[k] = validIn(LISTS[k], r[k]) ? r[k] : ''; });
    out.reviewBy = parseISO(r.reviewBy) ? r.reviewBy : '';
    out.decision = STEP[r.decision] ? r.decision : '';
    return out;
  }

  function briefHasContent(b) {
    return Object.keys(b).some(function (k) { return k !== 'decision' && !!b[k]; });
  }

  function cleanItem(r, used, keep) {
    if (!r || typeof r !== 'object') return null;
    var brief = cleanBrief(r.brief);
    var name = str(r.name, 80);
    var cutRaw = r.cut && typeof r.cut === 'object' ? r.cut : {};
    var value = parseInt(cutRaw.value, 10);
    var days = parseFloat(cutRaw.days);
    var okValue = value >= 1 && value <= 5;
    var okDays = days > 0 && isFinite(days);
    var inPlay = r.inPlay === true && okValue && okDays;
    if (inPlay && !name && !brief.request) inPlay = false;
    if (!name && !briefHasContent(brief) && !(keep && typeof r.id === 'string' && keep[r.id])) return null;
    return {
      id: takeId(r, 'i', used),
      name: name,
      createdAt: parseISO(r.createdAt) ? r.createdAt : today(),
      brief: brief,
      cut: { value: okValue ? value : 3, days: okDays ? days : null },
      inPlay: inPlay,
      order: isFinite(parseFloat(r.order)) ? parseFloat(r.order) : null
    };
  }

  function cleanAssumption(r, used, itemIds) {
    if (!r || typeof r !== 'object') return null;
    var name = str(r.name, 140);
    if (!name || !validIn(IMPACT, r.impact) || !validIn(SURE, r.sure)) return null;
    return {
      id: takeId(r, 'a', used),
      itemId: typeof r.itemId === 'string' && itemIds[r.itemId] ? r.itemId : '',
      name: name,
      impact: r.impact,
      sure: r.sure,
      test: str(r.test, 160),
      owner: str(r.owner, 60),
      due: parseISO(r.due) ? r.due : '',
      status: validIn(A_STATUS, r.status) ? r.status : 'open'
    };
  }

  function cleanDecision(r, used, itemIds) {
    if (!r || typeof r !== 'object') return null;
    var decision = str(r.decision, 160);
    if (!decision) return null;
    return {
      id: takeId(r, 'd', used),
      itemId: typeof r.itemId === 'string' && itemIds[r.itemId] ? r.itemId : '',
      decision: decision,
      why: str(r.why, 400),
      considered: str(r.considered, 300),
      change: str(r.change, 200),
      owner: str(r.owner, 60),
      decidedOn: parseISO(r.decidedOn) ? r.decidedOn : today(),
      undo: validIn(UNDO, r.undo) ? r.undo : 'costly',
      review: parseISO(r.review) ? r.review : '',
      status: validIn(D_STATUS, r.status) ? r.status : 'active'
    };
  }

  function emptyState() {
    return { v: VERSION, capacity: 20, cutMode: 'auto', example: false, items: [], assumptions: [], decisions: [], projects: [], milestones: [], tasks: [], raid: [], updates: [] };
  }

  function cleanState(raw) {
    var out = emptyState();
    if (!raw || typeof raw !== 'object') return out;
    var cap = parseFloat(raw.capacity);
    out.capacity = cap >= 0 && isFinite(cap) ? cap : 20;
    out.cutMode = raw.cutMode === 'manual' ? 'manual' : 'auto';
    out.example = raw.example === true;
    var used = {};
    var referenced = {};
    [].concat(Array.isArray(raw.assumptions) ? raw.assumptions : [], Array.isArray(raw.decisions) ? raw.decisions : [], Array.isArray(raw.projects) ? raw.projects : []).forEach(function (r) {
      if (r && typeof r.itemId === 'string') referenced[r.itemId] = true;
    });
    (Array.isArray(raw.items) ? raw.items : []).slice(0, LIMITS.items).forEach(function (r) {
      var it = cleanItem(r, used, referenced);
      if (it) out.items.push(it);
    });
    var itemIds = {};
    out.items.forEach(function (it) { itemIds[it.id] = true; });
    (Array.isArray(raw.assumptions) ? raw.assumptions : []).slice(0, LIMITS.assumptions).forEach(function (r) {
      var a = cleanAssumption(r, used, itemIds);
      if (a) out.assumptions.push(a);
    });
    (Array.isArray(raw.decisions) ? raw.decisions : []).slice(0, LIMITS.decisions).forEach(function (r) {
      var d = cleanDecision(r, used, itemIds);
      if (d) out.decisions.push(d);
    });
    cleanDelivery(raw, out, used, itemIds);
    return out;
  }

  // ---------- migration from the four standalone tools ----------
  // legacy = { brief, cut, assumptions, decisions }, each an already-parsed object or null.
  function migrateLegacy(legacy) {
    if (!legacy) return null;
    var raw = emptyState();
    var cut = legacy.cut && typeof legacy.cut === 'object' ? legacy.cut : null;
    if (cut) {
      var cap = parseFloat(cut.capacity);
      if (cap >= 0 && isFinite(cap)) raw.capacity = cap;
      raw.cutMode = cut.mode === 'manual' ? 'manual' : 'auto';
      (Array.isArray(cut.items) ? cut.items : []).forEach(function (r, i) {
        if (r && typeof r === 'object') raw.items.push({ name: r.name, cut: { value: r.value, days: r.days }, inPlay: true, order: i });
      });
    }
    if (legacy.brief && typeof legacy.brief === 'object') raw.items.push({ name: '', brief: legacy.brief, inPlay: false });
    if (legacy.assumptions && Array.isArray(legacy.assumptions.items)) raw.assumptions = legacy.assumptions.items;
    if (legacy.decisions && Array.isArray(legacy.decisions.items)) raw.decisions = legacy.decisions.items;
    var out = cleanState(raw);
    if (!out.items.length && !out.assumptions.length && !out.decisions.length) return null;
    return out;
  }

  // ---------- items ----------
  function newItem(name) {
    return {
      id: uid('i'),
      name: str(name || '', 80),
      createdAt: today(),
      brief: blankBrief(),
      cut: { value: 3, days: null },
      inPlay: false,
      order: null
    };
  }
  function itemName(it) { return it.name || it.brief.request || 'Untitled request'; }
  function assumptionsFor(state, itemId) { return state.assumptions.filter(function (a) { return a.itemId === itemId; }); }
  function decisionsFor(state, itemId) { return state.decisions.filter(function (d) { return d.itemId === itemId; }); }

  // Removes an item. Its assumptions and decisions are kept, just unlinked.
  function removeItem(state, id) {
    state.items = state.items.filter(function (it) { return it.id !== id; });
    state.assumptions.forEach(function (a) { if (a.itemId === id) a.itemId = ''; });
    state.decisions.forEach(function (d) { if (d.itemId === id) d.itemId = ''; });
    state.projects.forEach(function (p) { if (p.itemId === id) p.itemId = ''; });
  }

  // ---------- Request Brief ----------
  function analyzeBrief(b) {
    function val(k) { return (b[k] || '').trim(); }
    var evOk = ['few', 'seen', 'data'].indexOf(b.evidence) > -1;
    var reachOk = !!REACH_N[b.reach];
    var painOk = !!PAIN_N[b.pain];
    var checks = [
      { key: 'who', label: 'Who has the problem', short: 'who has the problem', ok: !!val('who'), q: 'Who runs into this problem most often?' },
      { key: 'goal', label: 'What they are trying to get done', short: 'what they are trying to get done', ok: !!val('goal'), q: 'What are they trying to get done when it comes up?' },
      { key: 'today', label: 'What they do today', short: 'what they do today', ok: !!val('today'), optional: true, q: 'What do they do today when it comes up?' },
      { key: 'success', label: 'What success looks like', short: 'what success looks like', ok: !!val('success'), optional: true, q: 'How would we know the problem is solved?' },
      { key: 'evidence', label: 'Evidence this matters', short: 'real evidence', ok: evOk, q: 'Have you seen this happen, heard about it from others, or found numbers or records?' },
      { key: 'reach', label: 'How many people are affected', short: 'how many people are affected', ok: reachOk, q: 'Roughly how many people run into this?' },
      { key: 'pain', label: 'How bad it is', short: 'how bad it is', ok: painOk, q: 'How much does it get in their way?' },
      { key: 'timing', label: 'Timing context', short: 'timing context', ok: !!val('timing'), optional: true, q: 'Is there a date, event, or blocked work that creates urgency?' }
    ];
    var suggestion, reason;
    if (!val('who') || !val('goal')) {
      suggestion = 'learn';
      reason = 'We cannot describe the problem yet. We still need to know who has it and what they are trying to get done.';
    } else if (b.reach === 'few' && b.pain === 'mild') {
      suggestion = 'defer';
      reason = 'Only one or two people are affected, and it is a mild annoyance. Consider deferring, unless timing or other context changes the priority.';
    } else if (evOk && reachOk && painOk) {
      suggestion = 'explore';
      reason = 'The problem is understandable and there is evidence of reach and impact. Explore the problem or test assumptions before making any delivery commitment.';
    } else {
      suggestion = 'learn';
      var gaps = checks.filter(function (c) { return !c.ok && !c.optional; }).map(function (c) { return c.short; });
      reason = 'Still unknown: ' + listJoin(gaps) + '.';
    }
    var rating = null;
    if (reachOk && painOk) rating = SCORE_TO_RATING[REACH_N[b.reach] * PAIN_N[b.pain]];
    return {
      hasRequest: !!val('request'),
      checks: checks,
      suggestion: suggestion,
      reason: reason,
      rating: rating,
      effective: b.decision || suggestion
    };
  }

  function briefRows(b, a) {
    function val(k) { return (b[k] || '').trim(); }
    var rows = [
      ['Requested by', val('asker') || 'Not specified'],
      ['Original request', val('request')],
      ['Who has the problem', val('who') || 'Not known yet'],
      ['What they are trying to get done', val('goal') || 'Not known yet'],
      ['What they do today', val('today') || 'Not known yet'],
      ['How success would be measured', val('success') || 'Not known yet'],
      ['Evidence', labelOf(EVIDENCE, b.evidence) || 'Not known yet'],
      ['Reach', labelOf(REACH, b.reach) || 'Not known yet'],
      ['Impact', labelOf(PAIN, b.pain) || 'Not known yet'],
      ['Timing', labelOf(TIMING, b.timing) || 'Not known yet'],
      ['Review by', val('reviewBy') || 'Not set'],
      ['Next step', STEP[a.effective]]
    ];
    if (a.effective === 'explore' && a.rating) rows.push(['Suggested rating for The Cut Line', labelOf(VALUES, a.rating)]);
    return rows;
  }

  function briefText(b, a) {
    var lines = ['REQUEST BRIEF', ''];
    briefRows(b, a).forEach(function (r) { lines.push(r[0] + ': ' + r[1]); });
    var unknown = a.checks.filter(function (c) { return !c.ok && !c.optional; }).map(function (c) { return c.label; });
    if (unknown.length) lines.push('', 'Unknowns to learn', '- ' + unknown.join('\n- '));
    return lines.join('\n');
  }

  function replyText(b, a) {
    function val(k) { return (b[k] || '').trim(); }
    var out = [val('asker') ? 'Hi ' + val('asker') + ',' : 'Hi,', ''];
    if (a.effective === 'explore') {
      out.push('Thanks for bringing this to me. Here is how I understand it:', '- What you asked for: ' + val('request'));
      if (val('who')) out.push('- Who it affects: ' + val('who'));
      if (val('goal')) out.push('- What they are trying to get done: ' + val('goal'));
      if (val('success')) out.push('- How we would know it is solved: ' + val('success'));
      out.push('', 'I would like to explore this further and test the assumptions behind the request before making a delivery commitment. I will include it in the next prioritization discussion and keep you updated.');
    } else if (a.effective === 'learn') {
      out.push('Thanks for bringing this to me. I want to make sure we understand the problem before deciding what to do.', '');
      var qs = a.checks.filter(function (c) { return !c.ok && !c.optional; }).map(function (c) { return c.q; });
      if (!qs.length) qs = ['Can you share one recent example of when this came up?', 'What would be different if the problem were solved?'];
      out.push('Could you help with these questions?');
      qs.forEach(function (q, i) { out.push((i + 1) + '. ' + q); });
    } else {
      out.push('Thanks for the suggestion ("' + val('request') + '"). I have recorded it for a later review.', '');
      var reach = { few: 'one or two people', group: 'a team or group of people', most: 'most of our users' }[b.reach];
      var pain = { mild: 'it is a mild annoyance', time: 'it costs them time', block: 'it blocks them completely' }[b.pain];
      if (reach && pain) out.push('From what I know, it affects ' + reach + ', and ' + pain + '.');
      out.push('', 'I am deferring it for now, not ruling it out. We can revisit it at the next planning discussion' + (val('reviewBy') ? ' (currently noted for ' + val('reviewBy') + ')' : '') + '.');
    }
    out.push('', 'Thanks,');
    return out.join('\n');
  }

  // ---------- The Cut Line ----------
  function orderedPlay(state) {
    var list = state.items.filter(function (it) { return it.inPlay; });
    if (state.cutMode === 'manual') {
      var pos = {};
      list.forEach(function (it, i) { pos[it.id] = i; });
      return list.slice().sort(function (a, b) {
        var oa = a.order === null ? Infinity : a.order;
        var ob = b.order === null ? Infinity : b.order;
        if (oa !== ob) return oa < ob ? -1 : 1;
        return pos[a.id] - pos[b.id];
      });
    }
    return list.slice().sort(function (a, b) {
      var ra = a.cut.value / a.cut.days;
      var rb = b.cut.value / b.cut.days;
      if (rb !== ra) return rb - ra;
      if (b.cut.value !== a.cut.value) return b.cut.value - a.cut.value;
      return itemName(a).localeCompare(itemName(b));
    });
  }

  // Walk down the list, adding days, until the next item would not fit.
  function computeCut(state) {
    var list = orderedPlay(state);
    var hasCapacity = state.capacity > 0;
    var used = 0;
    var cut = 0;
    if (hasCapacity) {
      while (cut < list.length && used + list[cut].cut.days <= state.capacity + 1e-9) {
        used = Math.round((used + list[cut].cut.days) * 1e6) / 1e6;
        cut += 1;
      }
    }
    var waitDays = 0;
    for (var i = cut; i < list.length; i++) waitDays = Math.round((waitDays + list[i].cut.days) * 1e6) / 1e6;
    return { list: list, hasCapacity: hasCapacity, cut: cut, used: used, waitDays: waitDays };
  }

  function cutSummary(state, c) {
    var n = c.list.length;
    if (n === 0) return 'Add your first idea to see where the line falls.';
    if (!c.hasCapacity) return 'Enter how many days of work your team has to see where the line falls.';
    if (c.cut === n) {
      return 'Everything fits: ' + n + ' ' + plural(n, 'idea', 'ideas') + ', using ' + fmtNum(c.used) + ' of ' + fmtNum(state.capacity) + ' days.';
    }
    if (c.cut === 0) {
      return 'Nothing fits yet. The top idea needs ' + fmtNum(c.list[0].cut.days) + ' days and you have ' + fmtNum(state.capacity) + '.';
    }
    var wait = n - c.cut;
    return c.cut + ' of ' + n + ' ' + plural(n, 'idea makes', 'ideas make') + ' the cut, using ' +
      fmtNum(c.used) + ' of ' + fmtNum(state.capacity) + ' days. ' + wait + ' ' + plural(wait, 'waits', 'wait') + ' for next time.';
  }

  function cutText(state) {
    var c = computeCut(state);
    var lines = ['The Cut Line: ' + fmtNum(state.capacity) + ' days of work', ''];
    function row(it, i) {
      return (i + 1) + '. ' + itemName(it) + ' (' + labelOf(VALUES, it.cut.value) + ', ' + fmtNum(it.cut.days) + ' ' + plural(it.cut.days, 'day', 'days') + ')';
    }
    if (!c.hasCapacity) {
      c.list.forEach(function (it, i) { lines.push(row(it, i)); });
    } else {
      lines.push('Makes the cut (' + fmtNum(c.used) + ' days):');
      c.list.slice(0, c.cut).forEach(function (it, i) { lines.push(row(it, i)); });
      if (c.cut < c.list.length) {
        lines.push('', 'Not this time (' + fmtNum(c.waitDays) + ' days):');
        c.list.slice(c.cut).forEach(function (it, i) { lines.push(row(it, c.cut + i)); });
      }
    }
    return lines.join('\n');
  }

  // Puts an item on the Cut Line. Returns false if the numbers are not usable.
  function putOnList(state, id, value, days) {
    var it = findById(state.items, id);
    value = parseInt(value, 10);
    days = parseFloat(days);
    if (!it || !(value >= 1 && value <= 5) || !(days > 0) || !isFinite(days)) return false;
    if (!it.name && !it.brief.request) return false;
    it.cut = { value: value, days: days };
    var last = -1;
    state.items.forEach(function (o) { if (o.inPlay && o.order !== null && o.order > last) last = o.order; });
    it.order = last + 1;
    it.inPlay = true;
    return true;
  }

  // Moves an item up or down. Switches the list to manual order, as the old Cut Line did.
  function moveInPlay(state, id, delta) {
    var list = orderedPlay(state);
    var idx = -1;
    list.forEach(function (it, i) { if (it.id === id) idx = i; });
    var to = idx + delta;
    if (idx < 0 || to < 0 || to >= list.length) return false;
    var tmp = list[idx];
    list[idx] = list[to];
    list[to] = tmp;
    list.forEach(function (it, i) { it.order = i; });
    state.cutMode = 'manual';
    return true;
  }

  // ---------- Assumption Board ----------
  // filter: 'all', 'general' (no linked idea), or an item id.
  function inFilter(rec, filter) {
    if (!filter || filter === 'all') return true;
    return rec.itemId === (filter === 'general' ? '' : filter);
  }
  function risk(a) { return IMPACT_N[a.impact] * UNSURE_N[a.sure]; }
  function band(r) { return r >= 6 ? 'first' : (r >= 3 ? 'soon' : 'low'); }
  function isActiveAssumption(a) { return a.status === 'open' || a.status === 'testing'; }

  function activeAssumptions(state, filter) {
    return state.assumptions.filter(function (a) { return isActiveAssumption(a) && inFilter(a, filter); }).sort(function (a, b) {
      var d = risk(b) - risk(a);
      if (d) return d;
      d = IMPACT_N[b.impact] - IMPACT_N[a.impact];
      if (d) return d;
      if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
      if (a.due && !b.due) return -1;
      if (!a.due && b.due) return 1;
      return a.name.localeCompare(b.name);
    });
  }
  function checkedAssumptions(state, filter) {
    return state.assumptions.filter(function (a) { return !isActiveAssumption(a) && inFilter(a, filter); });
  }

  function assumptionSummary(state, filter) {
    var list = activeAssumptions(state, filter);
    var total = state.assumptions.filter(function (a) { return inFilter(a, filter); }).length;
    if (!total) return 'Add your first assumption to see where to look first.';
    if (!list.length) return 'Everything on the board has been checked.';
    var first = list.filter(function (a) { return band(risk(a)) === 'first'; }).length;
    var s = list.length + ' ' + plural(list.length, 'assumption', 'assumptions') + ' left to check. ';
    if (first) s += first + ' ' + plural(first, 'needs', 'need') + ' checking first. Start with \u201c' + list[0].name + '\u201d.';
    else s += 'None look urgent. Start with \u201c' + list[0].name + '\u201d.';
    return s;
  }

  function assumptionDue(a) {
    if (!a.due) return null;
    var n = daysFromToday(a.due);
    if (n === 0) return { text: 'Check by today', overdue: false };
    if (n > 0) return { text: 'Check by ' + fmtDate(a.due) + ' (in ' + n + ' ' + plural(n, 'day', 'days') + ')', overdue: false };
    var k = -n;
    return { text: 'Overdue: was due ' + fmtDate(a.due) + ' (' + k + ' ' + plural(k, 'day', 'days') + ' ago)', overdue: true };
  }

  function assumptionLines(a, i) {
    var out = [(i + 1) + '. [' + BAND_LABEL[band(risk(a))] + '] ' + a.name];
    out.push('   If wrong: ' + labelOf(IMPACT, a.impact) + '. How sure: ' + labelOf(SURE, a.sure) + '.');
    var bits = [];
    if (a.test) bits.push('Cheapest test: ' + a.test);
    if (a.owner) bits.push('Who: ' + a.owner);
    if (a.due) bits.push('Check by: ' + a.due);
    if (a.status === 'testing') bits.push('Status: Being checked');
    if (bits.length) out.push('   ' + bits.join('; '));
    return out;
  }

  function assumptionsText(state, filter) {
    var list = activeAssumptions(state, filter);
    var out = ['Assumption Board', ''];
    if (list.length) {
      out.push('Check these:');
      list.forEach(function (a, i) { out = out.concat(assumptionLines(a, i)); });
    } else {
      out.push('Nothing left to check.');
    }
    var done = checkedAssumptions(state, filter);
    if (done.length) {
      out.push('', 'Already checked:');
      done.forEach(function (a) { out.push('- ' + a.name + ' (' + labelOf(A_STATUS, a.status) + ')'); });
    }
    return out.join('\n');
  }

  // What was checked for an idea, written as a starting point for the "why" of a decision.
  function whyFromAssumptions(state, itemId) {
    var done = checkedAssumptions(state, itemId || 'general').slice(0, 3);
    if (!done.length) return '';
    return done.map(function (a) {
      return (a.status === 'wrong' ? 'Turned out wrong: ' : 'Checked and true: ') + a.name;
    }).join('. ').slice(0, 400);
  }

  // ---------- Decision Log ----------
  function isDue(d) { return d.status === 'active' && !!d.review && d.review <= today(); }
  function decisionMatches(state, d, q) {
    if (!q) return true;
    var it = findById(state.items, d.itemId);
    return [d.decision, d.why, d.considered, d.change, d.owner, it ? itemName(it) : ''].join(' ').toLowerCase().indexOf(q) > -1;
  }
  function decisionGroups(state, query) {
    var q = (query || '').trim().toLowerCase();
    var list = state.decisions.filter(function (d) { return decisionMatches(state, d, q); });
    return {
      due: list.filter(isDue).sort(function (a, b) {
        if (a.review !== b.review) return a.review < b.review ? -1 : 1;
        return a.decision.localeCompare(b.decision);
      }),
      rest: list.filter(function (d) { return !isDue(d); }).sort(function (a, b) {
        var ra = a.status === 'active' ? 0 : 1;
        var rb = b.status === 'active' ? 0 : 1;
        if (ra !== rb) return ra - rb;
        if (a.decidedOn !== b.decidedOn) return a.decidedOn < b.decidedOn ? 1 : -1;
        return a.decision.localeCompare(b.decision);
      })
    };
  }
  function reviewInfo(d) {
    if (d.status !== 'active') return null;
    if (!d.review) return { text: 'No date set to look at it again', due: false, none: true };
    var n = daysFromToday(d.review);
    if (n > 0) return { text: 'Second look on ' + fmtDate(d.review) + ' (in ' + n + ' ' + plural(n, 'day', 'days') + ')', due: false };
    if (n === 0) return { text: 'Second look is due today', due: true };
    var k = -n;
    return { text: 'Second look was due ' + fmtDate(d.review) + ' (' + k + ' ' + plural(k, 'day', 'days') + ' ago)', due: true };
  }
  function decisionSummary(state) {
    var total = state.decisions.length;
    if (!total) return 'No decisions yet. Record the first one above.';
    var due = state.decisions.filter(isDue).length;
    return total + ' ' + plural(total, 'decision', 'decisions') + ' recorded. ' +
      (due ? due + ' ' + plural(due, 'is', 'are') + ' due for a second look.' : 'None are due for a second look.');
  }
  function decisionText(state, d) {
    var it = findById(state.items, d.itemId);
    var out = ['Decision: ' + d.decision];
    if (it) out.push('About: ' + itemName(it));
    out.push('Decided on: ' + d.decidedOn);
    if (d.why) out.push('Why: ' + d.why);
    if (d.considered) out.push('Also considered: ' + d.considered);
    if (d.change) out.push('Would change my mind if: ' + d.change);
    if (d.owner) out.push('Owner: ' + d.owner);
    out.push('How hard to undo: ' + labelOf(UNDO, d.undo));
    if (d.review) out.push('Second look: ' + d.review);
    out.push('Status: ' + labelOf(D_STATUS, d.status));
    return out.join('\n');
  }
  function allDecisionsText(state) {
    var g = decisionGroups(state, '');
    var all = g.due.concat(g.rest);
    if (!all.length) return 'Decision Log\n\nNo decisions yet.';
    return 'Decision Log\n\n' + all.map(function (d) { return decisionText(state, d); }).join('\n\n');
  }

  // ---------- one idea, start to finish ----------
  function journeyText(state, it) {
    var out = ['DECISION FLOW: ' + itemName(it), ''];
    var b = it.brief;
    var a = analyzeBrief(b);

    out.push('1. Request Brief');
    if (a.hasRequest) briefRows(b, a).forEach(function (r) { out.push('   ' + r[0] + ': ' + r[1]); });
    else out.push('   No brief written yet.');

    out.push('', '2. The Cut Line');
    if (!it.inPlay) {
      out.push('   Not on the list.');
    } else {
      var c = computeCut(state);
      var idx = c.list.indexOf(it);
      var what = labelOf(VALUES, it.cut.value) + ', ' + fmtNum(it.cut.days) + ' ' + plural(it.cut.days, 'day', 'days');
      if (!c.hasCapacity) out.push('   On the list (' + what + '). Capacity is not set, so there is no line yet.');
      else out.push('   Rank ' + (idx + 1) + ' of ' + c.list.length + ': ' + (idx < c.cut ? 'makes the cut' : 'does not make the cut this time') + ' (' + what + ', against ' + fmtNum(state.capacity) + ' days).');
    }

    var as = assumptionsFor(state, it.id);
    out.push('', '3. Assumptions' + (as.length ? ' (' + as.length + ')' : ''));
    if (!as.length) out.push('   None recorded.');
    activeAssumptions(state, it.id).forEach(function (x, i) {
      assumptionLines(x, i).forEach(function (line) { out.push('   ' + line); });
    });
    checkedAssumptions(state, it.id).forEach(function (x) {
      out.push('   - ' + x.name + ' (' + labelOf(A_STATUS, x.status) + ')');
    });

    var ds = decisionsFor(state, it.id);
    out.push('', '4. Decisions' + (ds.length ? ' (' + ds.length + ')' : ''));
    if (!ds.length) out.push('   None recorded.');
    ds.forEach(function (d) {
      out.push('   - ' + d.decision + ' (' + D_STATUS_SHORT[d.status] + ', decided ' + d.decidedOn + ')');
      if (d.why) out.push('     Why: ' + d.why);
      if (d.review && d.status === 'active') out.push('     Second look: ' + d.review);
    });

    var ps = projectsFor(state, it.id);
    out.push('', '5. Delivery' + (ps.length ? ' (' + ps.length + ' ' + plural(ps.length, 'project', 'projects') + ')' : ''));
    if (!ps.length) out.push('   No project started.');
    ps.forEach(function (p) {
      out.push('   - ' + p.name + ' (' + labelOf(P_STATUS, p.status) + ')');
      out.push('     Progress: ' + progressLine(state, p.id));
      var nm = nextMilestone(state, p.id);
      if (nm) out.push('     Next milestone: ' + nm.name + (nm.due ? ', ' + nm.due : ''));
      var lu = latestUpdate(state, p.id);
      if (lu) out.push('     Last update (' + lu.date + '): ' + labelOf(RAG, lu.rag));
      var openRisks = raidFor(state, p.id).filter(isOpenRaid).length;
      if (openRisks) out.push('     Open risks and issues: ' + openRisks);
    });
    return out.join('\n');
  }

  // =====================================================================
  // DELIVERY: projects, milestones, tasks, risks and issues, status updates
  // =====================================================================
  function isoOrEmpty(v) { return parseISO(v) ? v : ''; }

  function cleanProject(r, used, itemIds) {
    if (!r || typeof r !== 'object') return null;
    var name = str(r.name, 120);
    if (!name) return null;
    var start = isoOrEmpty(r.start);
    var end = isoOrEmpty(r.end);
    if (start && end && end < start) end = '';
    return {
      id: takeId(r, 'p', used),
      itemId: typeof r.itemId === 'string' && itemIds[r.itemId] ? r.itemId : '',
      name: name,
      goal: str(r.goal, 300),
      owner: str(r.owner, 60),
      sponsor: str(r.sponsor, 60),
      start: start,
      end: end,
      status: validIn(P_STATUS, r.status) ? r.status : 'planning'
    };
  }
  function cleanMilestone(r, used, projectIds) {
    if (!r || typeof r !== 'object') return null;
    var name = str(r.name, 100);
    if (!name || typeof r.projectId !== 'string' || !projectIds[r.projectId]) return null;
    var doneOn = isoOrEmpty(r.doneOn) || (r.done === true ? today() : '');
    return { id: takeId(r, 'm', used), projectId: r.projectId, name: name, due: isoOrEmpty(r.due), doneOn: doneOn };
  }
  function cleanTask(r, used, projectIds, milestones) {
    if (!r || typeof r !== 'object') return null;
    var title = str(r.title, 140);
    if (!title || typeof r.projectId !== 'string' || !projectIds[r.projectId]) return null;
    var ms = typeof r.milestoneId === 'string' ? milestones[r.milestoneId] : null;
    var status = validIn(T_STATUS, r.status) ? r.status : 'todo';
    return {
      id: takeId(r, 't', used),
      projectId: r.projectId,
      milestoneId: ms === r.projectId ? r.milestoneId : '',
      title: title,
      owner: str(r.owner, 60),
      due: isoOrEmpty(r.due),
      status: status,
      doneOn: status === 'done' ? (isoOrEmpty(r.doneOn) || today()) : '',
      notes: str(r.notes, 300)
    };
  }
  function cleanRaid(r, used, projectIds, assumptionIds) {
    if (!r || typeof r !== 'object') return null;
    var title = str(r.title, 140);
    if (!title || typeof r.projectId !== 'string' || !projectIds[r.projectId]) return null;
    var kind = validIn(RAID_KIND, r.kind) ? r.kind : 'risk';
    var status = validIn(R_STATUS, r.status) ? r.status : 'open';
    return {
      id: takeId(r, 'r', used),
      projectId: r.projectId,
      kind: kind,
      title: title,
      // Only a risk is uncertain. An issue is happening and a dependency is a fact, so both count as certain.
      likelihood: kind === 'risk' ? (validIn(LEVEL, r.likelihood) ? r.likelihood : 'medium') : 'high',
      impact: validIn(LEVEL, r.impact) ? r.impact : 'medium',
      owner: str(r.owner, 60),
      due: isoOrEmpty(r.due),
      response: str(r.response, 300),
      status: status,
      closedOn: status === 'closed' ? (isoOrEmpty(r.closedOn) || today()) : '',
      fromAssumption: typeof r.fromAssumption === 'string' && assumptionIds[r.fromAssumption] ? r.fromAssumption : ''
    };
  }
  function cleanUpdate(r, used, projectIds) {
    if (!r || typeof r !== 'object') return null;
    if (typeof r.projectId !== 'string' || !projectIds[r.projectId]) return null;
    var u = {
      id: takeId(r, 'u', used),
      projectId: r.projectId,
      date: isoOrEmpty(r.date) || today(),
      rag: validIn(RAG, r.rag) ? r.rag : 'green',
      summary: str(r.summary, 400),
      done: str(r.done, 800),
      next: str(r.next, 800),
      attention: str(r.attention, 800)
    };
    return (u.summary || u.done || u.next || u.attention) ? u : null;
  }

  function cleanDelivery(raw, out, used, itemIds) {
    var assumptionIds = {};
    out.assumptions.forEach(function (a) { assumptionIds[a.id] = true; });
    function take(key, limit, fn) {
      (Array.isArray(raw[key]) ? raw[key] : []).slice(0, limit).forEach(function (r) {
        var rec = fn(r);
        if (rec) out[key].push(rec);
      });
    }
    var projectIds = {};
    take('projects', LIMITS.projects, function (r) { return cleanProject(r, used, itemIds); });
    out.projects.forEach(function (p) { projectIds[p.id] = true; });
    take('milestones', LIMITS.milestones, function (r) { return cleanMilestone(r, used, projectIds); });
    var milestoneProject = {};
    out.milestones.forEach(function (m) { milestoneProject[m.id] = m.projectId; });
    take('tasks', LIMITS.tasks, function (r) { return cleanTask(r, used, projectIds, milestoneProject); });
    take('raid', LIMITS.raid, function (r) { return cleanRaid(r, used, projectIds, assumptionIds); });
    take('updates', LIMITS.updates, function (r) { return cleanUpdate(r, used, projectIds); });
  }

  // The app builds and edits delivery records through the same cleaning as loading and import,
  // so a record made by hand can never be less valid than one that was imported.
  function makeRecord(state, key, rec) {
    var raw = { items: state.items, assumptions: state.assumptions, projects: state.projects, milestones: state.milestones };
    raw[key] = [rec];
    return cleanState(raw)[key][0] || null;
  }
  function updateRecord(state, key, target, changes) {
    var clean = makeRecord(state, key, Object.assign({}, target, changes));
    if (!clean) return false;
    Object.keys(clean).forEach(function (k) { target[k] = clean[k]; });
    return true;
  }

  function removeProject(state, id) {
    function not(x) { return x.projectId !== id; }
    state.projects = state.projects.filter(function (p) { return p.id !== id; });
    state.milestones = state.milestones.filter(not);
    state.tasks = state.tasks.filter(not);
    state.raid = state.raid.filter(not);
    state.updates = state.updates.filter(not);
  }
  function removeMilestone(state, id) {
    state.milestones = state.milestones.filter(function (m) { return m.id !== id; });
    state.tasks.forEach(function (t) { if (t.milestoneId === id) t.milestoneId = ''; });
  }
  function projectsFor(state, itemId) { return state.projects.filter(function (p) { return p.itemId === itemId; }); }

  // A new project starts from a request when there is one, so nothing is typed twice.
  function newProjectFields(state, itemId) {
    var it = findById(state.items, itemId);
    var b = it ? it.brief : null;
    return {
      itemId: it ? it.id : '',
      name: it ? itemName(it) : '',
      goal: b ? (b.goal || b.success || '') : '',
      owner: '', sponsor: b ? (b.asker || '') : '',
      start: today(),
      end: it && it.cut && it.cut.days ? addDays(today(), Math.max(7, Math.ceil(it.cut.days / 5) * 7)) : '',
      status: 'planning'
    };
  }
  function madeTheCut(state) {
    var c = computeCut(state);
    return c.hasCapacity ? c.list.slice(0, c.cut) : [];
  }
  // Requests that made the cut and have no project yet.
  function readyToStart(state) {
    return madeTheCut(state).filter(function (it) { return !projectsFor(state, it.id).length; });
  }

  // ---------- dates for delivery ----------
  function dueInfo(iso, finished) {
    if (!iso) return { text: 'No date', overdue: false, none: true };
    if (finished) return { text: fmtDate(iso), overdue: false };
    var n = daysFromToday(iso);
    if (n === 0) return { text: 'Due today', overdue: false };
    if (n > 0) return { text: 'Due ' + fmtDate(iso) + ' (in ' + n + ' ' + plural(n, 'day', 'days') + ')', overdue: false };
    var k = -n;
    return { text: 'Overdue: was due ' + fmtDate(iso) + ' (' + k + ' ' + plural(k, 'day', 'days') + ' ago)', overdue: true };
  }
  function isLateTask(t) { return t.status !== 'done' && !!t.due && t.due < today(); }
  function isLateMilestone(m) { return !m.doneOn && !!m.due && m.due < today(); }
  function byDue(a, b) {
    if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
    if (a.due && !b.due) return -1;
    if (!a.due && b.due) return 1;
    return 0;
  }

  // ---------- milestones and tasks ----------
  function milestonesFor(state, pid) {
    return state.milestones.filter(function (m) { return m.projectId === pid; }).sort(byDue);
  }
  function tasksFor(state, pid) { return state.tasks.filter(function (t) { return t.projectId === pid; }); }
  function raidFor(state, pid) { return state.raid.filter(function (r) { return r.projectId === pid; }); }
  function updatesFor(state, pid) {
    // Newest first. Updates saved on the same day keep the order they were saved in.
    return state.updates.map(function (u, i) { return { u: u, i: i }; })
      .filter(function (x) { return x.u.projectId === pid; })
      .sort(function (a, b) { return a.u.date === b.u.date ? b.i - a.i : (a.u.date < b.u.date ? 1 : -1); })
      .map(function (x) { return x.u; });
  }
  function latestUpdate(state, pid) { return updatesFor(state, pid)[0] || null; }

  function setTaskStatus(t, status) {
    if (!validIn(T_STATUS, status)) return false;
    t.status = status;
    t.doneOn = status === 'done' ? (t.doneOn || today()) : '';
    return true;
  }
  function setMilestoneDone(m, done) { m.doneOn = done ? (m.doneOn || today()) : ''; }

  function projectProgress(state, pid) {
    var tasks = tasksFor(state, pid);
    var p = { total: tasks.length, todo: 0, doing: 0, blocked: 0, done: 0, late: 0, pct: 0 };
    tasks.forEach(function (t) {
      p[t.status] += 1;
      if (isLateTask(t)) p.late += 1;
    });
    p.pct = p.total ? Math.round(p.done / p.total * 100) : 0;
    return p;
  }
  function milestoneProgress(state, m) {
    var tasks = state.tasks.filter(function (t) { return t.milestoneId === m.id; });
    var done = tasks.filter(function (t) { return t.status === 'done'; }).length;
    return { total: tasks.length, done: done, pct: tasks.length ? Math.round(done / tasks.length * 100) : 0 };
  }
  function nextMilestone(state, pid) {
    return milestonesFor(state, pid).filter(function (m) { return !m.doneOn; })[0] || null;
  }
  function progressLine(state, pid) {
    var p = projectProgress(state, pid);
    if (!p.total) return 'No tasks yet.';
    var parts = [p.done + ' of ' + p.total + ' ' + plural(p.total, 'task', 'tasks') + ' done (' + p.pct + '%)'];
    if (p.blocked) parts.push(p.blocked + ' blocked');
    if (p.late) parts.push(p.late + ' overdue');
    return parts.join(', ') + '.';
  }

  function taskMatches(t, filter) {
    if (!filter) return true;
    if (filter.owner === '__none' && t.owner) return false;
    if (filter.owner && filter.owner !== '__none' && t.owner.toLowerCase() !== filter.owner.toLowerCase()) return false;
    if (filter.milestone === '__none' && t.milestoneId) return false;
    if (filter.milestone && filter.milestone !== '__none' && t.milestoneId !== filter.milestone) return false;
    return true;
  }
  function boardColumns(state, pid, filter) {
    var cols = { todo: [], doing: [], blocked: [], done: [] };
    tasksFor(state, pid).filter(function (t) { return taskMatches(t, filter); }).forEach(function (t) { cols[t.status].push(t); });
    ['todo', 'doing', 'blocked'].forEach(function (k) {
      cols[k] = cols[k].map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) {
        var la = isLateTask(a.t), lb = isLateTask(b.t);
        if (la !== lb) return la ? -1 : 1;
        return byDue(a.t, b.t) || a.i - b.i;
      }).map(function (x) { return x.t; });
    });
    cols.done.sort(function (a, b) { return a.doneOn < b.doneOn ? 1 : (a.doneOn > b.doneOn ? -1 : 0); });
    return cols;
  }
  function taskOwners(state, pid) {
    var seen = {};
    var out = [];
    tasksFor(state, pid).forEach(function (t) {
      var k = t.owner.toLowerCase();
      if (t.owner && !seen[k]) { seen[k] = true; out.push(t.owner); }
    });
    return out.sort(function (a, b) { return a.localeCompare(b); });
  }

  // ---------- risks and issues ----------
  function raidScore(r) { return LEVEL_N[r.likelihood] * LEVEL_N[r.impact]; }
  function raidBand(score) { return score >= 6 ? 'high' : (score >= 3 ? 'medium' : 'low'); }
  function isOpenRaid(r) { return r.status !== 'closed'; }
  function raidSplit(state, pid, kind) {
    var all = raidFor(state, pid).filter(function (r) { return !kind || r.kind === kind; });
    var open = all.filter(isOpenRaid).sort(function (a, b) {
      return (raidScore(b) - raidScore(a)) || byDue(a, b) || a.title.localeCompare(b.title);
    });
    var closed = all.filter(function (r) { return !isOpenRaid(r); }).sort(function (a, b) { return a.closedOn < b.closedOn ? 1 : (a.closedOn > b.closedOn ? -1 : 0); });
    return { open: open, closed: closed };
  }
  function raidSummary(state, pid) {
    var open = raidFor(state, pid).filter(isOpenRaid);
    if (!raidFor(state, pid).length) return 'Nothing logged yet. Add what could go wrong, what already has, and what you are waiting on.';
    if (!open.length) return 'Nothing open. Everything logged has been closed.';
    var high = open.filter(function (r) { return raidBand(raidScore(r)) === 'high'; }).length;
    return open.length + ' open. ' + (high ? high + ' ' + plural(high, 'is', 'are') + ' high priority.' : 'None are high priority.');
  }
  var LIKELIHOOD_FROM_SURE = { guess: 'high', hints: 'medium', solid: 'low' };
  var IMPACT_FROM_ASSUMPTION = { sink: 'high', big: 'medium', small: 'low' };
  // An assumption you have not checked is a risk to the project. Turn it into one.
  function raidFromAssumption(a) {
    return {
      kind: 'risk', title: a.name, likelihood: LIKELIHOOD_FROM_SURE[a.sure] || 'medium', impact: IMPACT_FROM_ASSUMPTION[a.impact] || 'medium',
      owner: a.owner, due: a.due, response: a.test ? 'Check: ' + a.test : '', status: 'open', fromAssumption: a.id
    };
  }
  function untrackedAssumptions(state, pid) {
    var p = findById(state.projects, pid);
    if (!p || !p.itemId) return [];
    var tracked = {};
    raidFor(state, pid).forEach(function (r) { if (r.fromAssumption) tracked[r.fromAssumption] = true; });
    return activeAssumptions(state, p.itemId).filter(function (a) { return !tracked[a.id]; });
  }

  // ---------- health and status updates ----------
  function suggestRag(state, pid) {
    var red = [], amber = [];
    var p = findById(state.projects, pid);
    var open = raidFor(state, pid).filter(isOpenRaid);
    milestonesFor(state, pid).filter(isLateMilestone).forEach(function (m) {
      var days = -daysFromToday(m.due);
      (days > 7 ? red : amber).push('Milestone \u201c' + m.name + '\u201d is ' + days + ' ' + plural(days, 'day', 'days') + ' late');
    });
    if (p && p.end && p.end < today() && p.status !== 'done' && p.status !== 'cancelled') red.push('The target end date has passed');
    var prog = projectProgress(state, pid);
    if (prog.late >= 3) red.push(prog.late + ' tasks are overdue');
    else if (prog.late) amber.push(prog.late + ' ' + plural(prog.late, 'task is', 'tasks are') + ' overdue');
    if (prog.blocked) amber.push(prog.blocked + ' ' + plural(prog.blocked, 'task is', 'tasks are') + ' blocked');
    open.forEach(function (r) {
      if (raidBand(raidScore(r)) !== 'high') return;
      if (r.kind === 'issue' && r.impact === 'high') red.push('High-impact issue: ' + r.title);
      else amber.push('High-priority ' + r.kind + ': ' + r.title);
    });
    var rag = red.length ? 'red' : (amber.length ? 'amber' : 'green');
    return { rag: rag, reasons: red.concat(amber) };
  }

  function bullets(lines, max) {
    if (!lines.length) return '';
    var shown = lines.slice(0, max).map(function (l) { return '- ' + l; });
    if (lines.length > max) shown.push('- and ' + (lines.length - max) + ' more');
    return shown.join('\n');
  }
  function who(t) { return t.owner ? ' (' + t.owner + ')' : ''; }

  // Writes the first draft of a status update from the data. The person edits it before saving.
  function statusDraft(state, pid) {
    var last = latestUpdate(state, pid);
    var since = last ? last.date : addDays(today(), -14);
    var horizon = addDays(today(), 14);
    var sug = suggestRag(state, pid);

    var done = [];
    milestonesFor(state, pid).forEach(function (m) { if (m.doneOn && m.doneOn > since) done.push('Milestone reached: ' + m.name); });
    tasksFor(state, pid).filter(function (t) { return t.status === 'done' && t.doneOn > since; })
      .sort(function (a, b) { return a.doneOn < b.doneOn ? -1 : 1; })
      .forEach(function (t) { done.push(t.title + who(t)); });

    var next = [];
    milestonesFor(state, pid).forEach(function (m) {
      if (!m.doneOn && m.due && m.due >= today() && m.due <= horizon) next.push('Milestone: ' + m.name + ' on ' + fmtDate(m.due));
    });
    tasksFor(state, pid).filter(function (t) { return t.status !== 'done' && t.due && t.due >= today() && t.due <= horizon; })
      .sort(byDue).forEach(function (t) { next.push(t.title + who(t) + ', due ' + fmtDate(t.due)); });

    var attention = [];
    milestonesFor(state, pid).filter(isLateMilestone).forEach(function (m) { attention.push('Milestone late: ' + m.name + ' (was due ' + fmtDate(m.due) + ')'); });
    tasksFor(state, pid).filter(isLateTask).sort(byDue).forEach(function (t) { attention.push('Overdue: ' + t.title + who(t) + ', was due ' + fmtDate(t.due) + (t.status === 'blocked' ? '. Blocked' + (t.notes ? ': ' + t.notes : '') : '')); });
    tasksFor(state, pid).filter(function (t) { return t.status === 'blocked' && !isLateTask(t); })
      .forEach(function (t) { attention.push('Blocked: ' + t.title + who(t) + (t.notes ? '. ' + t.notes : '')); });
    raidSplit(state, pid).open.filter(function (r) { return raidBand(raidScore(r)) === 'high'; })
      .forEach(function (r) { attention.push(labelOf(RAID_KIND, r.kind) + ': ' + r.title + (r.response ? '. Plan: ' + r.response : '')); });

    var nm = nextMilestone(state, pid);
    var summary = progressLine(state, pid);
    if (nm) summary += ' Next milestone: ' + nm.name + (nm.due ? ' on ' + fmtDate(nm.due) : '') + '.';
    return { rag: sug.rag, reasons: sug.reasons, since: since, summary: summary.trim(), done: bullets(done, 8), next: bullets(next, 8), attention: bullets(attention, 8) };
  }

  function updateText(state, u) {
    var p = findById(state.projects, u.projectId);
    var out = ['STATUS UPDATE: ' + (p ? p.name : 'Project') + ' (' + u.date + ')', 'Status: ' + labelOf(RAG, u.rag)];
    if (u.summary) out.push('', u.summary);
    if (u.done) out.push('', 'Done:', u.done);
    if (u.next) out.push('', 'Coming up:', u.next);
    if (u.attention) out.push('', 'Needs attention:', u.attention);
    return out.join('\n');
  }

  function planText(state, pid) {
    var p = findById(state.projects, pid);
    if (!p) return '';
    var out = ['PROJECT: ' + p.name, 'Status: ' + labelOf(P_STATUS, p.status)];
    if (p.goal) out.push('Goal: ' + p.goal);
    if (p.owner) out.push('Owner: ' + p.owner);
    if (p.sponsor) out.push('Sponsor: ' + p.sponsor);
    if (p.start || p.end) out.push('Dates: ' + (p.start ? fmtDate(p.start) : '?') + ' to ' + (p.end ? fmtDate(p.end) : '?'));
    out.push('Progress: ' + progressLine(state, pid));
    var ms = milestonesFor(state, pid);
    out.push('', 'MILESTONES' + (ms.length ? '' : ': none yet'));
    ms.forEach(function (m) {
      var mp = milestoneProgress(state, m);
      out.push('- ' + m.name + ' (' + (m.doneOn ? 'done ' + fmtDate(m.doneOn) : (m.due ? 'due ' + fmtDate(m.due) : 'no date')) + (mp.total ? ', ' + mp.done + '/' + mp.total + ' tasks' : '') + ')');
    });
    var cols = boardColumns(state, pid);
    T_STATUS.forEach(function (s) {
      if (!cols[s[0]].length) return;
      out.push('', s[1].toUpperCase());
      cols[s[0]].forEach(function (t) { out.push('- ' + t.title + who(t) + (t.due && t.status !== 'done' ? ', due ' + fmtDate(t.due) : '')); });
    });
    var rs = raidSplit(state, pid).open;
    if (rs.length) {
      out.push('', 'OPEN RISKS AND ISSUES');
      rs.forEach(function (r) { out.push('- ' + labelOf(RAID_KIND, r.kind) + ' (' + raidBand(raidScore(r)) + '): ' + r.title + (r.response ? '. ' + r.response : '')); });
    }
    return out.join('\n');
  }

  // ---------- example data: one story that runs through all eight stages ----------
  function exampleState() {
    var t = today();
    var dash = blankBrief();
    dash.request = 'Can you add a dashboard to the app?';
    dash.asker = 'Ada';
    dash.who = 'Account managers who prepare for customer calls';
    dash.goal = 'Prepare for a customer call without opening five different tools';
    dash.today = 'They copy numbers from several tools into a spreadsheet by hand';
    dash.success = 'Account managers start calls with the key information already assembled';
    dash.evidence = 'seen';
    dash.reach = 'group';
    dash.pain = 'time';
    dash.timing = 'planning';
    var csv = blankBrief();
    csv.request = 'Can we get a CSV export for finance?';
    csv.asker = 'Sam';
    csv.evidence = 'one';
    function play(id, name, value, days, brief) {
      return { id: id, name: name, brief: brief || blankBrief(), cut: { value: value, days: days }, inPlay: true };
    }
    return cleanState({
      capacity: 20,
      cutMode: 'auto',
      example: true,
      items: [
        play('ex-signup', 'Fix the broken sign-up form', 5, 2),
        play('ex-search', 'Add a search bar', 4, 6),
        play('ex-dash', 'Call-prep view for account managers', 4, 6, dash),
        play('ex-news', 'Send a monthly newsletter', 2, 3),
        play('ex-home', 'Redesign the home page', 3, 10),
        play('ex-dark', 'Add dark mode', 2, 8),
        play('ex-es', 'Translate the app into Spanish', 4, 12),
        { id: 'ex-csv', name: '', brief: csv, cut: { value: 3, days: null }, inPlay: false }
      ],
      assumptions: [
        { itemId: 'ex-dash', name: 'Account managers will actually use a dashboard', impact: 'sink', sure: 'guess', test: 'Show a mock-up to five account managers', owner: 'Priya', due: addDays(t, 7), status: 'testing' },
        { itemId: 'ex-dash', name: 'Nobody needs special approval to show this data', impact: 'sink', sure: 'hints', test: 'Ask the data owner in one email', owner: '', due: addDays(t, 3), status: 'open' },
        { itemId: 'ex-dash', name: 'The numbers we need live in one place', impact: 'big', sure: 'hints', test: 'Ask engineering to pull one week of data', owner: 'Sam', due: '', status: 'open' },
        { itemId: 'ex-dash', name: 'The team can build it in the time we have', impact: 'big', sure: 'solid', test: '', owner: '', due: '', status: 'open' },
        { itemId: 'ex-dash', name: 'Account managers spend time gathering numbers by hand', impact: 'big', sure: 'solid', test: 'Shadowed two customer calls', owner: '', due: '', status: 'right' }
      ],
      decisions: [
        { itemId: 'ex-dash', decision: 'Start with a weekly summary email instead of a full dashboard', why: 'Account managers already live in email, and a summary is cheap to try first.', considered: 'A full dashboard, or a shared spreadsheet', change: 'If fewer than half of them open the email', owner: 'Priya', decidedOn: addDays(t, -30), undo: 'easy', review: addDays(t, -2), status: 'active' },
        { itemId: 'ex-es', decision: 'Wait on the Spanish translation until next quarter', why: 'Few customers asked for it, and it needs about 12 days of work.', considered: 'Doing it now and dropping the search bar', change: 'If a large customer needs it to sign', owner: 'Sam', decidedOn: addDays(t, -10), undo: 'easy', review: addDays(t, 80), status: 'active' },
        { itemId: '', decision: 'Keep the existing login system', why: 'Changing it later would mean moving every account, and it already does what we need.', considered: 'Switching to a single sign-on provider', change: 'If it cannot handle the sign-ups we expect', owner: '', decidedOn: addDays(t, -60), undo: 'hard', review: addDays(t, 120), status: 'active' },
        { itemId: 'ex-dash', decision: 'Build the dashboard in-house', why: 'We assumed it would be cheaper than buying one.', considered: '', change: '', owner: '', decidedOn: addDays(t, -90), undo: 'costly', review: '', status: 'replaced' }
      ],
      projects: [
        { id: 'ex-p1', itemId: 'ex-dash', name: 'Weekly summary email for account managers', goal: 'Account managers start every call with the key numbers already in front of them', owner: 'Priya', sponsor: 'Ada', start: addDays(t, -21), end: addDays(t, 35), status: 'active' }
      ],
      milestones: [
        { id: 'ex-m1', projectId: 'ex-p1', name: 'Design agreed', due: addDays(t, -7), doneOn: addDays(t, -8) },
        { id: 'ex-m2', projectId: 'ex-p1', name: 'Pilot with five account managers', due: addDays(t, 10), doneOn: '' },
        { id: 'ex-m3', projectId: 'ex-p1', name: 'Roll out to everyone', due: addDays(t, 35), doneOn: '' }
      ],
      tasks: [
        { id: 'ex-t1', projectId: 'ex-p1', milestoneId: 'ex-m1', title: 'Draft the email layout', owner: 'Priya', due: addDays(t, -10), status: 'done', doneOn: addDays(t, -9) },
        { id: 'ex-t2', projectId: 'ex-p1', milestoneId: 'ex-m1', title: 'Agree which numbers go in it', owner: 'Sam', due: addDays(t, -9), status: 'done', doneOn: addDays(t, -8) },
        { id: 'ex-t3', projectId: 'ex-p1', milestoneId: 'ex-m2', title: 'Pull a week of data from the warehouse', owner: 'Sam', due: addDays(t, 2), status: 'doing' },
        { id: 'ex-t4', projectId: 'ex-p1', milestoneId: 'ex-m2', title: 'Build the email template', owner: 'Priya', due: addDays(t, 4), status: 'doing' },
        { id: 'ex-t5', projectId: 'ex-p1', milestoneId: 'ex-m2', title: 'Get sign-off on sharing the data', owner: 'Priya', due: addDays(t, -3), status: 'blocked', notes: 'Waiting on the data owner to reply.' },
        { id: 'ex-t6', projectId: 'ex-p1', milestoneId: 'ex-m2', title: 'Pick the five pilot account managers', owner: 'Ada', due: addDays(t, 5), status: 'todo' },
        { id: 'ex-t7', projectId: 'ex-p1', milestoneId: 'ex-m3', title: 'Set up the weekly send', owner: 'Sam', due: addDays(t, 12), status: 'todo' },
        { id: 'ex-t8', projectId: 'ex-p1', milestoneId: 'ex-m3', title: 'Write a short how-to for account managers', owner: '', due: addDays(t, 20), status: 'todo' },
        { id: 'ex-t9', projectId: 'ex-p1', milestoneId: 'ex-m3', title: 'Ask for feedback after two weeks', owner: 'Priya', due: addDays(t, 28), status: 'todo' },
        { id: 'ex-t11', projectId: 'ex-p1', milestoneId: 'ex-m2', title: 'Book time with the platform team', owner: 'Sam', due: addDays(t, 0), status: 'done', doneOn: addDays(t, -1) },
        { id: 'ex-t10', projectId: 'ex-p1', milestoneId: 'ex-m3', title: 'Measure how many people open it', owner: 'Priya', due: addDays(t, 32), status: 'todo' }
      ],
      raid: [
        { id: 'ex-r1', projectId: 'ex-p1', kind: 'risk', title: 'The data owner may not approve sharing the numbers', likelihood: 'medium', impact: 'high', owner: 'Priya', due: addDays(t, 3), response: 'Ask in one email. If there is no answer by Friday, ask Ada to escalate.', status: 'mitigating' },
        { id: 'ex-r2', projectId: 'ex-p1', kind: 'dependency', title: 'Engineering has to expose the data feed', likelihood: 'high', impact: 'high', owner: 'Sam', due: addDays(t, 5), response: 'Booked half a day with the platform team.', status: 'open' },
        { id: 'ex-r3', projectId: 'ex-p1', kind: 'issue', title: 'Warehouse data arrives a day late on Mondays', likelihood: 'high', impact: 'medium', owner: 'Sam', due: '', response: 'Send the email on Tuesdays instead.', status: 'open' },
        { id: 'ex-r4', projectId: 'ex-p1', kind: 'risk', title: 'Account managers ignore the email after the first week', likelihood: 'medium', impact: 'medium', owner: 'Ada', due: addDays(t, 30), response: 'Track opens and ask for feedback at two weeks.', status: 'open' },
        { id: 'ex-r5', projectId: 'ex-p1', kind: 'risk', title: 'The template tool licence runs out mid-project', likelihood: 'low', impact: 'low', owner: 'Sam', due: '', response: 'Renewed for a year.', status: 'closed', closedOn: addDays(t, -12) }
      ],
      updates: [
        { id: 'ex-u1', projectId: 'ex-p1', date: addDays(t, -8), rag: 'green', summary: 'Design agreed a day ahead of plan.', done: '- Email layout drafted\n- Numbers agreed with the account managers', next: '- Pull a week of data\n- Build the template', attention: '' },
        { id: 'ex-u2', projectId: 'ex-p1', date: addDays(t, -2), rag: 'amber', summary: 'Building has started, but sign-off on sharing the data is taking longer than planned.', done: '', next: '- Pull a week of data\n- Build the template', attention: '- Sign-off on sharing the data is overdue. Priya is chasing the data owner.' }
      ]
    });
  }

  return {
    VERSION: VERSION, LIMITS: LIMITS,
    EVIDENCE: EVIDENCE, REACH: REACH, PAIN: PAIN, TIMING: TIMING, VALUES: VALUES, STEP: STEP,
    IMPACT: IMPACT, SURE: SURE, A_STATUS: A_STATUS, BAND_LABEL: BAND_LABEL, MAP_ROWS: MAP_ROWS, MAP_COLS: MAP_COLS, IMPACT_N: IMPACT_N, UNSURE_N: UNSURE_N,
    UNDO: UNDO, D_STATUS: D_STATUS, D_STATUS_SHORT: D_STATUS_SHORT,
    P_STATUS: P_STATUS, T_STATUS: T_STATUS, RAID_KIND: RAID_KIND, LEVEL: LEVEL, R_STATUS: R_STATUS, RAG: RAG,
    plural: plural, labelOf: labelOf, validIn: validIn, fmtNum: fmtNum, findById: findById,
    setToday: setToday, today: today, parseISO: parseISO, addDays: addDays, addMonths: addMonths, fmtDate: fmtDate, daysFromToday: daysFromToday,
    blankBrief: blankBrief, cleanBrief: cleanBrief, cleanState: cleanState, emptyState: emptyState, migrateLegacy: migrateLegacy,
    newItem: newItem, itemName: itemName, assumptionsFor: assumptionsFor, decisionsFor: decisionsFor, removeItem: removeItem,
    analyzeBrief: analyzeBrief, briefRows: briefRows, briefText: briefText, replyText: replyText,
    orderedPlay: orderedPlay, computeCut: computeCut, cutSummary: cutSummary, cutText: cutText, putOnList: putOnList, moveInPlay: moveInPlay,
    risk: risk, band: band, isActiveAssumption: isActiveAssumption, activeAssumptions: activeAssumptions, checkedAssumptions: checkedAssumptions,
    assumptionSummary: assumptionSummary, assumptionDue: assumptionDue, assumptionsText: assumptionsText, whyFromAssumptions: whyFromAssumptions, inFilter: inFilter,
    isDue: isDue, decisionGroups: decisionGroups, reviewInfo: reviewInfo, decisionSummary: decisionSummary, decisionText: decisionText, allDecisionsText: allDecisionsText,
    journeyText: journeyText, exampleState: exampleState,
    makeRecord: makeRecord, updateRecord: updateRecord, removeProject: removeProject, removeMilestone: removeMilestone, projectsFor: projectsFor, newProjectFields: newProjectFields, madeTheCut: madeTheCut, readyToStart: readyToStart,
    dueInfo: dueInfo, isLateTask: isLateTask, isLateMilestone: isLateMilestone,
    milestonesFor: milestonesFor, tasksFor: tasksFor, raidFor: raidFor, updatesFor: updatesFor, latestUpdate: latestUpdate,
    setTaskStatus: setTaskStatus, setMilestoneDone: setMilestoneDone, projectProgress: projectProgress, milestoneProgress: milestoneProgress,
    nextMilestone: nextMilestone, progressLine: progressLine, boardColumns: boardColumns, taskOwners: taskOwners,
    raidScore: raidScore, raidBand: raidBand, isOpenRaid: isOpenRaid, raidSplit: raidSplit, raidSummary: raidSummary,
    raidFromAssumption: raidFromAssumption, untrackedAssumptions: untrackedAssumptions,
    suggestRag: suggestRag, statusDraft: statusDraft, updateText: updateText, planText: planText
  };
}));
