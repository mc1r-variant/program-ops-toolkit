/* Decision Flow: the app. Pure logic lives in logic.js; shared helpers in ../assets/toolkit.js. */
(function () {
  'use strict';

  var L = window.FlowLogic;
  var T = window.Toolkit;
  var $ = T.$;
  var el = T.el;
  var plural = L.plural;
  if (typeof window.__TODAY === 'string') L.setToday(window.__TODAY);

  var KEY = 'program-ops-toolkit:v1';
  var STAGES = ['brief', 'cut', 'assumptions', 'decisions', 'plan', 'track', 'risks', 'status'];
  var TITLES = { brief: 'Request Brief', cut: 'The Cut Line', assumptions: 'Assumption Board', decisions: 'Decision Log',
    plan: 'Project Plan', track: 'Task Board', risks: 'Risks & Issues', status: 'Status Report' };
  var B_FIELDS = ['request', 'asker', 'who', 'goal', 'today', 'success', 'evidence', 'reach', 'pain', 'timing', 'reviewBy'];

  var state;
  var stage = 'brief';
  var activeId = null;       // request open in the Request Brief stage
  var formFor = null;        // which request the brief form currently shows
  var highlightId = null;    // request to point at when arriving on the Cut Line
  var aFilter = 'all';       // Assumption Board filter: 'all' | 'general' | item id
  var editingA = null;
  var editingD = null;
  var aItemTouched = false;   // has the person chosen the form's "What is it about?" themselves?
  var pendingDecisionItem = '';
  var intakeDraft = {};      // numbers typed into "From your requests" rows
  var D;                     // the delivery stages (delivery.js), created at the bottom

  // ---------- storage ----------
  function save() { T.storage.set(KEY, JSON.stringify(state)); }

  function readLegacy() {
    function parse(k) {
      var r = T.storage.get(k);
      if (r === null) return null;
      try { return JSON.parse(r); } catch (e) { return null; }
    }
    var legacy = {
      brief: parse('request-brief') || parse('request-to-problem'),
      cut: parse('the-cut-line'),
      assumptions: parse('assumption-board'),
      decisions: parse('decision-log')
    };
    return (legacy.brief || legacy.cut || legacy.assumptions || legacy.decisions) ? legacy : null;
  }

  function load() {
    var raw = T.storage.get(KEY);
    if (raw !== null) {
      try { state = L.cleanState(JSON.parse(raw)); return; } catch (e) { /* fall through */ }
    }
    var migrated = L.migrateLegacy(readLegacy());
    if (migrated) { state = migrated; save(); return; }
    state = L.exampleState(); // shown, but not saved until the person changes something
  }

  function resetView() { activeId = null; formFor = null; aFilter = 'all'; editingA = null; editingD = null; intakeDraft = {}; if (D) D.reset(); }

  // ---------- small DOM helpers ----------
  function fillSelect(sel, pairs, selected) {
    sel.textContent = '';
    pairs.forEach(function (p) {
      var o = el('option', null, p[1]);
      o.value = String(p[0]);
      if (String(p[0]) === String(selected)) o.selected = true;
      sel.appendChild(o);
    });
  }

  // Lists every request and idea. Ones that make the cut come first, in their own group.
  function fillItemSelect(sel, selected, noneLabel) {
    var keep = selected !== undefined ? selected : sel.value;
    sel.textContent = '';
    var none = el('option', null, noneLabel);
    none.value = '';
    sel.appendChild(none);
    var c = L.computeCut(state);
    var made = {};
    c.list.slice(0, c.hasCapacity ? c.cut : 0).forEach(function (it) { made[it.id] = true; });
    var inCut = state.items.filter(function (it) { return made[it.id]; });
    var rest = state.items.filter(function (it) { return !made[it.id]; });
    function add(parent, it) {
      var o = el('option', null, L.itemName(it));
      o.value = it.id;
      parent.appendChild(o);
    }
    if (inCut.length) {
      var g1 = el('optgroup');
      g1.label = 'Made the cut';
      inCut.forEach(function (it) { add(g1, it); });
      sel.appendChild(g1);
    }
    if (rest.length) {
      var g2 = el('optgroup');
      g2.label = inCut.length ? 'Other requests and ideas' : 'Requests and ideas';
      rest.forEach(function (it) { add(g2, it); });
      sel.appendChild(g2);
    }
    sel.value = L.findById(state.items, keep) ? keep : '';
  }

  function focusTarget(focus) {
    if (!focus) return;
    var t = document.querySelector('[data-id="' + focus.id + '"][data-kind="' + focus.kind + '"]');
    if (t && t.disabled && focus.alt) t = document.querySelector('[data-id="' + focus.id + '"][data-kind="' + focus.alt + '"]');
    if (t) t.focus();
  }

  function button(text, kind, id, ariaName, cls) {
    var b = el('button', cls || null, text);
    b.type = 'button';
    b.setAttribute('data-id', id);
    b.setAttribute('data-kind', kind);
    b.setAttribute('aria-label', text + ': ' + ariaName);
    return b;
  }

  function selectField(labelText, kind, id, ariaName, pairs, current) {
    var f = el('div', 'field');
    var l = el('label', null, labelText);
    var s = el('select');
    s.id = kind + '-' + id;
    l.htmlFor = s.id;
    s.setAttribute('data-id', id);
    s.setAttribute('data-kind', kind);
    s.setAttribute('aria-label', labelText + ': ' + ariaName);
    fillSelect(s, pairs, current);
    f.appendChild(l);
    f.appendChild(s);
    return f;
  }

  function line(k, v, none) {
    var d = el('div');
    d.appendChild(el('span', 'k', k + ': '));
    d.appendChild(el('span', none ? 'v none' : 'v', v));
    return d;
  }

  // ---------- routing and shell ----------
  function stageFromHash() {
    var h = (window.location.hash || '').replace('#', '');
    return STAGES.indexOf(h) > -1 ? h : 'brief';
  }

  function arrive() {
    try { window.scrollTo(0, 0); } catch (e) { /* not available in some test environments */ }
    var h = $('h-' + stage);
    if (h) h.focus({ preventScroll: true });
  }

  function go(s) {
    if (window.location.hash === '#' + s) { stage = s; render(); arrive(); }
    else window.location.hash = s;
  }

  function renderShell() {
    document.title = TITLES[stage] + ' | Decision Flow';
    document.querySelectorAll('.stepper a').forEach(function (a) {
      if (a.getAttribute('data-stage') === stage) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
    });
    function count(id, n) { $('count-' + id).textContent = n ? String(n) : ''; }
    count('brief', state.items.length);
    count('cut', state.items.filter(function (i) { return i.inPlay; }).length);
    count('assumptions', state.assumptions.filter(L.isActiveAssumption).length);
    count('decisions', state.decisions.length);
    count('plan', state.projects.length);
    count('track', state.tasks.filter(function (t) { return t.status !== 'done'; }).length);
    count('risks', state.raid.filter(L.isOpenRaid).length);
    D.shell(stage);
    $('exampleBanner').hidden = !state.example;
    STAGES.forEach(function (s) { $('stage-' + s).hidden = s !== stage; });
  }

  // Rebuilding a list while a mouse button is down destroys the element being pressed, and the click is lost.
  // Fields that save on blur (type a number, then click a button) hit exactly that, so those changes wait
  // until the press is over, then re-render and put focus back where it is now.
  var pointerDown = false;
  var renderLater = false;
  function activeKey() {
    var a = document.activeElement;
    if (!a || a === document.body) return null;
    return { id: a.id || '', did: a.getAttribute('data-id') || '', kind: a.getAttribute('data-kind') || '' };
  }
  // The first element for a selector that is not inside a hidden panel (other stages keep their own lists in the page).
  function visibleMatch(sel) {
    var all = document.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) if (!all[i].closest('[hidden]')) return all[i];
    return null;
  }
  function restoreKey(k) {
    if (!k) return;
    var t = k.id ? $(k.id) : null;
    if (!t && k.did && k.kind) t = visibleMatch('[data-id="' + k.did + '"][data-kind="' + k.kind + '"]');
    if (!t || t.disabled) {
      // The control may be gone or disabled now (a row that moved to the top has no "Move up"): use the nearest one in its row.
      var any = k.did ? visibleMatch('[data-id="' + k.did + '"][data-kind]') : null;
      var row = any && any.closest('li');
      t = row ? row.querySelector('select, input, button:not(:disabled)') : null;
    }
    if (t && t !== document.activeElement) t.focus({ preventScroll: true });
  }
  function renderNow() { var k = activeKey(); render(); restoreKey(k); }
  function renderSoon() {
    setTimeout(function () {
      if (pointerDown) renderLater = true;
      else renderNow();
    }, 0);
  }
  document.addEventListener('pointerdown', function () { pointerDown = true; }, true);
  ['pointerup', 'pointercancel'].forEach(function (evt) {
    document.addEventListener(evt, function () {
      pointerDown = false;
      setTimeout(function () { if (renderLater && !pointerDown) renderNow(); }, 0);
    }, true);
  });

  function render(focus) {
    renderLater = false;
    renderShell();
    if (stage === 'brief') renderBrief();
    else if (stage === 'cut') renderCut(focus);
    else if (stage === 'assumptions') renderAssumptions(focus);
    else if (stage === 'decisions') renderDecisions(focus);
    else D.render(stage, focus);
  }

  // =====================================================================
  // 1. REQUEST BRIEF
  // =====================================================================
  function activeItem() { return L.findById(state.items, activeId); }

  function renderBrief() {
    if (!activeItem()) {
      activeId = state.items.length ? state.items[0].id : null;
      formFor = null;
    }
    renderBriefList();
    var it = activeItem();
    $('briefWork').hidden = !it;
    if (it && formFor !== it.id) {
      B_FIELDS.forEach(function (k) { $('b-' + k).value = it.brief[k]; });
      formFor = it.id;
    }
    renderBriefResult();
  }

  function renderBriefList() {
    var ul = $('briefList');
    ul.textContent = '';
    $('briefEmpty').hidden = state.items.length > 0;
    state.items.forEach(function (it) {
      var li = el('li');
      var b = el('button', 'pick');
      b.type = 'button';
      b.setAttribute('data-id', it.id);
      b.setAttribute('aria-pressed', it.id === activeId ? 'true' : 'false');
      b.appendChild(el('span', 'pick-name', L.itemName(it)));
      var a = L.analyzeBrief(it.brief);
      var tags = [a.hasRequest ? L.STEP[a.effective] : 'No brief yet'];
      if (it.inPlay) tags.push('On The Cut Line');
      var na = L.assumptionsFor(state, it.id).length;
      var nd = L.decisionsFor(state, it.id).length;
      if (na) tags.push(na + ' ' + plural(na, 'assumption', 'assumptions'));
      if (nd) tags.push(nd + ' ' + plural(nd, 'decision', 'decisions'));
      b.appendChild(el('span', 'pick-meta', tags.join(' \u00b7 ')));
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  function renderBriefResult() {
    var it = activeItem();
    if (!it) return;
    var b = it.brief;
    var a = L.analyzeBrief(b);
    $('resultPrompt').hidden = a.hasRequest;
    $('resultBody').hidden = !a.hasRequest;
    if (!a.hasRequest) return;

    var ul = $('checks');
    ul.textContent = '';
    a.checks.forEach(function (c) {
      var li = el('li', c.ok ? 'ok' : 'gap');
      var mark = el('span', 'mark', c.ok ? '\u2713' : '?');
      mark.setAttribute('aria-hidden', 'true');
      var text = el('span', 'text');
      text.appendChild(el('span', 'label', c.label));
      text.appendChild(el('span', 'status', c.ok ? 'Known' : (c.optional ? 'Not known yet (optional)' : 'Not known yet')));
      li.appendChild(mark);
      li.appendChild(text);
      ul.appendChild(li);
    });

    $('suggestTitle').textContent = 'Suggested next step: ' + L.STEP[a.suggestion];
    $('suggestReason').textContent = a.reason;
    ['explore', 'learn', 'defer'].forEach(function (k) {
      $('dec-' + k).checked = a.effective === k;
      $('tag-' + k).textContent = a.suggestion === k ? 'Suggested' : '';
    });
    $('useSuggestion').hidden = !(b.decision && b.decision !== a.suggestion);

    var dl = $('summary');
    dl.textContent = '';
    L.briefRows(b, a).forEach(function (r) {
      dl.appendChild(el('dt', null, r[0]));
      dl.appendChild(el('dd', r[1] ? null : 'unknown', r[1] || 'Not known yet'));
    });
    $('reply').textContent = L.replyText(b, a);

    var nextText;
    var showLink = false;
    if (it.inPlay) {
      nextText = 'This one is already on The Cut Line.';
      showLink = true;
    } else if (a.effective === 'explore') {
      nextText = a.rating
        ? 'Add this to The Cut Line as a triage item. The suggested rating is \u201c' + L.labelOf(L.VALUES, a.rating) + '\u201d; review it with your team. Effort is left blank because this tool cannot estimate delivery work.'
        : 'Add this brief to The Cut Line once reach and impact are known.';
      showLink = true;
    } else if (a.effective === 'learn') {
      nextText = 'Send the questions, then update the brief as you learn. The suggested next step will update.';
    } else {
      nextText = 'Copy the brief and keep it with deferred work so it can be revisited.';
    }
    $('nextText').textContent = nextText;
    $('nextLink').hidden = !showLink;
  }

  B_FIELDS.forEach(function (k) {
    var node = $('b-' + k);
    var evt = (node.tagName === 'SELECT' || node.type === 'date') ? 'change' : 'input';
    node.addEventListener(evt, function () {
      var it = activeItem();
      if (!it) return;
      it.brief[k] = node.value;
      save();
      renderShell();
      renderBriefList();
      renderBriefResult();
    });
  });

  document.querySelectorAll('input[name="decision"]').forEach(function (r) {
    r.addEventListener('change', function () {
      var it = activeItem();
      if (!it || !r.checked) return;
      it.brief.decision = r.value === L.analyzeBrief(it.brief).suggestion ? '' : r.value;
      save();
      renderBriefList();
      renderBriefResult();
    });
  });

  $('useSuggestion').addEventListener('click', function () {
    var it = activeItem();
    if (!it) return;
    it.brief.decision = '';
    save();
    renderBriefList();
    renderBriefResult();
  });

  $('briefList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-id]');
    if (!b) return;
    activeId = b.getAttribute('data-id');
    formFor = null;
    T.say($('briefStatus'), '', true);
    renderBrief();
    var h = $('briefWork');
    if (h && h.scrollIntoView) h.scrollIntoView({ block: 'start' });
    $('b-request').focus({ preventScroll: true });
  });

  function newRequest() {
    if (state.items.length >= L.LIMITS.items) {
      T.say($('briefStatus'), 'That is a lot of requests. Delete a few before adding more.', false);
      return null;
    }
    var it = L.newItem();
    state.items.push(it);
    activeId = it.id;
    formFor = null;
    save();
    return it;
  }

  $('newRequest').addEventListener('click', function () {
    if (!newRequest()) return;
    render();
    $('b-request').focus();
  });

  $('deleteRequest').addEventListener('click', function () {
    var it = activeItem();
    if (!it) return;
    var linked = L.assumptionsFor(state, it.id).length + L.decisionsFor(state, it.id).length;
    var msg = 'Delete \u201c' + L.itemName(it) + '\u201d?' + (it.inPlay ? ' It will also come off The Cut Line.' : '') +
      (linked ? ' Its assumptions and decisions stay, but are no longer linked to it.' : '');
    if (!window.confirm(msg)) return;
    L.removeItem(state, it.id);
    activeId = null;
    formFor = null;
    save();
    render();
  });

  $('copyBrief').addEventListener('click', function () {
    var it = activeItem();
    if (it) T.copy(L.briefText(it.brief, L.analyzeBrief(it.brief)), $('briefStatus'));
  });
  $('copyReply').addEventListener('click', function () {
    var it = activeItem();
    if (it) T.copy(L.replyText(it.brief, L.analyzeBrief(it.brief)), $('briefStatus'));
  });
  $('copyJourney').addEventListener('click', function () {
    var it = activeItem();
    if (it) T.copy(L.journeyText(state, it), $('briefStatus'));
  });
  $('toCut').addEventListener('click', function (e) {
    e.preventDefault();
    highlightId = activeId;
    go('cut');
  });

  // =====================================================================
  // 2. THE CUT LINE
  // =====================================================================
  function buildCutline(c) {
    var li = el('li', 'cutline');
    var sc = el('span', 'scissors', '\u2702');
    sc.setAttribute('aria-hidden', 'true');
    li.appendChild(sc);
    var box = el('div');
    var spare = state.capacity - c.used;
    if (c.cut === c.list.length) {
      box.appendChild(el('span', null, 'Everything fits. ' + L.fmtNum(spare) + ' ' + plural(spare, 'day', 'days') + ' to spare.'));
    } else {
      box.appendChild(el('span', null, 'The cut line. Everything below waits for next time.'));
      var next = c.list[c.cut];
      if (spare > 0) {
        box.appendChild(el('small', null, L.fmtNum(spare) + ' ' + plural(spare, 'day', 'days') + ' left over, but the next idea needs ' + L.fmtNum(next.cut.days) + '.'));
      }
    }
    li.appendChild(box);
    return li;
  }

  function buildCutItem(it, index, total, c) {
    var fits = c.hasCapacity && index < c.cut;
    var li = el('li', 'item' + (c.hasCapacity ? (fits ? ' fits' : ' waits') : ''));
    var name = L.itemName(it);
    li.appendChild(el('div', 'rank', String(index + 1)));

    var main = el('div');
    main.appendChild(el('div', 'name', name));
    if (c.hasCapacity) main.appendChild(el('span', 'badge', fits ? '\u2713 Makes the cut' : 'Not this time'));
    li.appendChild(main);

    var controls = el('div', 'controls two');
    controls.appendChild(selectField('How much will it help?', 'value', it.id, name, L.VALUES, it.cut.value));
    var f2 = el('div', 'field');
    var l2 = el('label', null, 'Days of work');
    var inp = el('input');
    inp.type = 'number';
    inp.min = '0.5';
    inp.step = '0.5';
    inp.inputMode = 'decimal';
    inp.value = String(it.cut.days);
    inp.id = 'days-' + it.id;
    l2.htmlFor = inp.id;
    inp.setAttribute('data-id', it.id);
    inp.setAttribute('data-kind', 'days');
    inp.setAttribute('aria-label', 'Days of work for \u201c' + name + '\u201d');
    f2.appendChild(l2);
    f2.appendChild(inp);
    controls.appendChild(f2);
    li.appendChild(controls);

    var moves = el('div', 'moves');
    var up = button('\u2191 Move up', 'up', it.id, name);
    up.disabled = index === 0;
    var down = button('\u2193 Move down', 'down', it.id, name);
    down.disabled = index === total - 1;
    var na = L.assumptionsFor(state, it.id).length;
    moves.appendChild(up);
    moves.appendChild(down);
    moves.appendChild(button(na ? 'Assumptions (' + na + ')' : 'Add assumptions', 'assump', it.id, name));
    moves.appendChild(button('Take off the list', 'off', it.id, name, 'remove'));
    li.appendChild(moves);
    return li;
  }

  function buildIntakeRow(it) {
    var a = L.analyzeBrief(it.brief);
    var draft = intakeDraft[it.id] || {};
    var name = L.itemName(it);
    var li = el('li', 'intake-row' + (highlightId === it.id ? ' hl' : ''));
    li.setAttribute('data-id', it.id);

    var head = el('div');
    head.appendChild(el('div', 'name', name));
    head.appendChild(el('span', 'badge plain', a.hasRequest ? 'Brief says: ' + L.STEP[a.effective] : 'No brief yet'));
    li.appendChild(head);

    var controls = el('div', 'intake-controls');
    var f1 = el('div');
    var l1 = el('label', null, 'How much will it help?');
    var sel = el('select');
    sel.id = 'iv-' + it.id;
    l1.htmlFor = sel.id;
    sel.setAttribute('data-kind', 'ivalue');
    var start = draft.value || (a.effective === 'explore' && a.rating ? a.rating : it.cut.value);
    fillSelect(sel, L.VALUES, start);
    f1.appendChild(l1);
    f1.appendChild(sel);

    var f2 = el('div');
    var l2 = el('label', null, 'Days of work');
    var inp = el('input');
    inp.type = 'number';
    inp.min = '0.5';
    inp.step = '0.5';
    inp.inputMode = 'decimal';
    inp.placeholder = 'e.g. 3';
    inp.id = 'id-' + it.id;
    inp.value = draft.days || '';
    l2.htmlFor = inp.id;
    inp.setAttribute('data-kind', 'idays');
    f2.appendChild(l2);
    f2.appendChild(inp);

    var add = button('Add to the list', 'iadd', it.id, name, 'btn');
    controls.appendChild(f1);
    controls.appendChild(f2);
    controls.appendChild(add);
    li.appendChild(controls);
    li.appendChild(el('span', 'msg'));
    li.lastChild.setAttribute('role', 'alert');
    return li;
  }

  function renderCut(focus) {
    var c = L.computeCut(state);
    var cap = $('capacity');
    if (document.activeElement !== cap) cap.value = String(state.capacity);

    var intake = state.items.filter(function (it) { return !it.inPlay && (it.name || it.brief.request); });
    $('intakePanel').hidden = intake.length === 0;
    var il = $('intakeList');
    il.textContent = '';
    intake.forEach(function (it) { il.appendChild(buildIntakeRow(it)); });

    var list = $('cutList');
    list.textContent = '';
    if (c.list.length === 0) list.appendChild(el('li', 'empty', 'Your list is empty. Add an idea above, or load the example.'));
    if (c.hasCapacity && c.cut === 0 && c.list.length > 0) list.appendChild(buildCutline(c));
    c.list.forEach(function (it, i) {
      if (c.hasCapacity && i === c.cut && i > 0) list.appendChild(buildCutline(c));
      list.appendChild(buildCutItem(it, i, c.list.length, c));
    });
    if (c.hasCapacity && c.cut === c.list.length && c.list.length > 0) list.appendChild(buildCutline(c));

    $('cutSummary').textContent = L.cutSummary(state, c);
    $('orderStatus').textContent = state.cutMode === 'auto' ? 'Order: best value for the effort first' : 'Order: set by you';
    $('resort').hidden = state.cutMode === 'auto';

    var made = c.hasCapacity ? c.list.slice(0, c.cut) : c.list;
    $('cutNextCarry').textContent = made.length
      ? made.length + ' ' + plural(made.length, 'idea', 'ideas') + (c.hasCapacity ? ' made the cut' : ' on the list') + '. You can write down what each one assumes on the next stage.'
      : 'Nothing made the cut yet. You can still go on and write assumptions about any request.';

    if (highlightId) {
      var d = $('id-' + highlightId);
      if (d) { d.focus(); if (d.scrollIntoView) d.scrollIntoView({ block: 'center' }); }
      highlightId = null;
    }
    focusTarget(focus);
  }

  $('capacity').addEventListener('input', function () {
    var v = parseFloat($('capacity').value);
    state.capacity = v >= 0 && isFinite(v) ? v : 0;
    save();
    renderShell();
    renderCut();
  });

  $('cutAddForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('cutFormMsg');
    msg.textContent = '';
    var name = $('c-name').value.trim();
    var days = parseFloat($('c-days').value);
    if (!name) { msg.textContent = 'Give it a name first.'; $('c-name').focus(); return; }
    if (!(days > 0) || !isFinite(days)) { msg.textContent = 'Enter how many days of work it takes (more than 0).'; $('c-days').focus(); return; }
    if (state.items.length >= L.LIMITS.items) { msg.textContent = 'That is a lot of ideas. Delete a few requests before adding more.'; return; }
    var it = L.newItem(name);
    state.items.push(it);
    L.putOnList(state, it.id, $('c-value').value, days);
    save();
    $('c-name').value = '';
    $('c-days').value = '';
    render();
    $('c-name').focus();
  });

  $('intakeList').addEventListener('input', function (e) { rememberIntake(e.target); });
  $('intakeList').addEventListener('change', function (e) { rememberIntake(e.target); });
  function rememberIntake(t) {
    var row = t.closest && t.closest('li[data-id]');
    if (!row) return;
    var id = row.getAttribute('data-id');
    var d = intakeDraft[id] || (intakeDraft[id] = {});
    var kind = t.getAttribute('data-kind');
    if (kind === 'ivalue') d.value = t.value;
    else if (kind === 'idays') d.days = t.value;
  }
  $('intakeList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-kind="iadd"]');
    if (!b) return;
    var row = b.closest('li[data-id]');
    var id = row.getAttribute('data-id');
    var days = row.querySelector('[data-kind="idays"]');
    var value = row.querySelector('[data-kind="ivalue"]');
    var msg = row.querySelector('.msg');
    if (!L.putOnList(state, id, value.value, days.value)) {
      msg.textContent = 'Enter how many days of work it takes (more than 0).';
      days.focus();
      return;
    }
    delete intakeDraft[id];
    save();
    render();
    var nextRow = document.querySelector('#intakeList [data-kind="idays"]');
    (nextRow || $('c-name')).focus();
    T.say($('cutStatus'), 'Added. It is now ranked on the list.', true);
  });

  $('cutList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-kind]');
    if (!b) return;
    var id = b.getAttribute('data-id');
    var kind = b.getAttribute('data-kind');
    var it = L.findById(state.items, id);
    if (!it) return;
    if (kind === 'up' || kind === 'down') {
      L.moveInPlay(state, id, kind === 'up' ? -1 : 1);
      save();
      render({ id: id, kind: kind, alt: kind === 'up' ? 'down' : 'up' });
    } else if (kind === 'off') {
      it.inPlay = false;
      save();
      render();
      T.say($('cutStatus'), 'Taken off the list. It is still in your requests.', true);
      $('c-name').focus();
    } else if (kind === 'assump') {
      aFilter = id;
      go('assumptions');
    }
  });

  $('cutList').addEventListener('change', function (e) {
    var t = e.target;
    var id = t.getAttribute('data-id');
    var kind = t.getAttribute('data-kind');
    var it = id && L.findById(state.items, id);
    if (!it) return;
    if (kind === 'value') {
      it.cut.value = parseInt(t.value, 10);
    } else if (kind === 'days') {
      var d = parseFloat(t.value);
      if (!(d > 0) || !isFinite(d)) { t.value = String(it.cut.days); return; }
      it.cut.days = d;
    } else {
      return;
    }
    save();
    renderSoon();
  });

  $('resort').addEventListener('click', function () {
    state.cutMode = 'auto';
    save();
    render();
  });
  $('copyCut').addEventListener('click', function () { T.copy(L.cutText(state), $('cutStatus')); });

  // =====================================================================
  // 3. ASSUMPTION BOARD
  // =====================================================================
  function renderMap(list) {
    var t = $('map');
    t.textContent = '';
    t.appendChild(el('caption', 'sr', 'Risk map of the assumptions left to check. Rows are how bad it is if you are wrong. Columns are how sure you are.'));
    var thead = el('thead');
    var hr = el('tr');
    var corner = el('th');
    corner.appendChild(el('span', 'sr', 'How bad if wrong, and how sure'));
    hr.appendChild(corner);
    L.MAP_COLS.forEach(function (c) {
      var th = el('th', null, c[1]);
      th.scope = 'col';
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    t.appendChild(thead);
    var tb = el('tbody');
    L.MAP_ROWS.forEach(function (r) {
      var tr = el('tr');
      var th = el('th', null, r[1]);
      th.scope = 'row';
      tr.appendChild(th);
      L.MAP_COLS.forEach(function (c) {
        var nums = [];
        list.forEach(function (it, i) { if (it.impact === r[0] && it.sure === c[0]) nums.push(i + 1); });
        var td = el('td', L.band(L.IMPACT_N[r[0]] * L.UNSURE_N[c[0]]));
        if (nums.length) td.textContent = nums.join(', ');
        else td.appendChild(el('span', 'sr', 'none'));
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
  }

  function buildAssumption(a, index, isChecked) {
    var li = el('li', 'item ' + (isChecked ? 'checked' : 'band-' + L.band(L.risk(a))));
    var mark = isChecked ? (a.status === 'right' ? '\u2713' : '\u2717') : String(index + 1);
    var rank = el('div', 'rank', mark);
    if (isChecked) rank.setAttribute('aria-hidden', 'true');
    li.appendChild(rank);

    var main = el('div');
    main.appendChild(el('div', 'name', a.name));
    main.appendChild(el('span', 'badge', isChecked ? L.labelOf(L.A_STATUS, a.status) : L.BAND_LABEL[L.band(L.risk(a))]));
    var about = L.findById(state.items, a.itemId);
    if (about) main.appendChild(el('div', 'about', 'About: ' + L.itemName(about)));
    li.appendChild(main);

    var controls = el('div', 'controls');
    controls.appendChild(selectField('If you are wrong', 'impact', a.id, a.name, L.IMPACT, a.impact));
    controls.appendChild(selectField('How sure are you', 'sure', a.id, a.name, L.SURE, a.sure));
    controls.appendChild(selectField('Status', 'astatus', a.id, a.name, L.A_STATUS, a.status));
    li.appendChild(controls);

    var details = el('div', 'details');
    if (a.test) details.appendChild(line('Cheapest test', a.test));
    if (a.owner) details.appendChild(line('Who', a.owner));
    var due = !isChecked && L.assumptionDue(a);
    if (due) {
      var d = el('div');
      d.appendChild(el('span', due.overdue ? 'overdue' : null, due.text));
      details.appendChild(d);
    }
    if (details.childNodes.length) li.appendChild(details);

    var moves = el('div', 'moves');
    moves.appendChild(button('Edit details', 'aedit', a.id, a.name));
    moves.appendChild(button('Remove', 'aremove', a.id, a.name, 'remove'));
    li.appendChild(moves);
    return li;
  }

  function renderAssumptions(focus) {
    // filter menu
    var f = $('a-filter');
    f.textContent = '';
    [['all', 'All assumptions'], ['general', 'Not about one idea']].forEach(function (p) {
      var o = el('option', null, p[1]);
      o.value = p[0];
      f.appendChild(o);
    });
    state.items.forEach(function (it) {
      var o = el('option', null, 'About: ' + L.itemName(it));
      o.value = it.id;
      f.appendChild(o);
    });
    if (aFilter !== 'all' && aFilter !== 'general' && !L.findById(state.items, aFilter)) aFilter = 'all';
    f.value = aFilter;

    // form menus
    // The form follows the idea being viewed, unless the person has chosen something themselves or is editing.
    var keep = $('a-item').value;
    var want = (editingA || aItemTouched) ? keep : (L.findById(state.items, aFilter) ? aFilter : '');
    fillItemSelect($('a-item'), want, 'Not about one idea');

    var list = L.activeAssumptions(state, aFilter);
    var done = L.checkedAssumptions(state, aFilter);
    $('aSummary').textContent = L.assumptionSummary(state, aFilter);
    $('mapWrap').hidden = list.length === 0;
    renderMap(list);

    var ol = $('aList');
    ol.textContent = '';
    if (!state.assumptions.length) ol.appendChild(el('li', 'empty', 'Your board is empty. Add an assumption above, or load the example.'));
    list.forEach(function (a, i) { ol.appendChild(buildAssumption(a, i, false)); });

    $('aCheckedWrap').hidden = done.length === 0;
    var cl = $('aCheckedList');
    cl.textContent = '';
    done.forEach(function (a, i) { cl.appendChild(buildAssumption(a, i, true)); });
    $('aWrongNote').hidden = !done.some(function (a) { return a.status === 'wrong'; });

    var n = done.length;
    $('aNextCarry').textContent = n
      ? 'We will carry over what you checked (' + n + ') as the starting point for the reason.'
      : 'Nothing is checked yet. You can still go on and write the decision yourself.';
    focusTarget(focus);
  }

  function resetAssumptionForm() {
    editingA = null;
    aItemTouched = false;
    $('a-name').value = '';
    $('a-impact').value = 'big';
    $('a-sure').value = 'guess';
    $('a-test').value = '';
    $('a-owner').value = '';
    $('a-due').value = '';
    $('a-msg').textContent = '';
    $('a-formHeading').textContent = '1. What are you taking for granted?';
    $('a-submit').textContent = 'Add to the board';
    $('a-cancel').hidden = true;
  }

  function startEditAssumption(id) {
    var a = L.findById(state.assumptions, id);
    if (!a) return;
    editingA = id;
    $('a-name').value = a.name;
    fillItemSelect($('a-item'), a.itemId, 'Not about one idea');
    $('a-impact').value = a.impact;
    $('a-sure').value = a.sure;
    $('a-test').value = a.test;
    $('a-owner').value = a.owner;
    $('a-due').value = a.due;
    $('a-msg').textContent = '';
    $('a-formHeading').textContent = 'Edit this assumption';
    $('a-submit').textContent = 'Save changes';
    $('a-cancel').hidden = false;
    var form = $('assumptionForm');
    if (form.scrollIntoView) form.scrollIntoView({ block: 'center' });
    $('a-name').focus();
  }

  $('a-filter').addEventListener('change', function () {
    aFilter = $('a-filter').value;
    aItemTouched = false;
    render();
  });
  $('a-item').addEventListener('change', function () { aItemTouched = true; });

  $('assumptionForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('a-msg');
    msg.textContent = '';
    var name = $('a-name').value.trim();
    if (!name) { msg.textContent = 'Write the assumption first.'; $('a-name').focus(); return; }
    var due = $('a-due').value;
    if (due && !L.parseISO(due)) { msg.textContent = 'That date does not look right.'; $('a-due').focus(); return; }
    var rec = {
      itemId: $('a-item').value,
      name: name.slice(0, 140),
      impact: $('a-impact').value,
      sure: $('a-sure').value,
      test: $('a-test').value.trim().slice(0, 160),
      owner: $('a-owner').value.trim().slice(0, 60),
      due: due
    };
    if (editingA) {
      var a = L.findById(state.assumptions, editingA);
      var id = editingA;
      if (a) { for (var k in rec) a[k] = rec[k]; }
      resetAssumptionForm();
      save();
      render({ id: id, kind: 'aedit' });
      return;
    }
    if (state.assumptions.length >= L.LIMITS.assumptions) { msg.textContent = 'That is a lot of assumptions. Remove a few before adding more.'; return; }
    var cleaned = L.cleanState({ items: state.items, assumptions: [rec] }).assumptions[0];
    state.assumptions.push(cleaned);
    if (!L.inFilter(cleaned, aFilter)) aFilter = cleaned.itemId || 'general';
    resetAssumptionForm();
    save();
    render();
    $('a-name').focus();
  });

  $('a-cancel').addEventListener('click', function () {
    var id = editingA;
    resetAssumptionForm();
    if (id) render({ id: id, kind: 'aedit' });
  });

  function onAssumptionAction(e) {
    var t = e.target;
    var id = t.getAttribute && t.getAttribute('data-id');
    var kind = t.getAttribute && t.getAttribute('data-kind');
    var a = id && L.findById(state.assumptions, id);
    if (!a) return;
    if (e.type === 'change' && t.tagName === 'SELECT') {
      if (kind === 'impact' && L.validIn(L.IMPACT, t.value)) a.impact = t.value;
      else if (kind === 'sure' && L.validIn(L.SURE, t.value)) a.sure = t.value;
      else if (kind === 'astatus' && L.validIn(L.A_STATUS, t.value)) a.status = t.value;
      else return;
      save();
      render({ id: id, kind: kind });
    } else if (e.type === 'click' && t.tagName === 'BUTTON') {
      if (kind === 'aedit') startEditAssumption(id);
      else if (kind === 'aremove') {
        state.assumptions = state.assumptions.filter(function (x) { return x.id !== id; });
        if (editingA === id) resetAssumptionForm();
        save();
        render();
        $('a-name').focus();
      }
    }
  }
  ['aList', 'aCheckedList'].forEach(function (id) {
    $(id).addEventListener('change', onAssumptionAction);
    $(id).addEventListener('click', onAssumptionAction);
  });

  $('copyAssumptions').addEventListener('click', function () { T.copy(L.assumptionsText(state, aFilter), $('aStatus')); });

  $('toDecisions').addEventListener('click', function () {
    pendingDecisionItem = L.findById(state.items, aFilter) ? aFilter : '';
    go('decisions');
  });

  // =====================================================================
  // 4. DECISION LOG
  // =====================================================================
  function buildDecision(d) {
    var due = L.isDue(d);
    var li = el('li', 'item dec' + (due ? ' due' : '') + (d.status !== 'active' ? ' past' : ''));

    var top = el('div', 'top');
    top.appendChild(el('span', null, 'Decided ' + L.fmtDate(d.decidedOn)));
    if (due) top.appendChild(el('span', 'badge due', 'Due for a second look'));
    if (d.status !== 'active') top.appendChild(el('span', 'badge plain', L.D_STATUS_SHORT[d.status]));
    top.appendChild(el('span', 'badge plain', L.labelOf(L.UNDO, d.undo)));
    li.appendChild(top);

    li.appendChild(el('div', 'name', d.decision));

    var rows = el('div', 'rows');
    var about = L.findById(state.items, d.itemId);
    if (about) rows.appendChild(line('About', L.itemName(about)));
    rows.appendChild(d.why ? line('Why', d.why) : line('Why', 'No reason written down yet', true));
    if (d.considered) rows.appendChild(line('Also considered', d.considered));
    if (d.change) rows.appendChild(line('Would change my mind if', d.change));
    if (d.owner) rows.appendChild(line('Owner', d.owner));
    var info = L.reviewInfo(d);
    if (info) {
      var rv = el('div');
      rv.appendChild(el('span', info.due ? 'review-due' : (info.none ? 'v none' : 'review'), info.text));
      rows.appendChild(rv);
    }
    li.appendChild(rows);

    var controls = el('div', 'controls');
    controls.appendChild(selectField('Status', 'dstatus', d.id, d.decision, L.D_STATUS, d.status));
    li.appendChild(controls);

    var moves = el('div', 'moves');
    if (due) moves.appendChild(button('Still holds: look again in 3 months', 'holds', d.id, d.decision));
    moves.appendChild(button('Edit', 'dedit', d.id, d.decision));
    moves.appendChild(button('Copy', 'dcopy', d.id, d.decision));
    moves.appendChild(button('Remove', 'dremove', d.id, d.decision, 'remove'));
    li.appendChild(moves);
    return li;
  }

  function renderDecisions(focus) {
    var q = $('d-search').value;
    var g = L.decisionGroups(state, q);
    var total = state.decisions.length;
    fillItemSelect($('d-item'), undefined, 'Not about one idea'); // keeps whatever is selected

    $('dSummary').textContent = L.decisionSummary(state);
    $('searchWrap').hidden = total === 0;

    var dl = $('dueList');
    dl.textContent = '';
    g.due.forEach(function (d) { dl.appendChild(buildDecision(d)); });
    $('dueWrap').hidden = g.due.length === 0;

    var ol = $('dList');
    ol.textContent = '';
    g.rest.forEach(function (d) { ol.appendChild(buildDecision(d)); });
    if (!total) ol.appendChild(el('li', 'empty', 'Your log is empty. Record a decision above, or load the example.'));
    else if (!g.due.length && !g.rest.length) ol.appendChild(el('li', 'empty', 'No decisions match \u201c' + q.trim() + '\u201d.'));
    var rt = $('restTitle');
    rt.hidden = !g.rest.length;
    rt.textContent = g.due.length ? 'Everything else' : 'All decisions';

    applyPendingDecisionItem();
    focusTarget(focus);
  }

  // Coming from the Assumption Board: point the form at that idea and start the reason from what was checked.
  function applyPendingDecisionItem() {
    if (!pendingDecisionItem && pendingDecisionItem !== '') return;
    var pristine = !editingD && !$('d-decision').value.trim() && !$('d-why').value.trim();
    if (pristine && pendingDecisionItem) {
      $('d-item').value = pendingDecisionItem;
      $('d-why').value = L.whyFromAssumptions(state, pendingDecisionItem);
    }
    pendingDecisionItem = '';
  }

  $('d-item').addEventListener('change', function () {
    if (editingD || $('d-why').value.trim()) return;
    $('d-why').value = L.whyFromAssumptions(state, $('d-item').value);
  });

  function resetDecisionForm() {
    editingD = null;
    $('d-decision').value = '';
    $('d-why').value = '';
    $('d-considered').value = '';
    $('d-change').value = '';
    $('d-owner').value = '';
    $('d-decidedOn').value = L.today();
    $('d-undo').value = 'easy';
    $('d-review').value = '';
    $('d-item').value = '';
    $('d-msg').textContent = '';
    $('d-formHeading').textContent = '1. What did you decide?';
    $('d-submit').textContent = 'Save decision';
    $('d-cancel').hidden = true;
  }

  function startEditDecision(id) {
    var d = L.findById(state.decisions, id);
    if (!d) return;
    editingD = id;
    $('d-decision').value = d.decision;
    fillItemSelect($('d-item'), d.itemId, 'Not about one idea');
    $('d-why').value = d.why;
    $('d-considered').value = d.considered;
    $('d-change').value = d.change;
    $('d-owner').value = d.owner;
    $('d-decidedOn').value = d.decidedOn;
    $('d-undo').value = d.undo;
    $('d-review').value = d.review;
    $('d-msg').textContent = '';
    $('d-formHeading').textContent = 'Edit this decision';
    $('d-submit').textContent = 'Save changes';
    $('d-cancel').hidden = false;
    var form = $('decisionForm');
    if (form.scrollIntoView) form.scrollIntoView({ block: 'center' });
    $('d-decision').focus();
  }

  document.querySelectorAll('.chip[data-months]').forEach(function (b) {
    b.addEventListener('click', function () {
      var base = L.parseISO($('d-decidedOn').value) ? $('d-decidedOn').value : L.today();
      $('d-review').value = L.addMonths(base, parseInt(b.getAttribute('data-months'), 10));
    });
  });

  $('decisionForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('d-msg');
    msg.textContent = '';
    var decision = $('d-decision').value.trim();
    if (!decision) { msg.textContent = 'Write the decision first.'; $('d-decision').focus(); return; }
    var decidedOn = L.parseISO($('d-decidedOn').value) ? $('d-decidedOn').value : L.today();
    var review = L.parseISO($('d-review').value) ? $('d-review').value : '';
    if (review && review < decidedOn) { msg.textContent = 'The second look should be on or after the date you decided.'; $('d-review').focus(); return; }
    var rec = {
      itemId: $('d-item').value,
      decision: decision.slice(0, 160),
      why: $('d-why').value.trim().slice(0, 400),
      considered: $('d-considered').value.trim().slice(0, 300),
      change: $('d-change').value.trim().slice(0, 200),
      owner: $('d-owner').value.trim().slice(0, 60),
      decidedOn: decidedOn,
      undo: L.validIn(L.UNDO, $('d-undo').value) ? $('d-undo').value : 'costly',
      review: review
    };
    if (editingD) {
      var d = L.findById(state.decisions, editingD);
      var id = editingD;
      if (d) { for (var k in rec) d[k] = rec[k]; }
      resetDecisionForm();
      save();
      render({ id: id, kind: 'dedit' });
      return;
    }
    if (state.decisions.length >= L.LIMITS.decisions) { msg.textContent = 'That is a lot of decisions. Remove a few before adding more.'; return; }
    state.decisions.push(L.cleanState({ items: state.items, decisions: [rec] }).decisions[0]);
    resetDecisionForm();
    save();
    render();
    $('d-decision').focus();
  });

  $('d-cancel').addEventListener('click', function () {
    var id = editingD;
    resetDecisionForm();
    if (id) render({ id: id, kind: 'dedit' });
  });
  $('d-search').addEventListener('input', function () { render(); });
  $('copyAllDecisions').addEventListener('click', function () { T.copy(L.allDecisionsText(state), $('dStatus')); });

  function onDecisionAction(e) {
    var t = e.target;
    var id = t.getAttribute && t.getAttribute('data-id');
    var kind = t.getAttribute && t.getAttribute('data-kind');
    var d = id && L.findById(state.decisions, id);
    if (!d) return;
    if (e.type === 'change' && t.tagName === 'SELECT' && kind === 'dstatus') {
      if (!L.validIn(L.D_STATUS, t.value)) return;
      d.status = t.value;
      save();
      render({ id: id, kind: 'dstatus' });
    } else if (e.type === 'click' && t.tagName === 'BUTTON') {
      if (kind === 'dedit') startEditDecision(id);
      else if (kind === 'dcopy') T.copy(L.decisionText(state, d), $('dStatus'));
      else if (kind === 'holds') {
        d.review = L.addMonths(L.today(), 3);
        save();
        render({ id: id, kind: 'dedit' });
      } else if (kind === 'dremove') {
        if (!window.confirm('Remove this decision from the log?')) return;
        state.decisions = state.decisions.filter(function (x) { return x.id !== id; });
        if (editingD === id) resetDecisionForm();
        save();
        render();
        $('d-decision').focus();
      }
    }
  }
  ['dueList', 'dList'].forEach(function (id) {
    $(id).addEventListener('change', onDecisionAction);
    $(id).addEventListener('click', onDecisionAction);
  });

  $('startNew').addEventListener('click', function () {
    if (!newRequest()) { T.say($('dStatus'), 'That is a lot of requests. Delete a few before adding more.', false); return; }
    go('brief');
    $('b-request').focus();
  });

  // =====================================================================
  // Your data, the example banner, and keeping tabs in sync
  // =====================================================================
  function hasData() { return state.items.length || state.assumptions.length || state.decisions.length || state.projects.length; }
  function replaceState(next) {
    state = next;
    $('d-search').value = '';
    resetView();
    resetAssumptionForm();
    resetDecisionForm();
    save();
    render();
  }

  $('clearExample').addEventListener('click', function () {
    function fingerprint(st) {
      var c = JSON.parse(JSON.stringify(st));
      c.assumptions.forEach(function (a) { delete a.id; });
      c.decisions.forEach(function (d) { delete d.id; });
      return JSON.stringify(c);
    }
    var mine = state.items.length + state.assumptions.length + state.decisions.length + state.projects.length;
    var untouched = fingerprint(state) === fingerprint(L.exampleState());
    if (mine && !untouched && !window.confirm('This removes the example and anything you have added or changed since. Continue?')) return;
    replaceState(L.emptyState());
    go('brief');
  });
  $('keepExample').addEventListener('click', function () {
    state.example = false;
    save();
    renderShell();
  });

  $('exportData').addEventListener('click', function () {
    T.download('program-ops-toolkit-' + L.today() + '.json', JSON.stringify(state, null, 2), 'application/json');
    T.say($('dataStatus'), 'Exported. Keep the file somewhere safe.', true);
  });
  $('importData').addEventListener('click', function () { $('importFile').click(); });
  $('importFile').addEventListener('change', function () {
    var file = $('importFile').files && $('importFile').files[0];
    $('importFile').value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var raw;
      try { raw = JSON.parse(String(reader.result)); } catch (e) { raw = null; }
      var looksRight = raw && typeof raw === 'object' && (Array.isArray(raw.items) || Array.isArray(raw.assumptions) || Array.isArray(raw.decisions) || Array.isArray(raw.projects));
      if (!looksRight) { T.say($('dataStatus'), 'That file does not look like a Decision Flow export.', false); return; }
      var next = L.cleanState(raw);
      next.example = false;
      if (hasData() && !window.confirm('Replace what is here with the contents of this file?')) return;
      replaceState(next);
      function count(a) { return Array.isArray(a) ? a.length : 0; }
      var left = 0;
      ['items', 'assumptions', 'decisions', 'projects', 'milestones', 'tasks', 'raid', 'updates'].forEach(function (k) { left += count(raw[k]) - next[k].length; });
      T.say($('dataStatus'), 'Imported ' + next.items.length + ' ' + plural(next.items.length, 'request', 'requests') + ', ' +
        next.assumptions.length + ' ' + plural(next.assumptions.length, 'assumption', 'assumptions') + ', ' +
        next.decisions.length + ' ' + plural(next.decisions.length, 'decision', 'decisions') + ', ' +
        next.projects.length + ' ' + plural(next.projects.length, 'project', 'projects') + ' and ' +
        next.tasks.length + ' ' + plural(next.tasks.length, 'task', 'tasks') + '.' +
        (left > 0 ? ' ' + left + ' ' + plural(left, 'entry was', 'entries were') + ' left out because ' + plural(left, 'it was', 'they were') + ' over the limit or not valid.' : ''), left <= 0);
    };
    reader.onerror = function () { T.say($('dataStatus'), 'Could not read that file.', false); };
    reader.readAsText(file);
  });
  $('loadExample').addEventListener('click', function () {
    if (hasData() && !window.confirm('Replace what is here with the example?')) return;
    replaceState(L.exampleState());
    go('brief');
  });
  $('clearAll').addEventListener('click', function () {
    if (hasData() && !window.confirm('Remove everything: requests, assumptions, decisions and projects?')) return;
    replaceState(L.emptyState());
    T.say($('dataStatus'), 'Cleared.', true);
  });

  // Another tab changed the data: pick it up.
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    if (e.newValue === null) state = L.emptyState();
    else { try { state = L.cleanState(JSON.parse(e.newValue)); } catch (err) { return; } }
    formFor = null;
    if (editingA && !L.findById(state.assumptions, editingA)) resetAssumptionForm();
    if (editingD && !L.findById(state.decisions, editingD)) resetDecisionForm();
    D.sync();
    render();
  });

  window.addEventListener('hashchange', function () {
    stage = stageFromHash();
    render();
    arrive();
  });

  // ---------- start ----------
  D = window.FlowDelivery({
    L: L, T: T, $: $, el: el,
    button: button, selectField: selectField, line: line, fillSelect: fillSelect, focusTarget: focusTarget,
    getState: function () { return state; },
    save: save,
    render: function (focus) { render(focus); },
    go: go,
    stage: function () { return stage; }
  });
  fillSelect($('b-evidence'), [['', 'Choose one']].concat(L.EVIDENCE), '');
  fillSelect($('b-reach'), [['', 'Choose one']].concat(L.REACH), '');
  fillSelect($('b-pain'), [['', 'Choose one']].concat(L.PAIN), '');
  fillSelect($('b-timing'), [['', 'Choose one']].concat(L.TIMING), '');
  fillSelect($('c-value'), L.VALUES, 3);
  fillSelect($('a-impact'), L.IMPACT, 'big');
  fillSelect($('a-sure'), L.SURE, 'guess');
  fillSelect($('d-undo'), L.UNDO, 'easy');

  load();
  stage = stageFromHash();
  resetAssumptionForm();
  resetDecisionForm();
  render();

  // Exposed only so the app can be driven from a test script.
  window.__flow = {
    getState: function () { return state; },
    go: go,
    stage: function () { return stage; }
  };
})();
