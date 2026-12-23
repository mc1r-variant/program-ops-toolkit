/*
 * From Intake to Delivery: the delivery stages (Project Plan, Task Board, Risks & Issues, Status Report).
 * flow.js hands this file its helpers and a way to reach the shared state. The rules live in logic.js.
 */
(function () {
  'use strict';

  window.FlowDelivery = function (ctx) {
    var L = ctx.L;
    var T = ctx.T;
    var $ = ctx.$;
    var el = ctx.el;
    var plural = L.plural;
    var button = ctx.button;
    var selectField = ctx.selectField;
    var line = ctx.line;
    var fillSelect = ctx.fillSelect;
    var STAGES = ['plan', 'track', 'risks', 'status'];

    function S() { return ctx.getState(); }

    var activeProject = null;
    var projectMode = '';                  // '' (just looking) | 'new' | 'edit'
    var editing = { m: null, t: null, r: null };
    var tFilter = { owner: '', milestone: '' };
    var rFilter = '';
    var draftFor = null;                   // which project the status form was drafted for
    var draftDirty = false;                // has the person typed in the status form since?

    // ---------- the project in view ----------
    function current() {
      var st = S();
      var p = L.findById(st.projects, activeProject);
      if (!p) {
        p = st.projects.filter(function (x) { return x.status !== 'done' && x.status !== 'cancelled'; })[0] || st.projects[0] || null;
        activeProject = p ? p.id : null;
      }
      return p;
    }

    function resetForms() {
      resetProjectForm();
      resetMilestoneForm();
      resetTaskForm();
      resetRaidForm();
    }
    function switchProject(id) {
      activeProject = id;
      projectMode = '';
      tFilter = { owner: '', milestone: '' };
      rFilter = '';
      draftFor = null;
      resetForms();
      ctx.render();
    }
    // Back to a clean slate (new data was loaded or cleared).
    function reset() {
      activeProject = null;
      projectMode = '';
      tFilter = { owner: '', milestone: '' };
      rFilter = '';
      draftFor = null;
      resetForms();
    }
    // Another tab changed the data: forget anything being edited that no longer exists.
    function sync() {
      var st = S();
      if (editing.m && !L.findById(st.milestones, editing.m)) resetMilestoneForm();
      if (editing.t && !L.findById(st.tasks, editing.t)) resetTaskForm();
      if (editing.r && !L.findById(st.raid, editing.r)) resetRaidForm();
      if (projectMode === 'edit' && !L.findById(st.projects, activeProject)) projectMode = '';
      draftFor = null;
    }

    function ragBadge(rag) {
      return el('span', 'badge rag rag-' + rag, L.labelOf(L.RAG, rag));
    }
    function bar(pct, label) {
      var b = el('div', 'bar');
      b.setAttribute('role', 'progressbar');
      b.setAttribute('aria-valuemin', '0');
      b.setAttribute('aria-valuemax', '100');
      b.setAttribute('aria-valuenow', String(pct));
      b.setAttribute('aria-label', label);
      var fill = el('span');
      fill.style.width = pct + '%';
      b.appendChild(fill);
      return b;
    }
    function dueLine(info) {
      var d = el('div');
      d.appendChild(el('span', info.overdue ? 'review-due' : 'review', info.text));
      return d;
    }

    // =====================================================================
    // shell: the project picker above the delivery stages
    // =====================================================================
    function shell(stage) {
      var st = S();
      var show = STAGES.indexOf(stage) > -1 && st.projects.length > 0;
      $('projbar').hidden = !show;
      if (!show) return;
      var p = current();
      var sel = $('proj');
      sel.textContent = '';
      st.projects.forEach(function (pr) {
        var o = el('option', null, pr.name);
        o.value = pr.id;
        sel.appendChild(o);
      });
      sel.value = p.id;
    }
    $('proj').addEventListener('change', function () { switchProject($('proj').value); });
    $('newProject').addEventListener('click', function () { startNewProject(''); });

    function render(stage, focus) {
      if (stage === 'plan') renderPlan();
      else if (stage === 'track') renderTrack();
      else if (stage === 'risks') renderRisks();
      else if (stage === 'status') renderStatus();
      ctx.focusTarget(focus);
    }

    // =====================================================================
    // 5. PROJECT PLAN
    // =====================================================================
    function requestOptions(selected, exceptProject) {
      var st = S();
      var sel = $('pr-item');
      var keep = selected !== undefined ? selected : sel.value;
      var taken = {};
      st.projects.forEach(function (p) { if (p.itemId && p.id !== exceptProject) taken[p.itemId] = true; });
      var made = {};
      L.madeTheCut(st).forEach(function (it) { made[it.id] = true; });
      sel.textContent = '';
      var none = el('option', null, 'Not from a request');
      none.value = '';
      sel.appendChild(none);
      function group(label, list) {
        if (!list.length) return;
        var g = el('optgroup');
        g.label = label;
        list.forEach(function (it) {
          var o = el('option', null, L.itemName(it));
          o.value = it.id;
          g.appendChild(o);
        });
        sel.appendChild(g);
      }
      var free = st.items.filter(function (it) { return !taken[it.id]; });
      group('Made the cut', free.filter(function (it) { return made[it.id]; }));
      group('Other requests and ideas', free.filter(function (it) { return !made[it.id]; }));
      sel.value = L.findById(free, keep) ? keep : '';
    }

    function fillProjectForm(f, exceptProject) {
      requestOptions(f.itemId, exceptProject);
      $('pr-name').value = f.name;
      $('pr-goal').value = f.goal;
      $('pr-owner').value = f.owner;
      $('pr-sponsor').value = f.sponsor;
      $('pr-start').value = f.start;
      $('pr-end').value = f.end;
      $('pr-status').value = f.status;
    }
    function resetProjectForm() {
      $('pr-msg').textContent = '';
      $('pr-formHeading').textContent = 'New project';
      $('pr-submit').textContent = 'Create project';
      fillProjectForm(L.newProjectFields(S(), ''));
    }
    function startNewProject(itemId) {
      projectMode = 'new';
      resetProjectForm();
      fillProjectForm(L.newProjectFields(S(), itemId));
      ctx.go('plan');
      if (ctx.stage() === 'plan') $('pr-name').focus();
    }
    function startEditProject() {
      var p = current();
      if (!p) return;
      projectMode = 'edit';
      fillProjectForm(p, p.id);
      $('pr-msg').textContent = '';
      $('pr-formHeading').textContent = 'Edit this project';
      $('pr-submit').textContent = 'Save changes';
      $('pr-cancel').hidden = false;
      ctx.render();
      $('pr-name').focus();
    }

    // Picking a request fills in whatever is still empty, so nothing is typed twice.
    $('pr-item').addEventListener('change', function () {
      if (projectMode !== 'new') return;
      var f = L.newProjectFields(S(), $('pr-item').value);
      if (!$('pr-name').value.trim()) $('pr-name').value = f.name;
      if (!$('pr-goal').value.trim()) $('pr-goal').value = f.goal;
      if (!$('pr-sponsor').value.trim()) $('pr-sponsor').value = f.sponsor;
      if (!$('pr-end').value && f.end) $('pr-end').value = f.end;
    });

    $('projectForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var st = S();
      var msg = $('pr-msg');
      msg.textContent = '';
      var rec = {
        itemId: $('pr-item').value,
        name: $('pr-name').value.trim().slice(0, 120),
        goal: $('pr-goal').value.trim().slice(0, 300),
        owner: $('pr-owner').value.trim().slice(0, 60),
        sponsor: $('pr-sponsor').value.trim().slice(0, 60),
        start: L.parseISO($('pr-start').value) ? $('pr-start').value : '',
        end: L.parseISO($('pr-end').value) ? $('pr-end').value : '',
        status: $('pr-status').value
      };
      if (!rec.name) { msg.textContent = 'Give the project a name first.'; $('pr-name').focus(); return; }
      if (rec.start && rec.end && rec.end < rec.start) { msg.textContent = 'The finish date should be on or after the start date.'; $('pr-end').focus(); return; }
      if (projectMode === 'edit') {
        var p = current();
        if (p) L.updateRecord(st, 'projects', p, rec);
        projectMode = '';
        resetProjectForm();
        ctx.save();
        ctx.render();
        var ed = document.querySelector('#projectCard [data-kind="pedit"]');
        if (ed) ed.focus();
        return;
      }
      if (st.projects.length >= L.LIMITS.projects) { msg.textContent = 'That is a lot of projects. Remove one before adding another.'; return; }
      var made = L.makeRecord(st, 'projects', rec);
      st.projects.push(made);
      activeProject = made.id;
      projectMode = '';
      tFilter = { owner: '', milestone: '' };
      rFilter = '';
      draftFor = null;
      resetForms();
      ctx.save();
      ctx.render();
      $('h-plan').focus({ preventScroll: true });
    });
    $('pr-cancel').addEventListener('click', function () {
      projectMode = '';
      resetProjectForm();
      ctx.render();
    });

    function renderPlan() {
      var st = S();
      var p = current();
      var mode = p ? projectMode : 'new';
      var forming = mode === 'new' || mode === 'edit';

      var ready = L.readyToStart(st);
      $('planStart').hidden = !ready.length || mode === 'edit';
      var rl = $('readyList');
      rl.textContent = '';
      ready.forEach(function (it) {
        var li = el('li', 'intake-row');
        li.appendChild(el('div', 'name', L.itemName(it)));
        li.appendChild(el('div', 'about', L.labelOf(L.VALUES, it.cut.value) + ', ' + L.fmtNum(it.cut.days || 0) + ' ' + plural(it.cut.days || 0, 'day', 'days') + ' of work'));
        li.appendChild(button('Start a project', 'pstart', it.id, L.itemName(it), 'small btn-quiet'));
        rl.appendChild(li);
      });

      $('projectFormPanel').hidden = !forming;
      $('pr-cancel').hidden = !st.projects.length; // with no projects there is nothing to go back to
      if (forming) requestOptions(undefined, mode === 'edit' && p ? p.id : undefined);
      $('planBody').hidden = forming || !p;
      if (forming || !p) return;

      buildCard(p);
      var ms = L.milestonesFor(st, p.id);
      renderTimeline(p, ms);
      var ml = $('msList');
      ml.textContent = '';
      ms.forEach(function (m, i) { ml.appendChild(buildMilestone(m, i)); });
      if (!ms.length) ml.appendChild(el('li', 'empty', 'No milestones yet. Add the first point you can say yes or no to.'));
      renderContext(p);
    }

    $('readyList').addEventListener('click', function (e) {
      var t = e.target;
      if (t.getAttribute && t.getAttribute('data-kind') === 'pstart') startNewProject(t.getAttribute('data-id'));
    });
    $('toPlan') && $('toPlan').addEventListener('click', function () {
      var st = S();
      var ready = L.readyToStart(st)[0];
      if (!st.projects.length && ready) { startNewProject(ready.id); return; }
      ctx.go('plan');
    });

    function buildCard(p) {
      var st = S();
      var c = $('projectCard');
      c.textContent = '';
      var head = el('div', 'panel-head');
      head.appendChild(el('h3', null, p.name));
      var badges = el('div', 'badges');
      badges.appendChild(el('span', 'badge plain', L.labelOf(L.P_STATUS, p.status)));
      var sug = L.suggestRag(st, p.id);
      var rb = ragBadge(sug.rag);
      rb.title = sug.reasons.length ? sug.reasons.join('. ') : 'Nothing is overdue, blocked or high priority.';
      badges.appendChild(rb);
      head.appendChild(badges);
      c.appendChild(head);

      var prog = L.projectProgress(st, p.id);
      c.appendChild(bar(prog.pct, 'Tasks done'));
      c.appendChild(el('p', 'bar-note', L.progressLine(st, p.id)));

      var rows = el('div', 'rows');
      rows.appendChild(p.goal ? line('Done when', p.goal) : line('Done when', 'No goal written down yet', true));
      if (p.owner) rows.appendChild(line('Runs it', p.owner));
      if (p.sponsor) rows.appendChild(line('Asked for by', p.sponsor));
      if (p.start || p.end) rows.appendChild(line('Dates', (p.start ? L.fmtDate(p.start) : 'No start') + ' to ' + (p.end ? L.fmtDate(p.end) : 'no finish date')));
      c.appendChild(rows);

      var moves = el('div', 'moves');
      moves.appendChild(button('Edit', 'pedit', p.id, p.name));
      moves.appendChild(button('Remove project', 'pdel', p.id, p.name, 'remove'));
      c.appendChild(moves);
    }
    $('projectCard').addEventListener('click', function (e) {
      var t = e.target;
      var kind = t.getAttribute && t.getAttribute('data-kind');
      var st = S();
      var p = current();
      if (!p) return;
      if (kind === 'pedit') startEditProject();
      else if (kind === 'pdel') {
        var n = st.tasks.filter(function (x) { return x.projectId === p.id; }).length;
        var msg = 'Remove \u201c' + p.name + '\u201d' + (n ? ', its ' + n + ' ' + plural(n, 'task', 'tasks') + ',' : '') + ' and all its milestones, risks and updates? This cannot be undone.';
        if (!window.confirm(msg)) return;
        L.removeProject(st, p.id);
        activeProject = null;
        projectMode = '';
        resetForms();
        ctx.save();
        ctx.render();
        $('h-plan').focus({ preventScroll: true });
      }
    });

    // ---------- milestones ----------
    function buildMilestone(m, i) {
      var st = S();
      var late = L.isLateMilestone(m);
      var li = el('li', 'item ms' + (m.doneOn ? ' checked' : '') + (late ? ' due' : ''));
      li.appendChild(el('div', 'rank', String(i + 1)));
      var body = el('div');
      body.appendChild(el('div', 'name', m.name));
      var info = m.doneOn ? { text: 'Done ' + L.fmtDate(m.doneOn), overdue: false } : L.dueInfo(m.due, false);
      body.appendChild(dueLine(info));
      var mp = L.milestoneProgress(st, m);
      if (mp.total) {
        body.appendChild(bar(mp.pct, 'Tasks done for ' + m.name));
        body.appendChild(el('p', 'bar-note', mp.done + ' of ' + mp.total + ' ' + plural(mp.total, 'task', 'tasks') + ' done'));
      } else {
        body.appendChild(el('p', 'bar-note', 'No tasks yet'));
      }
      li.appendChild(body);
      var moves = el('div', 'moves');
      moves.appendChild(button(m.doneOn ? 'Reopen' : 'Mark done', 'mdone', m.id, m.name));
      moves.appendChild(button('Edit', 'medit', m.id, m.name));
      moves.appendChild(button('Remove', 'mdel', m.id, m.name, 'remove'));
      li.appendChild(moves);
      return li;
    }

    function renderTimeline(p, ms) {
      var box = $('timeline');
      box.textContent = '';
      var dated = ms.filter(function (m) { return m.due; });
      if (!dated.length) { box.hidden = true; return; }
      box.hidden = false;
      var dates = [L.today()].concat(dated.map(function (m) { return m.due; }));
      if (p.start) dates.push(p.start);
      if (p.end) dates.push(p.end);
      dates.sort();
      var min = dates[0];
      var max = dates[dates.length - 1];
      var base = L.daysFromToday(min);
      var span = Math.max(1, L.daysFromToday(max) - base);
      function pos(d) { return Math.min(97, Math.max(3, (L.daysFromToday(d) - base) / span * 100)); }

      var track = el('div', 'tl-track');
      var today = el('div', 'tl-today');
      today.style.left = pos(L.today()) + '%';
      today.appendChild(el('span', null, 'Today'));
      track.appendChild(today);
      ms.forEach(function (m, i) {
        if (!m.due) return;
        var tick = el('span', 'tl-tick' + (m.doneOn ? ' done' : (L.isLateMilestone(m) ? ' late' : '')), String(i + 1));
        tick.style.left = pos(m.due) + '%';
        track.appendChild(tick);
      });
      box.appendChild(track);
      var ends = el('div', 'tl-ends');
      ends.appendChild(el('span', null, L.fmtDate(min)));
      ends.appendChild(el('span', null, L.fmtDate(max)));
      box.appendChild(ends);
    }

    function resetMilestoneForm() {
      editing.m = null;
      $('ms-name').value = '';
      $('ms-due').value = '';
      $('ms-msg').textContent = '';
      $('ms-submit').textContent = 'Add milestone';
      $('ms-cancel').hidden = true;
    }
    $('milestoneForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var st = S();
      var p = current();
      var msg = $('ms-msg');
      msg.textContent = '';
      if (!p) return;
      var name = $('ms-name').value.trim();
      if (!name) { msg.textContent = 'Name the milestone first.'; $('ms-name').focus(); return; }
      var rec = { projectId: p.id, name: name.slice(0, 100), due: L.parseISO($('ms-due').value) ? $('ms-due').value : '' };
      if (editing.m) {
        var m = L.findById(st.milestones, editing.m);
        var id = editing.m;
        if (m) L.updateRecord(st, 'milestones', m, rec);
        resetMilestoneForm();
        ctx.save();
        ctx.render({ id: id, kind: 'medit' });
        return;
      }
      if (st.milestones.length >= L.LIMITS.milestones) { msg.textContent = 'That is a lot of milestones. Remove a few first.'; return; }
      st.milestones.push(L.makeRecord(st, 'milestones', rec));
      resetMilestoneForm();
      ctx.save();
      ctx.render();
      $('ms-name').focus();
    });
    $('ms-cancel').addEventListener('click', function () {
      var id = editing.m;
      resetMilestoneForm();
      if (id) ctx.render({ id: id, kind: 'medit' });
    });
    $('msList').addEventListener('click', function (e) {
      var t = e.target;
      var kind = t.getAttribute && t.getAttribute('data-kind');
      var id = t.getAttribute && t.getAttribute('data-id');
      var st = S();
      var m = id && L.findById(st.milestones, id);
      if (!m || t.tagName !== 'BUTTON') return;
      if (kind === 'mdone') {
        L.setMilestoneDone(m, !m.doneOn);
        ctx.save();
        ctx.render({ id: id, kind: 'mdone' });
      } else if (kind === 'medit') {
        editing.m = id;
        $('ms-name').value = m.name;
        $('ms-due').value = m.due;
        $('ms-msg').textContent = '';
        $('ms-submit').textContent = 'Save changes';
        $('ms-cancel').hidden = false;
        $('milestoneForm').scrollIntoView && $('milestoneForm').scrollIntoView({ block: 'center' });
        $('ms-name').focus();
      } else if (kind === 'mdel') {
        var n = st.tasks.filter(function (x) { return x.milestoneId === id; }).length;
        if (!window.confirm('Remove \u201c' + m.name + '\u201d?' + (n ? ' Its ' + n + ' ' + plural(n, 'task stays', 'tasks stay') + ', without a milestone.' : ''))) return;
        L.removeMilestone(st, id);
        if (editing.m === id) resetMilestoneForm();
        ctx.save();
        ctx.render();
        $('ms-name').focus();
      }
    });

    function renderContext(p) {
      var st = S();
      var it = L.findById(st.items, p.itemId);
      var panel = $('planContext');
      panel.hidden = !it;
      if (!it) return;
      var body = $('ctxBody');
      body.textContent = '';
      var rows = el('div', 'rows');
      rows.appendChild(line('Request', L.itemName(it)));
      if (it.inPlay && it.cut.days) rows.appendChild(line('Sized at', L.fmtNum(it.cut.days) + ' ' + plural(it.cut.days, 'day', 'days') + ' of work on the Cut Line'));
      var open = L.activeAssumptions(st, it.id).length;
      if (open) {
        var d = el('div');
        d.appendChild(el('span', 'k', 'Assumptions: '));
        d.appendChild(el('span', 'v', open + ' still unchecked. '));
        var a = el('a', null, 'Track them as risks');
        a.href = '#risks';
        d.appendChild(a);
        rows.appendChild(d);
      }
      body.appendChild(rows);
      var ds = L.decisionsFor(st, it.id).filter(function (x) { return x.status === 'active'; });
      if (ds.length) {
        body.appendChild(el('h4', 'sub', 'Decisions behind it'));
        var ul = el('ul', 'plain-list');
        ds.forEach(function (x) {
          var li = el('li');
          li.appendChild(el('strong', null, x.decision));
          if (x.why) li.appendChild(el('span', 'k', ' \u2014 ' + x.why));
          ul.appendChild(li);
        });
        body.appendChild(ul);
      }
    }

    $('copyPlan').addEventListener('click', function () {
      var p = current();
      if (p) T.copy(L.planText(S(), p.id), $('planStatus'));
    });

    // =====================================================================
    // 6. TASK BOARD
    // =====================================================================
    var QUICK = {
      todo: ['Start', 'doing'],
      doing: ['Done', 'done'],
      blocked: ['Unblock', 'doing'],
      done: ['Reopen', 'todo']
    };
    var BOARD_ORDER = ['blocked', 'doing', 'todo', 'done']; // what needs attention first, the long lists after
    var EMPTY_COL = { todo: 'Nothing waiting.', doing: 'Nothing in progress.', blocked: 'Nothing is blocked.', done: 'Nothing finished yet.' };

    function fillMilestoneSelect(sel, selected, noneLabel, extra) {
      var p = current();
      var keep = selected !== undefined ? selected : sel.value;
      sel.textContent = '';
      var pairs = [['', noneLabel]].concat(extra || []);
      if (p) L.milestonesFor(S(), p.id).forEach(function (m) { pairs.push([m.id, m.name]); });
      fillSelect(sel, pairs, keep);
      var ok = pairs.some(function (x) { return x[0] === keep; });
      sel.value = ok ? keep : '';
    }

    function renderTrack() {
      var st = S();
      var p = current();
      $('trackEmpty').hidden = !!p;
      $('trackBody').hidden = !p;
      if (!p) return;

      // Filters: forget a choice that no longer exists (a milestone was removed, the last task for an owner went).
      var owners = L.taskOwners(st, p.id);
      var ownerPairs = [['', 'Everyone'], ['__none', 'Nobody yet']].concat(owners.map(function (o) { return [o, o]; }));
      if (!ownerPairs.some(function (x) { return x[0].toLowerCase() === tFilter.owner.toLowerCase(); })) tFilter.owner = '';
      fillSelect($('tk-fowner'), ownerPairs, tFilter.owner);
      fillMilestoneSelect($('tk-fmilestone'), tFilter.milestone, 'All milestones', [['__none', 'No milestone']]);
      tFilter.milestone = $('tk-fmilestone').value;
      fillMilestoneSelect($('tk-milestone'), undefined, 'No milestone');

      var cols = L.boardColumns(st, p.id, tFilter);
      var filtered = tFilter.owner || tFilter.milestone;
      $('tk-summary').textContent = L.progressLine(st, p.id);
      var board = $('board');
      board.textContent = '';
      BOARD_ORDER.forEach(function (key) {
        var s = [key, L.labelOf(L.T_STATUS, key)];
        var list = cols[key];
        var sec = el('section', 'col col-' + key);
        var h = el('h3', null, s[1] + ' ');
        h.appendChild(el('span', 'count', String(list.length)));
        sec.appendChild(h);
        var ol = el('ol', 'list');
        var shown = key === 'done' ? list.slice(0, 8) : list;
        shown.forEach(function (t) { ol.appendChild(buildTask(t)); });
        if (!list.length) ol.appendChild(el('li', 'empty', filtered ? 'Nothing here for this filter.' : EMPTY_COL[key]));
        if (list.length > shown.length) ol.appendChild(el('li', 'empty', 'and ' + (list.length - shown.length) + ' more finished'));
        sec.appendChild(ol);
        board.appendChild(sec);
      });
    }

    function buildTask(t) {
      var st = S();
      var late = L.isLateTask(t);
      var li = el('li', 'item task st-' + t.status + (late ? ' late' : ''));
      li.appendChild(el('div', 'name', t.title));
      var rows = el('div', 'rows');
      if (t.owner) rows.appendChild(line('Owner', t.owner));
      if (t.status === 'done') rows.appendChild(line('Finished', L.fmtDate(t.doneOn)));
      else if (t.due) rows.appendChild(dueLine(L.dueInfo(t.due, false)));
      var m = L.findById(st.milestones, t.milestoneId);
      if (m) rows.appendChild(line('Milestone', m.name));
      if (t.notes) rows.appendChild(line('Note', t.notes));
      li.appendChild(rows);

      var moves = el('div', 'moves');
      moves.appendChild(selectField('Status', 'tstatus', t.id, t.title, L.T_STATUS, t.status));
      var q = QUICK[t.status];
      moves.appendChild(button(q[0], 'tquick', t.id, t.title));
      moves.appendChild(button('Edit', 'tedit', t.id, t.title));
      moves.appendChild(button('Remove', 'tdel', t.id, t.title, 'remove'));
      li.appendChild(moves);
      return li;
    }

    function resetTaskForm() {
      editing.t = null;
      $('tk-title').value = '';
      $('tk-owner').value = '';
      $('tk-due').value = '';
      $('tk-notes').value = '';
      $('tk-status').value = 'todo';
      $('tk-msg').textContent = '';
      $('tk-formHeading').textContent = 'Add a task';
      $('tk-submit').textContent = 'Add task';
      $('tk-cancel').hidden = true;
      fillMilestoneSelect($('tk-milestone'), '', 'No milestone');
    }
    $('taskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var st = S();
      var p = current();
      var msg = $('tk-msg');
      msg.textContent = '';
      if (!p) return;
      var title = $('tk-title').value.trim();
      if (!title) { msg.textContent = 'Write the task first.'; $('tk-title').focus(); return; }
      var rec = {
        projectId: p.id,
        milestoneId: $('tk-milestone').value,
        title: title.slice(0, 140),
        owner: $('tk-owner').value.trim().slice(0, 60),
        due: L.parseISO($('tk-due').value) ? $('tk-due').value : '',
        status: $('tk-status').value,
        notes: $('tk-notes').value.trim().slice(0, 300)
      };
      if (editing.t) {
        var t = L.findById(st.tasks, editing.t);
        var id = editing.t;
        if (t) {
          L.updateRecord(st, 'tasks', t, rec);
          L.setTaskStatus(t, rec.status); // keeps the finished date right when the status changed
        }
        resetTaskForm();
        ctx.save();
        ctx.render({ id: id, kind: 'tedit' });
        return;
      }
      if (st.tasks.length >= L.LIMITS.tasks) { msg.textContent = 'That is a lot of tasks. Remove some finished ones first.'; return; }
      st.tasks.push(L.makeRecord(st, 'tasks', rec));
      resetTaskForm();
      ctx.save();
      ctx.render();
      $('tk-title').focus();
    });
    $('tk-cancel').addEventListener('click', function () {
      var id = editing.t;
      resetTaskForm();
      if (id) ctx.render({ id: id, kind: 'tedit' });
    });
    $('tk-fowner').addEventListener('change', function () { tFilter.owner = $('tk-fowner').value; ctx.render(); });
    $('tk-fmilestone').addEventListener('change', function () { tFilter.milestone = $('tk-fmilestone').value; ctx.render(); });

    function onTaskAction(e) {
      var t = e.target;
      var id = t.getAttribute && t.getAttribute('data-id');
      var kind = t.getAttribute && t.getAttribute('data-kind');
      var st = S();
      var task = id && L.findById(st.tasks, id);
      if (!task) return;
      if (e.type === 'change' && t.tagName === 'SELECT' && kind === 'tstatus') {
        if (!L.setTaskStatus(task, t.value)) return;
        ctx.save();
        ctx.render({ id: id, kind: 'tstatus' });
      } else if (e.type === 'click' && t.tagName === 'BUTTON') {
        if (kind === 'tquick') {
          L.setTaskStatus(task, QUICK[task.status][1]);
          ctx.save();
          ctx.render({ id: id, kind: 'tquick' });
        } else if (kind === 'tedit') {
          editing.t = id;
          fillMilestoneSelect($('tk-milestone'), task.milestoneId, 'No milestone');
          $('tk-title').value = task.title;
          $('tk-owner').value = task.owner;
          $('tk-due').value = task.due;
          $('tk-status').value = task.status;
          $('tk-notes').value = task.notes;
          $('tk-msg').textContent = '';
          $('tk-formHeading').textContent = 'Edit this task';
          $('tk-submit').textContent = 'Save changes';
          $('tk-cancel').hidden = false;
          $('taskForm').scrollIntoView && $('taskForm').scrollIntoView({ block: 'center' });
          $('tk-title').focus();
        } else if (kind === 'tdel') {
          if (!window.confirm('Remove this task?')) return;
          st.tasks = st.tasks.filter(function (x) { return x.id !== id; });
          if (editing.t === id) resetTaskForm();
          ctx.save();
          ctx.render();
          $('tk-title').focus();
        }
      }
    }
    $('board').addEventListener('click', onTaskAction);
    $('board').addEventListener('change', onTaskAction);
    $('copyTasks').addEventListener('click', function () {
      var p = current();
      if (p) T.copy(L.planText(S(), p.id), $('tkStatus'));
    });

    // =====================================================================
    // 7. RISKS AND ISSUES
    // =====================================================================
    var BAND_CLASS = { high: 'band-first', medium: 'band-soon', low: 'band-low' };
    var BAND_LABEL = { high: 'High priority', medium: 'Medium priority', low: 'Low priority' };

    function updateRaidFormShape() {
      var risk = $('rk-kind').value === 'risk';
      $('rk-likeWrap').hidden = !risk;
      $('rk-impactLabel').textContent = risk ? 'How bad would it be?' : 'How much does it matter?';
    }
    $('rk-kind').addEventListener('change', updateRaidFormShape);

    function renderRisks() {
      var st = S();
      var p = current();
      $('riskEmpty').hidden = !!p;
      $('riskBody').hidden = !p;
      if (!p) return;
      $('rk-summary').textContent = L.raidSummary(st, p.id);

      var untracked = L.untrackedAssumptions(st, p.id);
      $('carryOver').hidden = !untracked.length;
      var cl = $('carryList');
      cl.textContent = '';
      untracked.forEach(function (a) {
        var li = el('li', 'intake-row');
        li.appendChild(el('div', 'name', a.name));
        li.appendChild(el('div', 'about', L.labelOf(L.IMPACT, a.impact) + '. ' + L.labelOf(L.SURE, a.sure) + '.'));
        li.appendChild(button('Track as a risk', 'rtrack', a.id, a.name, 'small btn-quiet'));
        cl.appendChild(li);
      });

      var kinds = [['', 'Everything']].concat(L.RAID_KIND.map(function (k) { return [k[0], k[1] + 's']; }));
      fillSelect($('rk-filter'), kinds, rFilter);
      var sp = L.raidSplit(st, p.id, rFilter);
      var ol = $('rkList');
      ol.textContent = '';
      sp.open.forEach(function (r) { ol.appendChild(buildRaid(r)); });
      if (!sp.open.length) ol.appendChild(el('li', 'empty', rFilter ? 'Nothing open of this kind.' : 'Nothing open. Log a risk, an issue or a dependency above.'));
      $('rkClosedWrap').hidden = !sp.closed.length;
      $('rkClosedTitle').textContent = 'Closed (' + sp.closed.length + ')';
      var cll = $('rkClosedList');
      cll.textContent = '';
      sp.closed.forEach(function (r) { cll.appendChild(buildRaid(r)); });
    }

    function buildRaid(r) {
      var st = S();
      var score = L.raidScore(r);
      var band = L.raidBand(score);
      var closed = r.status === 'closed';
      var li = el('li', 'item dec raid ' + BAND_CLASS[band] + (closed ? ' past' : ''));
      var top = el('div', 'top');
      top.appendChild(el('span', 'badge plain', L.labelOf(L.RAID_KIND, r.kind)));
      if (!closed) top.appendChild(el('span', 'badge', BAND_LABEL[band]));
      else top.appendChild(el('span', 'badge plain', 'Closed ' + L.fmtDate(r.closedOn)));
      li.appendChild(top);
      li.appendChild(el('div', 'name', r.title));
      var rows = el('div', 'rows');
      rows.appendChild(line(r.kind === 'risk' ? 'Likelihood and impact' : 'Impact', r.kind === 'risk'
        ? L.labelOf(L.LEVEL, r.likelihood) + ' likelihood, ' + L.labelOf(L.LEVEL, r.impact).toLowerCase() + ' impact'
        : L.labelOf(L.LEVEL, r.impact)));
      rows.appendChild(r.response ? line('Plan', r.response) : line('Plan', 'No plan yet', true));
      if (r.owner) rows.appendChild(line('Owner', r.owner));
      if (r.due && !closed) rows.appendChild(dueLine(L.dueInfo(r.due, false)));
      if (r.fromAssumption && L.findById(st.assumptions, r.fromAssumption)) rows.appendChild(line('From', 'an assumption on the Assumption Board'));
      li.appendChild(rows);
      var moves = el('div', 'moves');
      moves.appendChild(selectField('Status', 'rstatus', r.id, r.title, L.R_STATUS, r.status));
      moves.appendChild(button('Edit', 'redit', r.id, r.title));
      moves.appendChild(button('Remove', 'rdel', r.id, r.title, 'remove'));
      li.appendChild(moves);
      return li;
    }

    function resetRaidForm() {
      editing.r = null;
      $('rk-kind').value = 'risk';
      $('rk-title').value = '';
      $('rk-likelihood').value = 'medium';
      $('rk-impact').value = 'medium';
      $('rk-owner').value = '';
      $('rk-due').value = '';
      $('rk-response').value = '';
      $('rk-status').value = 'open';
      $('rk-msg').textContent = '';
      $('rk-formHeading').textContent = 'Log something';
      $('rk-submit').textContent = 'Add to the log';
      $('rk-cancel').hidden = true;
      updateRaidFormShape();
    }
    $('raidForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var st = S();
      var p = current();
      var msg = $('rk-msg');
      msg.textContent = '';
      if (!p) return;
      var title = $('rk-title').value.trim();
      if (!title) { msg.textContent = 'Describe it first.'; $('rk-title').focus(); return; }
      var rec = {
        projectId: p.id,
        kind: $('rk-kind').value,
        title: title.slice(0, 140),
        likelihood: $('rk-likelihood').value,
        impact: $('rk-impact').value,
        owner: $('rk-owner').value.trim().slice(0, 60),
        due: L.parseISO($('rk-due').value) ? $('rk-due').value : '',
        response: $('rk-response').value.trim().slice(0, 300),
        status: $('rk-status').value
      };
      if (editing.r) {
        var r = L.findById(st.raid, editing.r);
        var id = editing.r;
        if (r) {
          if (rec.status !== 'closed') rec.closedOn = '';
          L.updateRecord(st, 'raid', r, rec);
        }
        resetRaidForm();
        ctx.save();
        ctx.render({ id: id, kind: 'redit' });
        return;
      }
      if (st.raid.length >= L.LIMITS.raid) { msg.textContent = 'That is a lot of items. Remove some closed ones first.'; return; }
      st.raid.push(L.makeRecord(st, 'raid', rec));
      resetRaidForm();
      ctx.save();
      ctx.render();
      $('rk-title').focus();
    });
    $('rk-cancel').addEventListener('click', function () {
      var id = editing.r;
      resetRaidForm();
      if (id) ctx.render({ id: id, kind: 'redit' });
    });
    $('rk-filter').addEventListener('change', function () { rFilter = $('rk-filter').value; ctx.render(); });

    function onRaidAction(e) {
      var t = e.target;
      var id = t.getAttribute && t.getAttribute('data-id');
      var kind = t.getAttribute && t.getAttribute('data-kind');
      var st = S();
      var r = id && L.findById(st.raid, id);
      if (!r) return;
      if (e.type === 'change' && t.tagName === 'SELECT' && kind === 'rstatus') {
        if (!L.validIn(L.R_STATUS, t.value)) return;
        r.status = t.value;
        r.closedOn = t.value === 'closed' ? (r.closedOn || L.today()) : '';
        ctx.save();
        ctx.render({ id: id, kind: 'rstatus' });
      } else if (e.type === 'click' && t.tagName === 'BUTTON') {
        if (kind === 'redit') {
          editing.r = id;
          $('rk-kind').value = r.kind;
          $('rk-title').value = r.title;
          $('rk-likelihood').value = r.likelihood;
          $('rk-impact').value = r.impact;
          $('rk-owner').value = r.owner;
          $('rk-due').value = r.due;
          $('rk-response').value = r.response;
          $('rk-status').value = r.status;
          $('rk-msg').textContent = '';
          $('rk-formHeading').textContent = 'Edit this one';
          $('rk-submit').textContent = 'Save changes';
          $('rk-cancel').hidden = false;
          updateRaidFormShape();
          $('raidForm').scrollIntoView && $('raidForm').scrollIntoView({ block: 'center' });
          $('rk-title').focus();
        } else if (kind === 'rdel') {
          if (!window.confirm('Remove this from the log?')) return;
          st.raid = st.raid.filter(function (x) { return x.id !== id; });
          if (editing.r === id) resetRaidForm();
          ctx.save();
          ctx.render();
          $('rk-title').focus();
        }
      }
    }
    ['rkList', 'rkClosedList'].forEach(function (id) {
      $(id).addEventListener('click', onRaidAction);
      $(id).addEventListener('change', onRaidAction);
    });
    $('carryList').addEventListener('click', function (e) {
      var t = e.target;
      if (!t.getAttribute || t.getAttribute('data-kind') !== 'rtrack') return;
      var st = S();
      var p = current();
      var a = L.findById(st.assumptions, t.getAttribute('data-id'));
      if (!p || !a) return;
      if (st.raid.length >= L.LIMITS.raid) { T.say($('rkStatus'), 'That is a lot of items. Remove some closed ones first.', false); return; }
      var rec = L.raidFromAssumption(a);
      rec.projectId = p.id;
      st.raid.push(L.makeRecord(st, 'raid', rec));
      ctx.save();
      ctx.render();
      var next = document.querySelector('#carryList [data-kind="rtrack"]');
      (next || $('rk-title')).focus();
    });
    $('copyRaid').addEventListener('click', function () {
      var st = S();
      var p = current();
      if (!p) return;
      var open = L.raidSplit(st, p.id).open;
      if (!open.length) { T.say($('rkStatus'), 'Nothing open to copy.', false); return; }
      var out = ['OPEN RISKS AND ISSUES: ' + p.name, ''];
      open.forEach(function (r) {
        out.push('- ' + L.labelOf(L.RAID_KIND, r.kind) + ', ' + L.raidBand(L.raidScore(r)) + ' priority: ' + r.title);
        if (r.response) out.push('  Plan: ' + r.response);
        if (r.owner || r.due) out.push('  ' + [r.owner ? 'Owner: ' + r.owner : '', r.due ? 'Handle by ' + L.fmtDate(r.due) : ''].filter(Boolean).join('. '));
      });
      T.copy(out.join('\n'), $('rkStatus'));
    });

    // =====================================================================
    // 8. STATUS REPORT
    // =====================================================================
    function fillDraft(p) {
      var d = L.statusDraft(S(), p.id);
      $('st-date').value = L.today();
      $('st-rag').value = d.rag;
      $('st-summary').value = d.summary;
      $('st-done').value = d.done;
      $('st-next').value = d.next;
      $('st-attention').value = d.attention;
      $('st-msg').textContent = '';
      draftFor = p.id;
      draftDirty = false;
    }
    $('statusForm').addEventListener('input', function () { draftDirty = true; });
    $('statusForm').addEventListener('change', function () { draftDirty = true; });

    function readStatusForm(p) {
      return {
        projectId: p.id,
        date: L.parseISO($('st-date').value) ? $('st-date').value : L.today(),
        rag: $('st-rag').value,
        summary: $('st-summary').value.trim().slice(0, 400),
        done: $('st-done').value.trim().slice(0, 800),
        next: $('st-next').value.trim().slice(0, 800),
        attention: $('st-attention').value.trim().slice(0, 800)
      };
    }

    function renderStatus() {
      var st = S();
      var p = current();
      $('statusEmpty').hidden = !!p;
      $('statusBody').hidden = !p;
      if (!p) return;

      var sug = L.suggestRag(st, p.id);
      var sl = $('sgLine');
      sl.textContent = '';
      sl.appendChild(ragBadge(sug.rag));
      sl.appendChild(el('span', null, ' ' + (sug.reasons.length ? 'because of the things below.' : 'Nothing is overdue, blocked or high priority.')));
      var ul = $('sgReasons');
      ul.textContent = '';
      sug.reasons.forEach(function (r) { ul.appendChild(el('li', null, r)); });

      // Redraft from the latest data unless the person has started writing.
      if (draftFor !== p.id || !draftDirty) fillDraft(p);

      var ups = L.updatesFor(st, p.id);
      var trend = $('stTrend');
      trend.textContent = '';
      var recent = ups.slice(0, 8).reverse();
      trend.hidden = !recent.length;
      if (recent.length) {
        trend.setAttribute('aria-label', 'Overall status of the last ' + recent.length + ' ' + plural(recent.length, 'update', 'updates') + ', oldest first: ' +
          recent.map(function (u) { return L.labelOf(L.RAG, u.rag); }).join(', '));
        recent.forEach(function (u) {
          var d = el('span', 'dot rag-' + u.rag);
          d.setAttribute('aria-hidden', 'true');
          trend.appendChild(d);
        });
        trend.appendChild(el('span', 'trend-note', ' ' + recent.length + ' ' + plural(recent.length, 'update', 'updates') + ', oldest first'));
      }
      var hl = $('stHistory');
      hl.textContent = '';
      ups.forEach(function (u) { hl.appendChild(buildUpdate(u)); });
      if (!ups.length) hl.appendChild(el('li', 'empty', 'No updates saved yet. Edit the draft above and save it to start the history.'));
    }

    function buildUpdate(u) {
      var li = el('li', 'item dec update');
      var top = el('div', 'top');
      top.appendChild(el('span', null, L.fmtDate(u.date)));
      top.appendChild(ragBadge(u.rag));
      li.appendChild(top);
      if (u.summary) li.appendChild(el('div', 'name', u.summary));
      var rows = el('div', 'rows');
      [['Done', u.done], ['Coming up', u.next], ['Needs attention', u.attention]].forEach(function (x) {
        if (!x[1]) return;
        var d = el('div');
        d.appendChild(el('span', 'k', x[0] + ':'));
        d.appendChild(el('div', 'pre', x[1]));
        rows.appendChild(d);
      });
      li.appendChild(rows);
      var moves = el('div', 'moves');
      moves.appendChild(button('Copy', 'ucopy', u.id, L.fmtDate(u.date)));
      moves.appendChild(button('Remove', 'udel', u.id, L.fmtDate(u.date), 'remove'));
      li.appendChild(moves);
      return li;
    }

    $('statusForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var st = S();
      var p = current();
      var msg = $('st-msg');
      msg.textContent = '';
      if (!p) return;
      var rec = readStatusForm(p);
      if (!rec.summary && !rec.done && !rec.next && !rec.attention) { msg.textContent = 'Write at least a sentence first.'; $('st-summary').focus(); return; }
      if (st.updates.length >= L.LIMITS.updates) { msg.textContent = 'That is a lot of updates. Remove some old ones first.'; return; }
      st.updates.push(L.makeRecord(st, 'updates', rec));
      draftFor = null;
      ctx.save();
      ctx.render();
      T.say($('st-msg'), 'Saved.', true);
    });
    $('st-copy').addEventListener('click', function () {
      var p = current();
      if (!p) return;
      T.copy(L.updateText(S(), readStatusForm(p)), $('st-msg'));
    });
    $('st-refresh').addEventListener('click', function () {
      var p = current();
      if (!p) return;
      if (draftDirty && !window.confirm('Replace what you have written with a new draft from your data?')) return;
      fillDraft(p);
      T.say($('st-msg'), 'Redrafted from your data.', true);
    });
    $('stHistory').addEventListener('click', function (e) {
      var t = e.target;
      var id = t.getAttribute && t.getAttribute('data-id');
      var kind = t.getAttribute && t.getAttribute('data-kind');
      var st = S();
      var u = id && L.findById(st.updates, id);
      if (!u || t.tagName !== 'BUTTON') return;
      if (kind === 'ucopy') T.copy(L.updateText(st, u), $('st-msg'));
      else if (kind === 'udel') {
        if (!window.confirm('Remove the update from ' + L.fmtDate(u.date) + '?')) return;
        st.updates = st.updates.filter(function (x) { return x.id !== id; });
        draftFor = null;
        ctx.save();
        ctx.render();
        $('st-summary').focus();
      }
    });

    // ---------- start ----------
    fillSelect($('pr-status'), L.P_STATUS, 'planning');
    fillSelect($('tk-status'), L.T_STATUS, 'todo');
    fillSelect($('rk-kind'), L.RAID_KIND, 'risk');
    fillSelect($('rk-likelihood'), L.LEVEL, 'medium');
    fillSelect($('rk-impact'), L.LEVEL, 'medium');
    fillSelect($('rk-status'), L.R_STATUS, 'open');
    fillSelect($('st-rag'), L.RAG, 'green');

    return { shell: shell, render: render, reset: reset, sync: sync, stages: STAGES };
  };
})();
