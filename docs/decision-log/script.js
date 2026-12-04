(function () {
  'use strict';

  var KEY = 'decision-log';
  var MAX_ITEMS = 100;

  var UNDO = [['easy', 'Easy to undo'], ['costly', 'Possible, but it would cost us'], ['hard', 'Hard to undo']];
  var STATUS = [['active', 'In effect'], ['replaced', 'Replaced by a newer decision'], ['dropped', 'Dropped']];
  var STATUS_SHORT = { active: 'In effect', replaced: 'Replaced', dropped: 'Dropped' };

  var $ = function (id) { return document.getElementById(id); };
  var state = { items: [] };
  var editingId = null;
  var counter = 0;

  function uid() { counter += 1; return 'd' + counter; }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function labelOf(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === v) return list[i][1];
    return '';
  }
  function valid(list, v) { return list.some(function (p) { return p[0] === v; }); }
  function plural(n, one, many) { return n === 1 ? one : many; }

  // ---------- dates ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return (typeof window.__TODAY === 'string' && window.__TODAY) || localISO(new Date()); }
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
  function daysFromToday(iso) {
    return Math.round((parseISO(iso) - parseISO(today())) / 86400000);
  }
  function fmtDate(iso) {
    var d = parseISO(iso);
    var o = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    if (d.getUTCFullYear() !== parseISO(today()).getUTCFullYear()) o.year = 'numeric';
    return d.toLocaleDateString('en-US', o);
  }

  // ---------- storage ----------
  function exampleState() {
    var t = today();
    return { items: [
      { decision: 'Start with a weekly summary email instead of a full dashboard',
        why: 'Account managers already live in email, and a summary is cheap to try first.',
        considered: 'A full dashboard, or a shared spreadsheet',
        change: 'If fewer than half of them open the email',
        owner: 'Priya', decidedOn: addDays(t, -30), undo: 'easy', review: addDays(t, -2), status: 'active' },
      { decision: 'Wait on the Spanish translation until next quarter',
        why: 'Few customers asked for it, and it needs about 12 days of work.',
        considered: 'Doing it now and dropping the search bar',
        change: 'If a large customer needs it to sign',
        owner: 'Sam', decidedOn: addDays(t, -10), undo: 'easy', review: addDays(t, 80), status: 'active' },
      { decision: 'Keep the existing login system',
        why: 'Changing it later would mean moving every account, and it already does what we need.',
        considered: 'Switching to a single sign-on provider',
        change: 'If it cannot handle the sign-ups we expect',
        owner: '', decidedOn: addDays(t, -60), undo: 'hard', review: addDays(t, 120), status: 'active' },
      { decision: 'Build the dashboard in-house',
        why: 'We assumed it would be cheaper than buying one.',
        considered: '', change: '', owner: '',
        decidedOn: addDays(t, -90), undo: 'costly', review: '', status: 'replaced' }
    ] };
  }

  function clean(raw) {
    var out = { items: [] };
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return out;
    function str(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
    raw.items.slice(0, MAX_ITEMS).forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var decision = str(it.decision, 160);
      if (!decision) return;
      out.items.push({
        id: uid(),
        decision: decision,
        why: str(it.why, 400),
        considered: str(it.considered, 300),
        change: str(it.change, 200),
        owner: str(it.owner, 60),
        decidedOn: parseISO(it.decidedOn) ? it.decidedOn : today(),
        undo: valid(UNDO, it.undo) ? it.undo : 'costly',
        review: parseISO(it.review) ? it.review : '',
        status: valid(STATUS, it.status) ? it.status : 'active'
      });
    });
    return out;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ items: state.items })); } catch (e) {}
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw === null) { state = clean(exampleState()); return; }
    try { state = clean(JSON.parse(raw)); } catch (e) { state = clean(exampleState()); }
  }

  // ---------- logic ----------
  function find(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }
  function isDue(it) { return it.status === 'active' && !!it.review && it.review <= today(); }

  function cmpDue(a, b) {
    if (a.review !== b.review) return a.review < b.review ? -1 : 1;
    return a.decision.localeCompare(b.decision);
  }
  function cmpRest(a, b) {
    var ra = a.status === 'active' ? 0 : 1;
    var rb = b.status === 'active' ? 0 : 1;
    if (ra !== rb) return ra - rb;
    if (a.decidedOn !== b.decidedOn) return a.decidedOn < b.decidedOn ? 1 : -1;
    return a.decision.localeCompare(b.decision);
  }
  function matches(it, q) {
    if (!q) return true;
    return [it.decision, it.why, it.considered, it.change, it.owner].join(' ').toLowerCase().indexOf(q) > -1;
  }
  function groups(query) {
    var q = (query || '').trim().toLowerCase();
    var items = state.items.filter(function (it) { return matches(it, q); });
    return {
      due: items.filter(isDue).sort(cmpDue),
      rest: items.filter(function (it) { return !isDue(it); }).sort(cmpRest)
    };
  }

  function reviewInfo(it) {
    if (it.status !== 'active') return null;
    if (!it.review) return { text: 'No date set to look at it again', due: false, none: true };
    var n = daysFromToday(it.review);
    if (n > 0) return { text: 'Second look on ' + fmtDate(it.review) + ' (in ' + n + ' ' + plural(n, 'day', 'days') + ')', due: false };
    if (n === 0) return { text: 'Second look is due today', due: true };
    var k = -n;
    return { text: 'Second look was due ' + fmtDate(it.review) + ' (' + k + ' ' + plural(k, 'day', 'days') + ' ago)', due: true };
  }

  function summaryText() {
    var total = state.items.length;
    if (!total) return 'No decisions yet. Record the first one above.';
    var due = state.items.filter(isDue).length;
    return total + ' ' + plural(total, 'decision', 'decisions') + ' recorded. ' +
      (due ? due + ' ' + plural(due, 'is', 'are') + ' due for a second look.' : 'None are due for a second look.');
  }

  function decisionText(it) {
    var L = ['Decision: ' + it.decision, 'Decided on: ' + it.decidedOn];
    if (it.why) L.push('Why: ' + it.why);
    if (it.considered) L.push('Also considered: ' + it.considered);
    if (it.change) L.push('Would change my mind if: ' + it.change);
    if (it.owner) L.push('Owner: ' + it.owner);
    L.push('How hard to undo: ' + labelOf(UNDO, it.undo));
    if (it.review) L.push('Second look: ' + it.review);
    L.push('Status: ' + labelOf(STATUS, it.status));
    return L.join('\n');
  }
  function allText() {
    var g = groups('');
    var all = g.due.concat(g.rest);
    if (!all.length) return 'Decision Log\n\nNo decisions yet.';
    return 'Decision Log\n\n' + all.map(decisionText).join('\n\n');
  }

  // ---------- rendering ----------
  function row(k, v, none) {
    var d = el('div');
    d.appendChild(el('span', 'k', k + ': '));
    d.appendChild(el('span', none ? 'v none' : 'v', v));
    return d;
  }
  function button(text, kind, it, cls) {
    var b = el('button', cls || null, text);
    b.type = 'button';
    b.setAttribute('data-id', it.id);
    b.setAttribute('data-kind', kind);
    b.setAttribute('aria-label', text + ': ' + it.decision);
    return b;
  }

  function buildCard(it) {
    var due = isDue(it);
    var li = el('li', 'item' + (due ? ' due' : '') + (it.status !== 'active' ? ' past' : ''));

    var top = el('div', 'top');
    top.appendChild(el('span', null, 'Decided ' + fmtDate(it.decidedOn)));
    if (due) top.appendChild(el('span', 'badge due', 'Due for a second look'));
    if (it.status !== 'active') top.appendChild(el('span', 'badge plain', STATUS_SHORT[it.status]));
    top.appendChild(el('span', 'badge plain', labelOf(UNDO, it.undo)));
    li.appendChild(top);

    li.appendChild(el('div', 'name', it.decision));

    var rows = el('div', 'rows');
    if (it.why) rows.appendChild(row('Why', it.why));
    else rows.appendChild(row('Why', 'No reason written down yet', true));
    if (it.considered) rows.appendChild(row('Also considered', it.considered));
    if (it.change) rows.appendChild(row('Would change my mind if', it.change));
    if (it.owner) rows.appendChild(row('Owner', it.owner));
    var info = reviewInfo(it);
    if (info) {
      var rv = el('div');
      rv.appendChild(el('span', info.due ? 'review due' : (info.none ? 'v none' : 'review'), info.text));
      rows.appendChild(rv);
    }
    li.appendChild(rows);

    var controls = el('div', 'controls');
    var l = el('label', null, 'Status');
    var s = el('select');
    s.id = 'status-' + it.id;
    l.htmlFor = s.id;
    s.setAttribute('data-id', it.id);
    s.setAttribute('data-kind', 'status');
    s.setAttribute('aria-label', 'Status: ' + it.decision);
    STATUS.forEach(function (p) {
      var o = el('option', null, p[1]);
      o.value = p[0];
      if (p[0] === it.status) o.selected = true;
      s.appendChild(o);
    });
    controls.appendChild(l);
    controls.appendChild(s);
    li.appendChild(controls);

    var moves = el('div', 'moves');
    if (due) moves.appendChild(button('Still holds: look again in 3 months', 'holds', it));
    moves.appendChild(button('Edit', 'edit', it));
    moves.appendChild(button('Copy', 'copy', it));
    moves.appendChild(button('Remove', 'remove', it, 'remove'));
    li.appendChild(moves);
    return li;
  }

  function render(focus) {
    var q = $('search').value;
    var g = groups(q);
    var total = state.items.length;

    $('summary').textContent = summaryText();
    $('searchWrap').hidden = total === 0;

    var dl = $('dueList');
    dl.textContent = '';
    g.due.forEach(function (it) { dl.appendChild(buildCard(it)); });
    $('dueWrap').hidden = g.due.length === 0;

    var ol = $('list');
    ol.textContent = '';
    g.rest.forEach(function (it) { ol.appendChild(buildCard(it)); });
    if (!total) {
      ol.appendChild(el('li', 'empty', 'Your log is empty. Record a decision above, or load an example.'));
    } else if (!g.due.length && !g.rest.length) {
      ol.appendChild(el('li', 'empty', 'No decisions match “' + q.trim() + '”.'));
    }
    var rt = $('restTitle');
    rt.hidden = !g.rest.length;
    rt.textContent = g.due.length ? 'Everything else' : 'All decisions';

    if (focus) {
      var t = document.querySelector('[data-id="' + focus.id + '"][data-kind="' + focus.kind + '"]');
      if (t) t.focus();
    }
  }

  // ---------- form ----------
  function fillUndo() {
    var s = $('undo');
    UNDO.forEach(function (p) {
      var o = el('option', null, p[1]);
      o.value = p[0];
      s.appendChild(o);
    });
  }

  function resetForm() {
    editingId = null;
    $('decision').value = '';
    $('why').value = '';
    $('considered').value = '';
    $('change').value = '';
    $('owner').value = '';
    $('decidedOn').value = today();
    $('undo').value = 'easy';
    $('review').value = '';
    $('formMsg').textContent = '';
    $('formHeading').textContent = '1. What did you decide?';
    $('submitBtn').textContent = 'Save decision';
    $('cancelEdit').hidden = true;
  }

  function startEdit(id) {
    var it = find(id);
    if (!it) return;
    editingId = id;
    $('decision').value = it.decision;
    $('why').value = it.why;
    $('considered').value = it.considered;
    $('change').value = it.change;
    $('owner').value = it.owner;
    $('decidedOn').value = it.decidedOn;
    $('undo').value = it.undo;
    $('review').value = it.review;
    $('formMsg').textContent = '';
    $('formHeading').textContent = 'Edit this decision';
    $('submitBtn').textContent = 'Save changes';
    $('cancelEdit').hidden = false;
    var f = $('addForm');
    if (f.scrollIntoView) f.scrollIntoView({ block: 'center' });
    $('decision').focus();
  }

  document.querySelectorAll('.chip[data-months]').forEach(function (b) {
    b.addEventListener('click', function () {
      var base = parseISO($('decidedOn').value) ? $('decidedOn').value : today();
      $('review').value = addMonths(base, parseInt(b.getAttribute('data-months'), 10));
    });
  });

  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('formMsg');
    msg.textContent = '';
    var decision = $('decision').value.trim();
    if (!decision) { msg.textContent = 'Write the decision first.'; $('decision').focus(); return; }
    var decidedOn = parseISO($('decidedOn').value) ? $('decidedOn').value : today();
    var review = parseISO($('review').value) ? $('review').value : '';
    if (review && review < decidedOn) {
      msg.textContent = 'The second look should be on or after the date you decided.';
      $('review').focus();
      return;
    }
    var rec = {
      decision: decision.slice(0, 160),
      why: $('why').value.trim().slice(0, 400),
      considered: $('considered').value.trim().slice(0, 300),
      change: $('change').value.trim().slice(0, 200),
      owner: $('owner').value.trim().slice(0, 60),
      decidedOn: decidedOn,
      undo: valid(UNDO, $('undo').value) ? $('undo').value : 'costly',
      review: review
    };
    if (editingId) {
      var it = find(editingId);
      var id = editingId;
      if (it) { for (var k in rec) it[k] = rec[k]; }
      resetForm();
      save();
      render({ id: id, kind: 'edit' });
      return;
    }
    if (state.items.length >= MAX_ITEMS) {
      msg.textContent = 'That is a lot of decisions. Keep the log to ' + MAX_ITEMS + ' or fewer.';
      return;
    }
    rec.id = uid();
    rec.status = 'active';
    state.items.push(rec);
    resetForm();
    save();
    render();
    $('decision').focus();
  });

  $('cancelEdit').addEventListener('click', function () {
    var id = editingId;
    resetForm();
    if (id) render({ id: id, kind: 'edit' });
  });

  $('search').addEventListener('input', function () { render(); });

  // ---------- copy ----------
  function copy(text) {
    var status = $('copyStatus');
    function ok() { status.style.color = 'var(--muted)'; status.textContent = 'Copied.'; }
    function fallback() {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(t);
      if (done) ok();
      else { status.style.color = ''; status.textContent = 'Could not copy. Select the text and copy it by hand.'; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }
  $('copyAll').addEventListener('click', function () { copy(allText()); });

  // ---------- card actions ----------
  function onAction(e) {
    var t = e.target;
    var id = t.getAttribute && t.getAttribute('data-id');
    var kind = t.getAttribute && t.getAttribute('data-kind');
    var it = id && find(id);
    if (!it) return;

    if (e.type === 'change' && t.tagName === 'SELECT' && kind === 'status') {
      if (!valid(STATUS, t.value)) return;
      it.status = t.value;
      save();
      render({ id: id, kind: 'status' });
    } else if (e.type === 'click' && t.tagName === 'BUTTON') {
      if (kind === 'edit') startEdit(id);
      else if (kind === 'copy') copy(decisionText(it));
      else if (kind === 'holds') {
        it.review = addMonths(today(), 3);
        save();
        render({ id: id, kind: 'edit' });
      } else if (kind === 'remove') {
        if (!window.confirm('Remove this decision from the log?')) return;
        state.items = state.items.filter(function (x) { return x.id !== id; });
        if (editingId === id) resetForm();
        save();
        render();
        $('decision').focus();
      }
    }
  }
  ['dueList', 'list'].forEach(function (id) {
    $(id).addEventListener('change', onAction);
    $(id).addEventListener('click', onAction);
  });

  $('loadExample').addEventListener('click', function () {
    if (state.items.length && !window.confirm('Replace your log with the example?')) return;
    state = clean(exampleState());
    resetForm();
    save();
    render();
  });

  $('clearAll').addEventListener('click', function () {
    if (state.items.length && !window.confirm('Remove everything from your log?')) return;
    state.items = [];
    $('search').value = '';
    resetForm();
    save();
    render();
  });

  // ---------- start ----------
  fillUndo();
  load();
  resetForm();
  render();
  readIncoming();

  // In: the Assumption Board sends ?why= with what was checked. It pre-fills the reason only.
  function readIncoming() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    var why = (params.get('why') || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!why) return;
    $('why').value = why;
    $('carryText').textContent = 'Carried over from your Assumption Board: what you checked is filled in as the reason. Now write what you decided.';
    $('carry').hidden = false;
    $('decision').focus();
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
  }
  $('carryDismiss').addEventListener('click', function () { $('carry').hidden = true; });

  // Exposed only so the logic can be tested from a script.
  window.__dl = {
    getState: function () { return state; }, groups: groups, isDue: isDue, summaryText: summaryText,
    decisionText: decisionText, allText: allText, reviewInfo: reviewInfo, addMonths: addMonths
  };
})();
