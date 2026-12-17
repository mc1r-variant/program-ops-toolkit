(function () {
  'use strict';

  var KEY = 'program-tracker';
  var SOON = 7; // days ahead that count as "due soon"
  // Each type has its own stages. The last stage means finished.
  var TYPES = {
    deliverable: { label: 'Deliverable', stages: ['Not started', 'In progress', 'In review', 'Done'] },
    action: { label: 'Action item', stages: ['Open', 'In progress', 'Done'] },
    contract: { label: 'Contract', stages: ['Drafting', 'Internal review', 'Approval', 'Out for signature', 'Executed'] },
    invoice: { label: 'Invoice', stages: ['Received', 'Approved', 'Paid'] }
  };
  var TEXT = { title: 140, owner: 60, objective: 100, partner: 80, done: 200, note: 400 };

  var $ = function (id) { return document.getElementById(id); };
  var items = [], editing = null;

  function uid() { return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function option(value, text) { var o = el('option', null, text); o.value = value; return o; }

  // ---------- dates ----------
  function iso(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function today() { return window.__TODAY || iso(new Date()); }
  function utc(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.toISOString().slice(0, 10) === s ? d : null;
  }
  function addDays(s, n) { var d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function daysUntil(s) { return Math.round((utc(s) - utc(today())) / 86400000); }

  // ---------- logic ----------
  function find(id) { return items.filter(function (i) { return i.id === id; })[0]; }
  function finished(i) { return i.status === TYPES[i.type].stages.slice(-1)[0]; }
  function openDeps(i) { return i.deps.map(find).filter(function (d) { return d && !finished(d); }); }
  // True if "from" already waits on "target", directly or through other items.
  function reaches(from, target, seen) {
    seen = seen || {};
    if (from === target) return true;
    if (seen[from] || !find(from)) return false;
    seen[from] = true;
    return find(from).deps.some(function (d) { return reaches(d, target, seen); });
  }
  // Latest slip risk anywhere upstream: a dependency that is overdue or due after this item.
  function upstreamRisk(i, root, seen) {
    var list = openDeps(i);
    for (var n = 0; n < list.length; n++) {
      var d = list[n];
      if (seen[d.id]) continue;
      seen[d.id] = true;
      if (d.due && (d.due < today() || (root.due && d.due > root.due))) return d;
      var deeper = upstreamRisk(d, root, seen);
      if (deeper) return deeper;
    }
    return null;
  }
  // level 2 = act now, 1 = keep an eye on it, 0 = fine
  function assess(i) {
    var flags = [], level = 0;
    function flag(l, text) { flags.push(text); level = Math.max(level, l); }
    if (finished(i)) return { flags: flags, level: 0 };
    if (i.due) {
      var n = daysUntil(i.due);
      if (n < 0) flag(2, 'Overdue by ' + -n + (n === -1 ? ' day' : ' days'));
      else if (n <= SOON) flag(1, n === 0 ? 'Due today' : 'Due in ' + n + (n === 1 ? ' day' : ' days'));
    } else flag(1, 'No due date');
    var waits = openDeps(i);
    if (waits.length) flag(1, 'Waiting on: ' + waits.map(function (d) { return d.title; }).join('; '));
    var risk = upstreamRisk(i, i, {});
    if (risk) flag(2, 'At risk: "' + risk.title + '" ' + (risk.due < today() ? 'is overdue' : 'is due after this'));
    if (i.checkin && i.checkin <= today()) flag(1, 'Check in' + (i.partner ? ' with ' + i.partner : '') + ' now');
    if (!i.owner) flag(1, 'No owner');
    return { flags: flags, level: level };
  }
  function byUrgency(a, b) {
    return assess(b).level - assess(a).level || (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title);
  }
  // ---------- report ----------
  function report(audience) {
    var funder = audience === 'funder';
    var pool = items.filter(function (i) { return !funder || i.type === 'deliverable'; }).slice().sort(byUrgency);
    var groups = [['At risk or overdue', []], ['In motion', []], ['Not started', []], ['Completed', []]];
    pool.forEach(function (i) {
      var g = finished(i) ? 3 : assess(i).level === 2 ? 0 : i.status === TYPES[i.type].stages[0] ? 2 : 1;
      groups[g][1].push(i);
    });
    var out = ['# Program status, ' + today(), ''];
    groups.forEach(function (g) {
      if (!g[1].length) return;
      out.push('## ' + g[0] + ' (' + g[1].length + ')');
      g[1].forEach(function (i) {
        var bits = [i.status];
        if (i.due) bits.push('due ' + i.due);
        if (i.objective) bits.push(i.objective);
        if (!funder && i.owner) bits.push('owner: ' + i.owner);
        out.push('- ' + i.title + ' (' + bits.join(', ') + ')');
        if (!funder && !finished(i)) {
          var f = assess(i).flags;
          if (f.length) out.push('  - ' + f.join('. '));
          if (i.note) out.push('  - Note: ' + i.note);
        }
      });
      out.push('');
    });
    return out.length > 2 ? out.join('\n').trim() : out[0] + '\n\nNothing to report yet.';
  }

  // ---------- storage ----------
  function clean(raw) {
    var list = raw && Array.isArray(raw.items) ? raw.items : [];
    var seen = {};
    var out = list.filter(function (r) { return r && typeof r.title === 'string' && r.title.trim(); }).slice(0, 500).map(function (r) {
      var type = Object.prototype.hasOwnProperty.call(TYPES, r.type) ? r.type : 'deliverable';
      var id = typeof r.id === 'string' && /^[\w-]{1,40}$/.test(r.id) && !seen[r.id] ? r.id : uid();
      seen[id] = true;
      var i = { id: id, type: type, status: TYPES[type].stages.indexOf(r.status) > -1 ? r.status : TYPES[type].stages[0],
        due: utc(r.due) ? r.due : '', checkin: utc(r.checkin) ? r.checkin : '',
        deps: Array.isArray(r.deps) ? r.deps.slice() : [] };
      Object.keys(TEXT).forEach(function (k) { i[k] = typeof r[k] === 'string' ? r[k].trim().slice(0, TEXT[k]) : ''; });
      return i;
    });
    // Drop unknown, self and circular dependencies.
    items = out;
    var links = out.map(function (i) { var wanted = i.deps; i.deps = []; return wanted; });
    out.forEach(function (i, n) {
      links[n].forEach(function (d) { if (find(d) && i.deps.indexOf(d) < 0 && !reaches(d, i.id)) i.deps.push(d); });
    });
    return out;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ items: items })); }
    catch (e) { $('dataMsg').textContent = 'This browser is not saving your changes. Download a backup.'; }
  }
  function example() {
    var t = today();
    function x(id, type, title, status, due, owner, more) {
      var o = { id: id, type: type, title: title, status: status, due: addDays(t, due), owner: owner, deps: [] };
      for (var k in more) o[k] = more[k];
      return o;
    }
    return { items: [
      x('c1', 'contract', 'Research agreement with modeling partner', 'Internal review', -3, 'Jordan', { partner: 'Partner A', checkin: t, note: 'Waiting on legal comments.' }),
      x('d1', 'deliverable', 'Baseline model run', 'Not started', 10, 'Sam', { objective: 'O1: Understand the risk', partner: 'Partner A', deps: ['c1'], done: 'Results and assumptions shared with the science team' }),
      x('d2', 'deliverable', 'Feasibility memo, first draft', 'In progress', 8, 'Priya', { objective: 'O2: Assess options', deps: ['d1'] }),
      x('v1', 'invoice', 'Field equipment vendor, November', 'Approved', 4, 'Jordan', { partner: 'Vendor B' }),
      x('a1', 'action', 'Send data format questions to partner', 'Open', 2, 'Sam', { partner: 'Partner A' }),
      x('d3', 'deliverable', 'Quarterly plan and owners', 'Done', -6, 'Jordan', { objective: 'O3: Run the program well' })
    ] };
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw === null) { clean(example()); return; }
    try { clean(JSON.parse(raw)); }
    catch (e) { clean(null); $('dataMsg').textContent = 'Saved data could not be read. Restore a backup.'; }
  }

  // ---------- rendering ----------
  function card(i, withControls) {
    var a = assess(i);
    var li = el('li', 'item ' + (a.level === 2 ? 'bad' : a.level === 1 ? 'warn' : 'ok'));
    var body = el('div');
    body.appendChild(el('div', 'name', i.title));
    body.appendChild(el('div', 'meta', [TYPES[i.type].label, i.status, i.due && 'due ' + i.due, i.owner, i.partner, i.objective].filter(Boolean).join(' · ')));
    a.flags.forEach(function (f) { body.appendChild(el('span', 'flag', f)); });
    if (i.note) body.appendChild(el('div', 'meta', 'Note: ' + i.note));
    if (i.done && withControls) body.appendChild(el('div', 'meta', 'Done means: ' + i.done));
    li.appendChild(body);
    var row = el('div', 'row');
    if (withControls) {
      var s = el('select');
      s.setAttribute('aria-label', 'Status of ' + i.title);
      TYPES[i.type].stages.forEach(function (st) { s.appendChild(option(st, st)); });
      s.value = i.status;
      s.addEventListener('change', function () { i.status = s.value; save(); render(); });
      row.appendChild(s);
    }
    function button(text, fn) {
      var b = el('button', 'btn-quiet', text);
      b.type = 'button';
      b.setAttribute('aria-label', text + ': ' + i.title);
      b.addEventListener('click', fn);
      row.appendChild(b);
    }
    button('Edit', function () { openForm(i); });
    if (i.checkin && i.checkin <= today() && !finished(i)) {
      button('Checked in, again in 1 week', function () { i.checkin = addDays(today(), 7); save(); render(); });
    }
    if (withControls) button('Remove', function () {
      if (!window.confirm('Remove "' + i.title + '"?')) return;
      items = items.filter(function (x) { return x !== i; });
      items.forEach(function (x) { x.deps = x.deps.filter(function (d) { return d !== i.id; }); });
      if (editing === i.id) resetForm();
      save(); render();
    });
    li.appendChild(row);
    return li;
  }
  function fill(list, nodes, empty) {
    list.textContent = '';
    nodes.forEach(function (n) { list.appendChild(n); });
    if (!nodes.length) list.appendChild(el('li', 'empty', empty));
  }
  function render() {
    var hot = items.filter(function (i) { return assess(i).flags.length > 0; }).sort(byUrgency);
    var urgent = hot.filter(function (i) { return assess(i).level === 2; }).length;
    var open = items.filter(function (i) { return !finished(i); }).length;
    $('summary').textContent = open + ' open. ' + urgent + ' to act on now, ' + (hot.length - urgent) + ' to watch.';
    fill($('attention'), hot.map(function (i) { return card(i, false); }), 'Nothing needs attention.');

    var type = $('fType').value, q = $('fText').value.trim().toLowerCase(), all = $('fDone').checked;
    var shown = items.filter(function (i) {
      return (!type || i.type === type) && (all || !finished(i)) &&
        (!q || [i.title, i.owner, i.partner, i.objective].join(' ').toLowerCase().indexOf(q) > -1);
    }).sort(byUrgency);
    fill($('list'), shown.map(function (i) { return card(i, true); }), 'No items to show.');

    var names = $('objectives');
    names.textContent = '';
    items.map(function (i) { return i.objective; }).filter(function (v, n, a) { return v && a.indexOf(v) === n; })
      .forEach(function (v) { names.appendChild(option(v, v)); });
    $('report').value = report($('audience').value);
    renderDeps(checkedDeps());
  }

  // ---------- form ----------
  function checkedDeps() {
    return Array.prototype.map.call($('deps').querySelectorAll('input:checked'), function (c) { return c.value; });
  }
  function renderDeps(selected) {
    var box = $('deps');
    box.textContent = '';
    items.filter(function (i) {
      return i.id !== editing && !(editing && reaches(i.id, editing)) && (!finished(i) || selected.indexOf(i.id) > -1);
    }).forEach(function (i) {
      var l = el('label'), c = el('input');
      c.type = 'checkbox'; c.value = i.id; c.checked = selected.indexOf(i.id) > -1;
      l.appendChild(c);
      l.appendChild(document.createTextNode(i.title));
      box.appendChild(l);
    });
    if (!box.firstChild) box.appendChild(el('span', 'meta', 'No other open items yet.'));
  }
  function setStages() {
    var s = $('status');
    s.textContent = '';
    TYPES[$('type').value].stages.forEach(function (st) { s.appendChild(option(st, st)); });
  }
  var FIELDS = ['title', 'owner', 'due', 'objective', 'partner', 'checkin', 'done', 'note'];
  function resetForm() {
    editing = null;
    $('form').reset();
    setStages();
    renderDeps([]);
    $('formMsg').textContent = '';
    $('formHeading').textContent = 'Add an item';
    $('formBox').open = false;
  }
  function openForm(i) {
    resetForm();
    editing = i.id;
    $('type').value = i.type;
    setStages();
    $('status').value = i.status;
    FIELDS.forEach(function (k) { $(k).value = i[k]; });
    renderDeps(i.deps);
    $('formHeading').textContent = 'Edit item';
    $('formBox').open = true;
    $('formBox').scrollIntoView();
    $('title').focus();
  }
  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!$('title').value.trim()) { $('formMsg').textContent = 'Say what needs to happen first.'; $('title').focus(); return; }
    var rec = editing ? find(editing) : { id: uid() };
    rec.type = $('type').value;
    rec.status = $('status').value;
    FIELDS.forEach(function (k) { rec[k] = $(k).value.trim(); });
    rec.deps = checkedDeps();
    if (!editing) items.push(rec);
    resetForm();
    save(); render();
  });
  $('cancel').addEventListener('click', resetForm);
  $('type').addEventListener('change', setStages);
  ['fType', 'fDone', 'audience'].forEach(function (id) { $(id).addEventListener('change', render); });
  $('fText').addEventListener('input', render);

  // ---------- data in and out ----------
  function download(name, type, text) {
    var a = el('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function toCSV() {
    var cols = ['title', 'type', 'status', 'owner', 'due', 'objective', 'partner', 'checkin', 'done', 'note'];
    function cell(v) {
      v = String(v || '');
      if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; // stop spreadsheets running it as a formula
      return '"' + v.replace(/"/g, '""') + '"';
    }
    return [cols.concat('waits_on').join(',')].concat(items.map(function (i) {
      var waits = i.deps.map(function (d) { return find(d).title; }).join('; ');
      return cols.map(function (c) { return cell(i[c]); }).concat(cell(waits)).join(',');
    })).join('\r\n');
  }
  $('backup').addEventListener('click', function () {
    download('program-tracker-' + today() + '.json', 'application/json', JSON.stringify({ items: items }, null, 2));
  });
  $('csv').addEventListener('click', function () { download('program-tracker-' + today() + '.csv', 'text/csv', toCSV()); });
  $('restore').addEventListener('change', function () {
    var file = this.files[0], input = this;
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var raw;
      try { raw = JSON.parse(reader.result); } catch (e) {}
      input.value = '';
      if (!raw || !Array.isArray(raw.items)) { $('dataMsg').textContent = 'That file is not a tracker backup.'; return; }
      if (items.length && !window.confirm('Replace your current items with this backup?')) return;
      clean(raw); resetForm(); save(); render();
      $('dataMsg').textContent = 'Restored ' + items.length + ' items.';
    };
    reader.readAsText(file);
  });
  $('example').addEventListener('click', function () {
    if (items.length && !window.confirm('Replace your items with the example?')) return;
    $('dataMsg').textContent = ''; clean(example()); resetForm(); save(); render();
  });
  $('clear').addEventListener('click', function () {
    if (items.length && !window.confirm('Remove everything?')) return;
    $('dataMsg').textContent = ''; items = []; resetForm(); save(); render();
  });
  $('copy').addEventListener('click', function () {
    var box = $('report');
    function manual() { box.select(); $('copyMsg').textContent = 'Selected. Press Ctrl+C or Cmd+C.'; }
    if (!navigator.clipboard) return manual();
    navigator.clipboard.writeText(box.value).then(function () { $('copyMsg').textContent = 'Copied.'; }, manual);
  });

  // ---------- start ----------
  Object.keys(TYPES).forEach(function (k) { $('type').appendChild(option(k, TYPES[k].label)); });
  $('fType').appendChild(option('', 'All types'));
  Object.keys(TYPES).forEach(function (k) { $('fType').appendChild(option(k, TYPES[k].label + 's')); });
  load();
  resetForm();
  render();

  // Exposed only so the logic can be tested from a script.
  window.__pt = { items: function () { return items; }, assess: assess, report: report, clean: clean, toCSV: toCSV };
})();
