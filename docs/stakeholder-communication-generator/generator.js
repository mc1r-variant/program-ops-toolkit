/* Stakeholder Communication Generator: the page. Logic lives in plan.js. */
(function () {
  'use strict';

  var P = window.CommPlan;
  var T = window.Toolkit;
  var $ = T.$;
  var el = T.el;
  var KEY = 'program-ops-toolkit:comm-plan';
  var FIELDS = ['name', 'type', 'phase', 'duration', 'impact', 'frequency'];
  var plan = null;

  var EXAMPLE = {
    name: 'CRM migration', type: 'System Migration', phase: 'Implementation/Go-live', duration: '3-6 months',
    impact: 'high', frequency: 'weekly', groups: ['exec', 'team', 'users', 'support']
  };

  function fill(sel, options, placeholder, pairs) {
    sel.textContent = '';
    var p = el('option', null, placeholder);
    p.value = '';
    sel.appendChild(p);
    options.forEach(function (o) {
      var value = pairs ? o[0] : o;
      var op = el('option', null, pairs ? o[1] : o);
      op.value = value;
      sel.appendChild(op);
    });
  }

  function readForm() {
    var data = {};
    FIELDS.forEach(function (f) { data[f] = $(f).value; });
    data.groups = Array.prototype.slice.call(document.querySelectorAll('#groups input:checked')).map(function (c) { return c.value; });
    return data;
  }

  function writeForm(data) {
    FIELDS.forEach(function (f) { $(f).value = data[f] || ''; });
    document.querySelectorAll('#groups input').forEach(function (c) { c.checked = (data.groups || []).indexOf(c.value) > -1; });
  }

  function remember() { T.storage.set(KEY, JSON.stringify({ form: readForm(), repo: $('repo').value })); }

  function showErrors(errors) {
    FIELDS.concat(['groups']).forEach(function (f) { $('err-' + f).textContent = errors[f] || ''; });
    var first = FIELDS.concat(['groups']).filter(function (f) { return errors[f]; })[0];
    if (first) {
      var target = first === 'groups' ? document.querySelector('#groups input') : $(first);
      if (target) target.focus();
    }
  }

  // ---------- rendering (all text goes in as text, never as HTML) ----------
  function renderOverview(p) {
    var box = $('overview');
    box.textContent = '';
    box.appendChild(el('h3', null, p.project.name));
    var dl = el('dl');
    [['Type', p.project.type], ['Phase', p.project.phase], ['Duration', p.project.duration], ['Impact', p.project.impact], ['Baseline cadence', p.project.baseline]].forEach(function (r) {
      dl.appendChild(el('dt', null, r[0]));
      dl.appendChild(el('dd', null, r[1]));
    });
    box.appendChild(dl);
    var focus = el('p', 'focus');
    focus.appendChild(el('strong', null, 'Focus for this phase: '));
    focus.appendChild(document.createTextNode(p.phaseFocus));
    box.appendChild(focus);
  }

  function renderMatrix(p) {
    var t = $('matrix');
    t.textContent = '';
    t.appendChild(el('caption', 'sr', 'How each stakeholder group should be engaged'));
    var hr = el('tr');
    ['Group', 'Engagement', 'Detail level', 'Cadence', 'Primary concerns'].forEach(function (h) {
      var th = el('th', null, h);
      th.scope = 'col';
      hr.appendChild(th);
    });
    var head = el('thead');
    head.appendChild(hr);
    t.appendChild(head);
    var body = el('tbody');
    p.matrix.forEach(function (r) {
      var tr = el('tr');
      var th = el('th', null, r.group);
      th.scope = 'row';
      tr.appendChild(th);
      var eng = el('td');
      eng.appendChild(el('span', 'pill ' + r.engagement.toLowerCase(), r.engagement));
      tr.appendChild(eng);
      tr.appendChild(el('td', null, r.detail));
      tr.appendChild(el('td', null, r.cadence));
      tr.appendChild(el('td', null, r.concerns.join(', ')));
      body.appendChild(tr);
    });
    t.appendChild(body);
  }

  function renderTemplates(p) {
    var box = $('templates');
    box.textContent = '';
    p.templates.forEach(function (tpl) {
      var wrap = el('div', 'tpl');
      var head = el('div', 'tpl-head');
      head.appendChild(el('h4', null, tpl.title));
      head.appendChild(el('p', null, 'Subject: ' + tpl.subject));
      if (tpl.forGroups.length) head.appendChild(el('p', null, 'For: ' + tpl.forGroups.join(', ')));
      wrap.appendChild(head);
      wrap.appendChild(el('pre', null, tpl.body));
      var foot = el('div', 'tpl-foot');
      var b = el('button', 'btn-quiet', 'Copy this template');
      b.type = 'button';
      b.addEventListener('click', function () { T.copy('Subject: ' + tpl.subject + '\n\n' + tpl.body, $('exportStatus')); });
      foot.appendChild(b);
      wrap.appendChild(foot);
      box.appendChild(wrap);
    });
  }

  function renderEscalation(p) {
    var box = $('escalation');
    box.textContent = '';
    p.escalation.forEach(function (l) {
      var d = el('div', 'level');
      var h = el('h4', null, l.level + ' ');
      h.appendChild(el('span', 'when', '(' + l.timeframe + ')'));
      d.appendChild(h);
      [['Issues', l.issues], ['Contacts', l.contacts]].forEach(function (r) {
        var para = el('p');
        para.appendChild(el('span', 'k', r[0] + ': '));
        para.appendChild(document.createTextNode(r[1].join(', ')));
        d.appendChild(para);
      });
      box.appendChild(d);
    });
  }

  function renderMetrics(p) {
    var box = $('metrics');
    box.textContent = '';
    [['Communication', p.metrics.communication], ['Project', p.metrics.project]].forEach(function (col) {
      var d = el('div');
      d.appendChild(el('h4', null, col[0]));
      var ul = el('ul');
      col[1].forEach(function (m) { ul.appendChild(el('li', null, m)); });
      d.appendChild(ul);
      box.appendChild(d);
    });
  }

  function show(p) {
    plan = p;
    renderOverview(p);
    renderMatrix(p);
    renderTemplates(p);
    renderEscalation(p);
    renderMetrics(p);
    $('results').hidden = false;
    T.say($('exportStatus'), '', true);
    T.say($('issueMsg'), '', true);
    $('resTitle').focus();
    if ($('resTitle').scrollIntoView) $('resTitle').scrollIntoView({ block: 'start' });
  }

  // ---------- events ----------
  $('planForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var built = P.buildPlan(readForm());
    showErrors(built.ok ? {} : built.errors);
    if (!built.ok) return;
    remember();
    show(built);
  });

  $('loadExample').addEventListener('click', function () {
    writeForm(EXAMPLE);
    showErrors({});
    remember();
    show(P.buildPlan(EXAMPLE));
  });

  $('reset').addEventListener('click', function () {
    writeForm({});
    showErrors({});
    plan = null;
    $('results').hidden = true;
    T.storage.remove(KEY);
    $('name').focus();
  });

  $('copyPlan').addEventListener('click', function () { if (plan) T.copy(P.toMarkdown(plan), $('exportStatus')); });
  $('downloadPlan').addEventListener('click', function () {
    if (!plan) return;
    T.download(P.slug(plan.project.name), P.toMarkdown(plan), 'text/markdown');
    T.say($('exportStatus'), 'Downloaded.', true);
  });

  $('openIssue').addEventListener('click', function () {
    var msg = $('issueMsg');
    if (!plan) return;
    var link = P.issueUrl(plan, $('repo').value);
    if (!link) { T.say(msg, 'Enter a repository as owner/repo, for example your-org/your-repo.', false); $('repo').focus(); return; }
    remember();
    var a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    T.say(msg, link.shortened ? 'Opened with the matrix only, because the full plan is too long for a link. Download the .md and attach it.' : 'Opened in a new tab. Review it there before you submit.', true);
  });

  // Clear an error while the person is fixing it ('input'), never on blur: removing a line of text
  // between mousedown and mouseup shifts the page and swallows the click.
  $('groups').addEventListener('change', function () { $('err-groups').textContent = ''; });
  FIELDS.forEach(function (f) {
    ['input', 'change'].forEach(function (evt) { $(f).addEventListener(evt, function () { $('err-' + f).textContent = ''; }); });
  });

  // ---------- start ----------
  fill($('type'), P.TYPES, 'Choose one');
  fill($('phase'), P.PHASES, 'Choose one');
  fill($('duration'), P.DURATIONS, 'Choose one');
  fill($('impact'), P.IMPACTS, 'Choose one', true);
  fill($('frequency'), P.FREQUENCIES, 'Choose one', true);
  P.GROUPS.forEach(function (g) {
    var l = el('label', 'check');
    var c = el('input');
    c.type = 'checkbox';
    c.value = g.key;
    l.appendChild(c);
    l.appendChild(el('span', null, g.label));
    $('groups').appendChild(l);
  });
  $('frequency').value = 'weekly';

  var saved = null;
  try { saved = JSON.parse(T.storage.get(KEY) || 'null'); } catch (e) { saved = null; }
  if (saved && saved.form) writeForm(saved.form);
  if (saved && typeof saved.repo === 'string') $('repo').value = saved.repo.slice(0, 100);
})();
