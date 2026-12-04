(function () {
  'use strict';

  var KEY = 'assumption-board';
  var MAX_ITEMS = 60;

  var IMPACT = [['small', 'A small problem'], ['big', 'A big problem'], ['sink', 'It would sink the idea']];
  var SURE = [['guess', 'Just a guess'], ['hints', 'I have some hints'], ['solid', 'I have solid evidence']];
  var STATUS = [['open', 'Not checked yet'], ['testing', 'Being checked'], ['right', "Checked: it's true"], ['wrong', 'Checked: it was wrong']];
  var IMPACT_N = { small: 1, big: 2, sink: 3 };
  var UNSURE_N = { solid: 1, hints: 2, guess: 3 };
  var BAND_LABEL = { first: 'Test first', soon: 'Test soon', low: 'Low worry' };
  var MAP_ROWS = [['sink', 'Would sink it'], ['big', 'A big problem'], ['small', 'A small problem']];
  var MAP_COLS = [['guess', 'Just a guess'], ['hints', 'Some hints'], ['solid', 'Solid evidence']];

  var $ = function (id) { return document.getElementById(id); };
  var state = { items: [] };
  var editingId = null;
  var counter = 0;

  function uid() { counter += 1; return 'a' + counter; }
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
  function daysFromToday(iso) {
    return Math.round((parseISO(iso) - parseISO(today())) / 86400000);
  }
  function fmtDate(iso) {
    var d = parseISO(iso);
    var o = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    if (d.getUTCFullYear() !== parseISO(today()).getUTCFullYear()) o.year = 'numeric';
    return d.toLocaleDateString('en-US', o);
  }
  function dueText(it) {
    if (!it.due) return null;
    var n = daysFromToday(it.due);
    if (n === 0) return { text: 'Check by today', overdue: false };
    if (n > 0) return { text: 'Check by ' + fmtDate(it.due) + ' (in ' + n + ' ' + plural(n, 'day', 'days') + ')', overdue: false };
    var k = -n;
    return { text: 'Overdue: was due ' + fmtDate(it.due) + ' (' + k + ' ' + plural(k, 'day', 'days') + ' ago)', overdue: true };
  }

  // ---------- storage ----------
  function exampleState() {
    var t = today();
    return { items: [
      { name: 'Account managers will actually use a dashboard', impact: 'sink', sure: 'guess',
        test: 'Show a mock-up to five account managers', owner: 'Priya', due: addDays(t, 7), status: 'testing' },
      { name: 'Nobody needs special approval to show this data', impact: 'sink', sure: 'hints',
        test: 'Ask the data owner in one email', owner: '', due: addDays(t, 3), status: 'open' },
      { name: 'The numbers we need live in one place', impact: 'big', sure: 'hints',
        test: 'Ask engineering to pull one week of data', owner: 'Sam', due: '', status: 'open' },
      { name: 'The team can build it in the time we have', impact: 'big', sure: 'solid',
        test: '', owner: '', due: '', status: 'open' },
      { name: 'Account managers spend time gathering numbers by hand', impact: 'big', sure: 'solid',
        test: 'Shadowed two customer calls', owner: '', due: '', status: 'right' }
    ] };
  }

  function clean(raw) {
    var out = { items: [] };
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return out;
    raw.items.slice(0, MAX_ITEMS).forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var name = typeof it.name === 'string' ? it.name.trim().slice(0, 140) : '';
      if (!name || !valid(IMPACT, it.impact) || !valid(SURE, it.sure)) return;
      out.items.push({
        id: uid(),
        name: name,
        impact: it.impact,
        sure: it.sure,
        test: typeof it.test === 'string' ? it.test.trim().slice(0, 160) : '',
        owner: typeof it.owner === 'string' ? it.owner.trim().slice(0, 60) : '',
        due: parseISO(it.due) ? it.due : '',
        status: valid(STATUS, it.status) ? it.status : 'open'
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
  function risk(it) { return IMPACT_N[it.impact] * UNSURE_N[it.sure]; }
  function band(r) { return r >= 6 ? 'first' : (r >= 3 ? 'soon' : 'low'); }
  function isActive(it) { return it.status === 'open' || it.status === 'testing'; }

  function active() {
    return state.items.filter(isActive).sort(function (a, b) {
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
  function checked() { return state.items.filter(function (it) { return !isActive(it); }); }
  function find(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }

  function summaryText(list) {
    if (!state.items.length) return 'Add your first assumption to see where to look first.';
    if (!list.length) return 'Everything on the board has been checked.';
    var first = list.filter(function (it) { return band(risk(it)) === 'first'; }).length;
    var s = list.length + ' ' + plural(list.length, 'assumption', 'assumptions') + ' left to check. ';
    if (first) s += first + ' ' + plural(first, 'needs', 'need') + ' checking first. Start with “' + list[0].name + '”.';
    else s += 'None look urgent. Start with “' + list[0].name + '”.';
    return s;
  }

  function exportText() {
    var list = active();
    var L = ['Assumption Board', ''];
    if (list.length) {
      L.push('Check these:');
      list.forEach(function (it, i) {
        L.push((i + 1) + '. [' + BAND_LABEL[band(risk(it))] + '] ' + it.name);
        L.push('   If wrong: ' + labelOf(IMPACT, it.impact) + '. How sure: ' + labelOf(SURE, it.sure) + '.');
        var bits = [];
        if (it.test) bits.push('Cheapest test: ' + it.test);
        if (it.owner) bits.push('Who: ' + it.owner);
        if (it.due) bits.push('Check by: ' + it.due);
        if (it.status === 'testing') bits.push('Status: Being checked');
        if (bits.length) L.push('   ' + bits.join('; '));
      });
    } else {
      L.push('Nothing left to check.');
    }
    var done = checked();
    if (done.length) {
      L.push('', 'Already checked:');
      done.forEach(function (it) { L.push('- ' + it.name + ' (' + labelOf(STATUS, it.status) + ')'); });
    }
    return L.join('\n');
  }

  // ---------- rendering ----------
  function renderMap(list) {
    var t = $('map');
    t.textContent = '';
    t.appendChild(el('caption', 'sr', 'Risk map of the assumptions left to check. Rows are how bad it is if you are wrong. Columns are how sure you are.'));
    var thead = el('thead');
    var hr = el('tr');
    var corner = el('th');
    corner.appendChild(el('span', 'sr', 'How bad if wrong, and how sure'));
    hr.appendChild(corner);
    MAP_COLS.forEach(function (c) {
      var th = el('th', null, c[1]);
      th.scope = 'col';
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    t.appendChild(thead);
    var tb = el('tbody');
    MAP_ROWS.forEach(function (r) {
      var tr = el('tr');
      var th = el('th', null, r[1]);
      th.scope = 'row';
      tr.appendChild(th);
      MAP_COLS.forEach(function (c) {
        var nums = [];
        list.forEach(function (it, i) { if (it.impact === r[0] && it.sure === c[0]) nums.push(i + 1); });
        var td = el('td', band(IMPACT_N[r[0]] * UNSURE_N[c[0]]));
        if (nums.length) td.textContent = nums.join(', ');
        else td.appendChild(el('span', 'sr', 'none'));
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
  }

  function field(labelText, kind, it, options) {
    var f = el('div', 'field');
    var l = el('label', null, labelText);
    var s = el('select');
    s.id = kind + '-' + it.id;
    l.htmlFor = s.id;
    s.setAttribute('data-id', it.id);
    s.setAttribute('data-kind', kind);
    s.setAttribute('aria-label', labelText + ': ' + it.name);
    options.forEach(function (p) {
      var o = el('option', null, p[1]);
      o.value = p[0];
      if (p[0] === it[kind]) o.selected = true;
      s.appendChild(o);
    });
    f.appendChild(l);
    f.appendChild(s);
    return f;
  }

  function button(text, kind, it, cls) {
    var b = el('button', cls || null, text);
    b.type = 'button';
    b.setAttribute('data-id', it.id);
    b.setAttribute('data-kind', kind);
    b.setAttribute('aria-label', text + ': ' + it.name);
    return b;
  }

  function buildCard(it, index, isChecked) {
    var li = el('li', 'item ' + (isChecked ? 'checked' : 'band-' + band(risk(it))));

    var mark = isChecked ? (it.status === 'right' ? '✓' : '✗') : String(index + 1);
    var rank = el('div', 'rank', mark);
    if (isChecked) rank.setAttribute('aria-hidden', 'true');
    li.appendChild(rank);

    var main = el('div');
    main.appendChild(el('div', 'name', it.name));
    main.appendChild(el('span', 'badge', isChecked ? labelOf(STATUS, it.status) : BAND_LABEL[band(risk(it))]));
    li.appendChild(main);

    var controls = el('div', 'controls');
    controls.appendChild(field('If you are wrong', 'impact', it, IMPACT));
    controls.appendChild(field('How sure are you', 'sure', it, SURE));
    controls.appendChild(field('Status', 'status', it, STATUS));
    li.appendChild(controls);

    var details = el('div', 'details');
    if (it.test) {
      var t = el('div');
      t.appendChild(el('span', 'k', 'Cheapest test: '));
      t.appendChild(document.createTextNode(it.test));
      details.appendChild(t);
    }
    if (it.owner) {
      var o = el('div');
      o.appendChild(el('span', 'k', 'Who: '));
      o.appendChild(document.createTextNode(it.owner));
      details.appendChild(o);
    }
    var due = !isChecked && dueText(it);
    if (due) {
      var d = el('div');
      d.appendChild(el('span', due.overdue ? 'overdue' : null, due.text));
      details.appendChild(d);
    }
    if (details.childNodes.length) li.appendChild(details);

    var moves = el('div', 'moves');
    moves.appendChild(button('Edit details', 'edit', it));
    moves.appendChild(button('Remove', 'remove', it, 'remove'));
    li.appendChild(moves);
    return li;
  }

  // Out: checked assumptions travel to the Decision Log as a ?why= note.
  function updateHandoff(done) {
    var url = new URL('../decision-log/', window.location.href);
    if (done.length) {
      var why = done.slice(0, 3).map(function (it) {
        return (it.status === 'wrong' ? 'Turned out wrong: ' : 'Checked and true: ') + it.name;
      }).join('. ');
      url.searchParams.set('why', why.slice(0, 300));
    }
    $('toDecision').href = url.toString();
    $('nextCarry').textContent = done.length
      ? 'We will carry over what you checked (' + done.length + ') as the reason for your decision.'
      : 'Nothing is checked yet. You can still go on and write the decision yourself.';
  }

  // In: ideas from The Cut Line arrive as ?idea= params and become one-click starters.
  function readIncoming() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    var ideas = params.getAll('idea').map(function (v) { return v.replace(/\s+/g, ' ').trim().slice(0, 80); })
      .filter(Boolean).slice(0, 5);
    if (!ideas.length) return;
    $('carryText').textContent = 'From The Cut Line: ' + ideas.length + ' ' + (ideas.length === 1 ? 'idea' : 'ideas') +
      ' made the cut. Pick one, then finish the sentence: what are you taking for granted about it?';
    var chips = $('carryChips');
    chips.textContent = '';
    ideas.forEach(function (idea) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn-quiet';
      b.textContent = idea;
      b.addEventListener('click', function () {
        $('name').value = ('For \u201c' + idea + '\u201d, we assume ').slice(0, 140);
        $('name').focus();
      });
      li.appendChild(b);
      chips.appendChild(li);
    });
    $('carry').hidden = false;
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
  }
  $('carryDismiss').addEventListener('click', function () { $('carry').hidden = true; });

  function render(focus) {
    var list = active();
    var done = checked();

    $('summary').textContent = summaryText(list);
    $('mapWrap').hidden = list.length === 0;
    renderMap(list);

    var ol = $('list');
    ol.textContent = '';
    if (!state.items.length) {
      ol.appendChild(el('li', 'empty', 'Your board is empty. Add an assumption above, or load an example.'));
    }
    list.forEach(function (it, i) { ol.appendChild(buildCard(it, i, false)); });

    $('checkedWrap').hidden = done.length === 0;
    var cl = $('checkedList');
    cl.textContent = '';
    done.forEach(function (it, i) { cl.appendChild(buildCard(it, i, true)); });
    $('wrongNote').hidden = !done.some(function (it) { return it.status === 'wrong'; });
    updateHandoff(done);

    if (focus) {
      var t = document.querySelector('[data-id="' + focus.id + '"][data-kind="' + focus.kind + '"]');
      if (t) t.focus();
    }
  }

  // ---------- form ----------
  function fillSelect(id, list, selected) {
    var s = $(id);
    list.forEach(function (p) {
      var o = el('option', null, p[1]);
      o.value = p[0];
      if (p[0] === selected) o.selected = true;
      s.appendChild(o);
    });
  }

  function resetForm() {
    editingId = null;
    $('name').value = '';
    $('impact').value = 'big';
    $('sure').value = 'guess';
    $('test').value = '';
    $('owner').value = '';
    $('due').value = '';
    $('formMsg').textContent = '';
    $('formHeading').textContent = '1. What are you taking for granted?';
    $('submitBtn').textContent = 'Add to the board';
    $('cancelEdit').hidden = true;
  }

  function startEdit(id) {
    var it = find(id);
    if (!it) return;
    editingId = id;
    $('name').value = it.name;
    $('impact').value = it.impact;
    $('sure').value = it.sure;
    $('test').value = it.test;
    $('owner').value = it.owner;
    $('due').value = it.due;
    $('formMsg').textContent = '';
    $('formHeading').textContent = 'Edit this assumption';
    $('submitBtn').textContent = 'Save changes';
    $('cancelEdit').hidden = false;
    var f = $('addForm');
    if (f.scrollIntoView) f.scrollIntoView({ block: 'center' });
    $('name').focus();
  }

  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('formMsg');
    msg.textContent = '';
    var name = $('name').value.trim();
    if (!name) { msg.textContent = 'Write the assumption first.'; $('name').focus(); return; }
    var due = $('due').value;
    if (due && !parseISO(due)) { msg.textContent = 'That date does not look right.'; $('due').focus(); return; }
    var rec = {
      name: name.slice(0, 140),
      impact: $('impact').value,
      sure: $('sure').value,
      test: $('test').value.trim().slice(0, 160),
      owner: $('owner').value.trim().slice(0, 60),
      due: due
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
      msg.textContent = 'That is a lot of assumptions. Keep the board to ' + MAX_ITEMS + ' or fewer.';
      return;
    }
    rec.id = uid();
    rec.status = 'open';
    state.items.push(rec);
    resetForm();
    save();
    render();
    $('name').focus();
  });

  $('cancelEdit').addEventListener('click', function () {
    var id = editingId;
    resetForm();
    if (id) render({ id: id, kind: 'edit' });
  });

  // ---------- card actions ----------
  function onAction(e) {
    var t = e.target;
    var id = t.getAttribute && t.getAttribute('data-id');
    var kind = t.getAttribute && t.getAttribute('data-kind');
    var it = id && find(id);
    if (!it) return;

    if (e.type === 'change' && t.tagName === 'SELECT') {
      if (kind === 'impact' && valid(IMPACT, t.value)) it.impact = t.value;
      else if (kind === 'sure' && valid(SURE, t.value)) it.sure = t.value;
      else if (kind === 'status' && valid(STATUS, t.value)) it.status = t.value;
      else return;
      save();
      render({ id: id, kind: kind });
    } else if (e.type === 'click' && t.tagName === 'BUTTON') {
      if (kind === 'edit') startEdit(id);
      else if (kind === 'remove') {
        state.items = state.items.filter(function (x) { return x.id !== id; });
        if (editingId === id) resetForm();
        save();
        render();
        $('name').focus();
      }
    }
  }
  ['list', 'checkedList'].forEach(function (id) {
    $(id).addEventListener('change', onAction);
    $(id).addEventListener('click', onAction);
  });

  $('loadExample').addEventListener('click', function () {
    if (state.items.length && !window.confirm('Replace your board with the example?')) return;
    state = clean(exampleState());
    resetForm();
    save();
    render();
  });

  $('clearAll').addEventListener('click', function () {
    if (state.items.length && !window.confirm('Remove everything from your board?')) return;
    state.items = [];
    resetForm();
    save();
    render();
  });

  $('copy').addEventListener('click', function () {
    var status = $('copyStatus');
    var text = exportText();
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
      else { status.style.color = ''; status.textContent = 'Could not copy. Select the list and copy it by hand.'; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  });

  // ---------- start ----------
  fillSelect('impact', IMPACT, 'big');
  fillSelect('sure', SURE, 'guess');
  load();
  render();
  readIncoming();

  // Exposed only so the logic can be tested from a script.
  window.__ab = {
    active: active, exportText: exportText, getState: function () { return state; },
    risk: risk, band: band, dueText: dueText, summaryText: function () { return summaryText(active()); }
  };
})();
