/*
 * Decision Flow: pure logic. No DOM, no storage.
 * Loads in the browser as window.FlowLogic and in Node via require().
 *
 * One state object holds everything the four stages share:
 *   { v, capacity, cutMode, example,
 *     items:       [{ id, name, createdAt, brief{...}, cut{value,days}, inPlay }],
 *     assumptions: [{ id, itemId, name, impact, sure, test, owner, due, status }],
 *     decisions:   [{ id, itemId, decision, why, considered, change, owner, decidedOn, undo, review, status }] }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlowLogic = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 1;
  var LIMITS = { items: 100, assumptions: 200, decisions: 200 };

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
    return { v: VERSION, capacity: 20, cutMode: 'auto', example: false, items: [], assumptions: [], decisions: [] };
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
    [].concat(Array.isArray(raw.assumptions) ? raw.assumptions : [], Array.isArray(raw.decisions) ? raw.decisions : []).forEach(function (r) {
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
    return out.join('\n');
  }

  // ---------- example data: one story that runs through all four stages ----------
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
      ]
    });
  }

  return {
    VERSION: VERSION, LIMITS: LIMITS,
    EVIDENCE: EVIDENCE, REACH: REACH, PAIN: PAIN, TIMING: TIMING, VALUES: VALUES, STEP: STEP,
    IMPACT: IMPACT, SURE: SURE, A_STATUS: A_STATUS, BAND_LABEL: BAND_LABEL, MAP_ROWS: MAP_ROWS, MAP_COLS: MAP_COLS, IMPACT_N: IMPACT_N, UNSURE_N: UNSURE_N,
    UNDO: UNDO, D_STATUS: D_STATUS, D_STATUS_SHORT: D_STATUS_SHORT,
    plural: plural, labelOf: labelOf, validIn: validIn, fmtNum: fmtNum, findById: findById,
    setToday: setToday, today: today, parseISO: parseISO, addDays: addDays, addMonths: addMonths, fmtDate: fmtDate, daysFromToday: daysFromToday,
    blankBrief: blankBrief, cleanBrief: cleanBrief, cleanState: cleanState, emptyState: emptyState, migrateLegacy: migrateLegacy,
    newItem: newItem, itemName: itemName, assumptionsFor: assumptionsFor, decisionsFor: decisionsFor, removeItem: removeItem,
    analyzeBrief: analyzeBrief, briefRows: briefRows, briefText: briefText, replyText: replyText,
    orderedPlay: orderedPlay, computeCut: computeCut, cutSummary: cutSummary, cutText: cutText, putOnList: putOnList, moveInPlay: moveInPlay,
    risk: risk, band: band, isActiveAssumption: isActiveAssumption, activeAssumptions: activeAssumptions, checkedAssumptions: checkedAssumptions,
    assumptionSummary: assumptionSummary, assumptionDue: assumptionDue, assumptionsText: assumptionsText, whyFromAssumptions: whyFromAssumptions, inFilter: inFilter,
    isDue: isDue, decisionGroups: decisionGroups, reviewInfo: reviewInfo, decisionSummary: decisionSummary, decisionText: decisionText, allDecisionsText: allDecisionsText,
    journeyText: journeyText, exampleState: exampleState
  };
}));
