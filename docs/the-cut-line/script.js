(function () {
  'use strict';

  var STORAGE_KEY = 'the-cut-line';
  var MAX_ITEMS = 40;
  var VALUES = [
    [1, 'Nice to have'],
    [2, 'Helpful'],
    [3, 'Important'],
    [4, 'Very important'],
    [5, 'Critical']
  ];
  var EXAMPLE = {
    capacity: 20,
    mode: 'auto',
    items: [
      { name: 'Fix the broken sign-up form', value: 5, days: 2 },
      { name: 'Add a search bar', value: 4, days: 6 },
      { name: 'Redesign the home page', value: 3, days: 10 },
      { name: 'Send a monthly newsletter', value: 2, days: 3 },
      { name: 'Add dark mode', value: 2, days: 8 },
      { name: 'Translate the app into Spanish', value: 4, days: 12 }
    ]
  };

  var $ = function (id) { return document.getElementById(id); };
  var state = { capacity: 20, mode: 'auto', items: [] };
  var counter = 0;

  function uid() { counter += 1; return 'i' + counter; }

  function fmt(n) {
    return String(Math.round(n * 10) / 10).replace(/\.0$/, '');
  }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function valueLabel(v) {
    for (var i = 0; i < VALUES.length; i++) if (VALUES[i][0] === v) return VALUES[i][1];
    return '';
  }

  // ---------- storage ----------
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function clean(raw) {
    var out = { capacity: 20, mode: 'auto', items: [] };
    if (!raw || typeof raw !== 'object') return out;
    var cap = parseFloat(raw.capacity);
    out.capacity = cap >= 0 && isFinite(cap) ? cap : 20;
    out.mode = raw.mode === 'manual' ? 'manual' : 'auto';
    (Array.isArray(raw.items) ? raw.items : []).slice(0, MAX_ITEMS).forEach(function (it) {
      var name = typeof it.name === 'string' ? it.name.trim().slice(0, 80) : '';
      var value = parseInt(it.value, 10);
      var days = parseFloat(it.days);
      if (name && value >= 1 && value <= 5 && days > 0 && isFinite(days)) {
        out.items.push({ id: uid(), name: name, value: value, days: days });
      }
    });
    return out;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) {}
    if (raw === null) { state = clean(EXAMPLE); return; }
    try { state = clean(JSON.parse(raw)); } catch (e) { state = clean(EXAMPLE); }
  }

  // ---------- logic ----------
  function ordered() {
    if (state.mode === 'manual') return state.items.slice();
    return state.items.slice().sort(function (a, b) {
      var ra = a.value / a.days;
      var rb = b.value / b.days;
      if (rb !== ra) return rb - ra;
      if (b.value !== a.value) return b.value - a.value;
      return a.name.localeCompare(b.name);
    });
  }

  // Walk down the list, adding days, until the next item would not fit.
  function compute() {
    var list = ordered();
    var hasCapacity = state.capacity > 0;
    var used = 0;
    var cut = 0;
    if (hasCapacity) {
      while (cut < list.length && used + list[cut].days <= state.capacity) {
        used += list[cut].days;
        cut += 1;
      }
    }
    var waitDays = 0;
    for (var i = cut; i < list.length; i++) waitDays += list[i].days;
    return { list: list, hasCapacity: hasCapacity, cut: cut, used: used, waitDays: waitDays };
  }

  // ---------- rendering ----------
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function summaryText(c) {
    var n = c.list.length;
    if (n === 0) return 'Add your first idea to see where the line falls.';
    if (!c.hasCapacity) return 'Enter how many days of work your team has to see where the line falls.';
    if (c.cut === n) {
      return 'Everything fits: ' + n + ' ' + plural(n, 'idea', 'ideas') + ', using ' +
        fmt(c.used) + ' of ' + fmt(state.capacity) + ' days.';
    }
    if (c.cut === 0) {
      return 'Nothing fits yet. The top idea needs ' + fmt(c.list[0].days) +
        ' days and you have ' + fmt(state.capacity) + '.';
    }
    var wait = n - c.cut;
    return c.cut + ' of ' + n + ' ' + plural(n, 'idea makes', 'ideas make') + ' the cut, using ' +
      fmt(c.used) + ' of ' + fmt(state.capacity) + ' days. ' +
      wait + ' ' + plural(wait, 'waits', 'wait') + ' for next time.';
  }

  function buildCutline(c) {
    var li = el('li', 'cutline');
    li.appendChild(el('span', 'scissors', '✂'));
    li.lastChild.setAttribute('aria-hidden', 'true');
    var box = el('div');
    var spare = state.capacity - c.used;
    if (c.cut === c.list.length) {
      box.appendChild(el('span', null, 'Everything fits. ' + fmt(spare) + ' ' + plural(spare, 'day', 'days') + ' to spare.'));
    } else {
      box.appendChild(el('span', null, 'The cut line. Everything below waits for next time.'));
      var next = c.list[c.cut];
      if (spare > 0) {
        box.appendChild(el('small', null, fmt(spare) + ' ' + plural(spare, 'day', 'days') +
          ' left over, but the next idea needs ' + fmt(next.days) + '.'));
      }
    }
    li.appendChild(box);
    return li;
  }

  function buildItem(it, index, total, c) {
    var fits = c.hasCapacity && index < c.cut;
    var li = el('li', 'item' + (c.hasCapacity ? (fits ? ' fits' : ' waits') : ''));

    li.appendChild(el('div', 'rank', String(index + 1)));

    var main = el('div');
    main.appendChild(el('div', 'name', it.name));
    if (c.hasCapacity) {
      main.appendChild(el('span', 'badge', fits ? '✓ Makes the cut' : 'Not this time'));
    }
    li.appendChild(main);

    var controls = el('div', 'controls');

    var f1 = el('div', 'field');
    var l1 = el('label', null, 'How much will it help?');
    var sel = el('select');
    sel.id = 'v-' + it.id;
    l1.htmlFor = sel.id;
    sel.setAttribute('data-id', it.id);
    sel.setAttribute('data-kind', 'value');
    sel.setAttribute('aria-label', 'How much will "' + it.name + '" help?');
    VALUES.forEach(function (v) {
      var o = el('option', null, v[1]);
      o.value = String(v[0]);
      if (v[0] === it.value) o.selected = true;
      sel.appendChild(o);
    });
    f1.appendChild(l1);
    f1.appendChild(sel);

    var f2 = el('div', 'field');
    var l2 = el('label', null, 'Days of work');
    var inp = el('input');
    inp.type = 'number';
    inp.min = '0.5';
    inp.step = '0.5';
    inp.inputMode = 'decimal';
    inp.value = String(it.days);
    inp.id = 'd-' + it.id;
    l2.htmlFor = inp.id;
    inp.setAttribute('data-id', it.id);
    inp.setAttribute('data-kind', 'days');
    inp.setAttribute('aria-label', 'Days of work for "' + it.name + '"');
    f2.appendChild(l2);
    f2.appendChild(inp);

    controls.appendChild(f1);
    controls.appendChild(f2);
    li.appendChild(controls);

    var moves = el('div', 'moves');
    var up = el('button', null, '↑ Move up');
    up.type = 'button';
    up.disabled = index === 0;
    up.setAttribute('data-id', it.id);
    up.setAttribute('data-kind', 'up');
    up.setAttribute('aria-label', 'Move "' + it.name + '" up');
    var down = el('button', null, '↓ Move down');
    down.type = 'button';
    down.disabled = index === total - 1;
    down.setAttribute('data-id', it.id);
    down.setAttribute('data-kind', 'down');
    down.setAttribute('aria-label', 'Move "' + it.name + '" down');
    var rm = el('button', 'remove', 'Remove');
    rm.type = 'button';
    rm.setAttribute('data-id', it.id);
    rm.setAttribute('data-kind', 'remove');
    rm.setAttribute('aria-label', 'Remove "' + it.name + '"');
    moves.appendChild(up);
    moves.appendChild(down);
    moves.appendChild(rm);
    li.appendChild(moves);

    return li;
  }

  function render(focus) {
    var c = compute();
    var list = $('list');
    list.textContent = '';

    if (c.list.length === 0) {
      list.appendChild(el('li', 'empty', 'Your list is empty. Add an idea above, or load an example.'));
    }

    if (c.hasCapacity && c.cut === 0 && c.list.length > 0) list.appendChild(buildCutline(c));
    c.list.forEach(function (it, i) {
      if (c.hasCapacity && i === c.cut && i > 0) list.appendChild(buildCutline(c));
      list.appendChild(buildItem(it, i, c.list.length, c));
    });
    if (c.hasCapacity && c.cut === c.list.length && c.list.length > 0) list.appendChild(buildCutline(c));

    $('summary').textContent = summaryText(c);
    updateHandoff(c);
    $('orderStatus').textContent = state.mode === 'auto'
      ? 'Order: best value for the effort first'
      : 'Order: set by you';
    $('resort').hidden = state.mode === 'auto';

    if (focus) {
      var target = document.querySelector('[data-id="' + focus.id + '"][data-kind="' + focus.kind + '"]');
      if (target && target.disabled) {
        target = document.querySelector('[data-id="' + focus.id + '"][data-kind="' + (focus.kind === 'up' ? 'down' : 'up') + '"]');
      }
      if (target) target.focus();
    }
  }

  // ---------- handoffs ----------
  // Out: ideas that made the cut travel to the Assumption Board as ?idea= params.
  function updateHandoff(c) {
    var ideas = (c.hasCapacity ? c.list.slice(0, c.cut) : c.list).slice(0, 5);
    var url = new URL('../assumption-board/', window.location.href);
    ideas.forEach(function (it) { url.searchParams.append('idea', it.name); });
    $('toAssumptions').href = url.toString();
    $('nextCarry').textContent = ideas.length
      ? 'We will carry over ' + ideas.length + ' ' + plural(ideas.length, 'idea', 'ideas') + (c.hasCapacity ? ' that made the cut' : '') + ' so you can write down what each one assumes.'
      : 'Nothing made the cut yet, so you will start with a blank board.';
  }

  // In: the Request Brief sends ?request= and ?rating= to pre-fill the add form.
  function readIncoming() {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    var req = (params.get('request') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    var rating = parseInt(params.get('rating'), 10);
    if (!req) return;
    $('name').value = req;
    var hasRating = rating >= 1 && rating <= 5;
    if (hasRating) $('value').value = String(rating);
    $('carryText').textContent = 'Carried over from your Request Brief: \u201c' + req + '\u201d' +
      (hasRating ? ', rated \u201c' + valueLabel(rating) + '\u201d' : '') +
      '. Add how many days of work it would take, then add it to the list.';
    $('carry').hidden = false;
    $('days').focus();
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
  }
  $('carryDismiss').addEventListener('click', function () { $('carry').hidden = true; });

  // ---------- actions ----------
  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }

  function move(id, delta) {
    var list = ordered();
    var idx = -1;
    list.forEach(function (it, i) { if (it.id === id) idx = i; });
    var to = idx + delta;
    if (idx < 0 || to < 0 || to >= list.length) return;
    var tmp = list[idx];
    list[idx] = list[to];
    list[to] = tmp;
    state.items = list;
    state.mode = 'manual';
    save();
    render({ id: id, kind: delta < 0 ? 'up' : 'down' });
  }

  function remove(id) {
    state.items = state.items.filter(function (it) { return it.id !== id; });
    save();
    render();
    $('name').focus();
  }

  $('list').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-kind]');
    if (!b) return;
    var id = b.getAttribute('data-id');
    var kind = b.getAttribute('data-kind');
    if (kind === 'up') move(id, -1);
    else if (kind === 'down') move(id, 1);
    else if (kind === 'remove') remove(id);
  });

  $('list').addEventListener('change', function (e) {
    var t = e.target;
    var id = t.getAttribute('data-id');
    var kind = t.getAttribute('data-kind');
    var it = id && findItem(id);
    if (!it) return;
    if (kind === 'value') {
      it.value = parseInt(t.value, 10);
    } else if (kind === 'days') {
      var d = parseFloat(t.value);
      if (!(d > 0) || !isFinite(d)) { t.value = String(it.days); return; }
      it.days = d;
    } else {
      return;
    }
    save();
    render({ id: id, kind: kind });
  });

  $('capacity').addEventListener('input', function () {
    var v = parseFloat($('capacity').value);
    state.capacity = v >= 0 && isFinite(v) ? v : 0;
    save();
    render();
  });

  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('formMsg');
    var name = $('name').value.trim();
    var days = parseFloat($('days').value);
    msg.textContent = '';
    if (!name) { msg.textContent = 'Give it a name first.'; $('name').focus(); return; }
    if (!(days > 0) || !isFinite(days)) {
      msg.textContent = 'Enter how many days of work it takes (more than 0).';
      $('days').focus();
      return;
    }
    if (state.items.length >= MAX_ITEMS) {
      msg.textContent = 'That is a lot of ideas. Keep the list to ' + MAX_ITEMS + ' or fewer.';
      return;
    }
    state.items.push({ id: uid(), name: name.slice(0, 80), value: parseInt($('value').value, 10), days: days });
    save();
    $('name').value = '';
    $('days').value = '';
    render();
    $('name').focus();
  });

  $('resort').addEventListener('click', function () {
    state.mode = 'auto';
    save();
    render();
  });

  $('loadExample').addEventListener('click', function () {
    if (state.items.length && !window.confirm('Replace your list with the example?')) return;
    state = clean(EXAMPLE);
    $('capacity').value = String(state.capacity);
    save();
    render();
  });

  $('clearAll').addEventListener('click', function () {
    if (state.items.length && !window.confirm('Remove everything from your list?')) return;
    state.items = [];
    state.mode = 'auto';
    save();
    render();
  });

  function exportText() {
    var c = compute();
    var lines = ['The Cut Line: ' + fmt(state.capacity) + ' days of work', ''];
    function row(it, i) {
      return (i + 1) + '. ' + it.name + ' (' + valueLabel(it.value) + ', ' + fmt(it.days) + ' ' + plural(it.days, 'day', 'days') + ')';
    }
    if (!c.hasCapacity) {
      c.list.forEach(function (it, i) { lines.push(row(it, i)); });
    } else {
      lines.push('Makes the cut (' + fmt(c.used) + ' days):');
      c.list.slice(0, c.cut).forEach(function (it, i) { lines.push(row(it, i)); });
      if (c.cut < c.list.length) {
        lines.push('', 'Not this time (' + fmt(c.waitDays) + ' days):');
        c.list.slice(c.cut).forEach(function (it, i) { lines.push(row(it, c.cut + i)); });
      }
    }
    return lines.join('\n');
  }

  $('copy').addEventListener('click', function () {
    var status = $('copyStatus');
    var text = exportText();
    function ok() { status.style.color = ''; status.textContent = 'Copied.'; }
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
      if (done) ok(); else status.textContent = 'Could not copy. Select the list and copy it by hand.';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else {
      fallback();
    }
  });

  // ---------- start ----------
  VALUES.forEach(function (v) {
    var o = el('option', null, v[1]);
    o.value = String(v[0]);
    if (v[0] === 3) o.selected = true;
    $('value').appendChild(o);
  });
  load();
  $('capacity').value = String(state.capacity);
  render();
  readIncoming();

  // Exposed only so the logic can be tested from a script.
  window.__cutLine = { compute: compute, exportText: exportText, getState: function () { return state; } };
})();
