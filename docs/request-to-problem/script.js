(function () {
  'use strict';

  var KEY = 'request-to-problem';
  var FIELDS = ['request', 'asker', 'who', 'goal', 'today', 'evidence', 'reach', 'pain'];
  var MAXLEN = { request: 160, asker: 60, who: 120, goal: 300, today: 300 };

  var EVIDENCE = [
    ['one', 'Just this one request'],
    ['few', 'A few people have mentioned it'],
    ['seen', "I've seen it happen myself"],
    ['data', 'I have numbers or records']
  ];
  var REACH = [
    ['unsure', "I'm not sure"],
    ['few', 'One or two people'],
    ['group', 'A team or group'],
    ['most', 'Most of our users']
  ];
  var PAIN = [
    ['unsure', "I'm not sure"],
    ['mild', 'A mild annoyance'],
    ['time', 'It costs them time'],
    ['block', 'It blocks them completely']
  ];
  var LISTS = { evidence: EVIDENCE, reach: REACH, pain: PAIN };

  var REACH_N = { few: 1, group: 2, most: 3 };
  var PAIN_N = { mild: 1, time: 2, block: 3 };
  var REACH_PHRASE = { few: 'one or two people', group: 'a team or group of people', most: 'most of our users' };
  var PAIN_PHRASE = { mild: 'it is a mild annoyance', time: 'it costs them time', block: 'it blocks them completely' };
  // reach (1-3) x pain (1-3) -> the five labels used in The Cut Line
  var SCORE_TO_RATING = { 1: 1, 2: 1, 3: 2, 4: 3, 6: 4, 9: 5 };
  var RATING = ['', 'Nice to have', 'Helpful', 'Important', 'Very important', 'Critical'];
  var STEP = { forward: 'Take it forward', ask: 'Ask more questions first', notnow: 'Not now' };

  var EXAMPLE = {
    request: 'Can you add a dashboard to the app?',
    asker: 'Priya',
    who: 'Account managers who prepare for customer calls',
    goal: 'Prepare for a customer call without opening five different tools',
    today: 'They copy numbers from several tools into a spreadsheet by hand',
    evidence: 'seen',
    reach: 'group',
    pain: 'time',
    decision: ''
  };

  var $ = function (id) { return document.getElementById(id); };
  var state = blank();

  function blank() {
    var s = { decision: '' };
    FIELDS.forEach(function (k) { s[k] = ''; });
    return s;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function val(k) { return (state[k] || '').trim(); }

  function labelOf(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === v) return list[i][1];
    return '';
  }

  function listJoin(a) {
    if (a.length <= 1) return a.join('');
    if (a.length === 2) return a[0] + ' and ' + a[1];
    return a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1];
  }

  // ---------- storage ----------
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function clean(raw) {
    var out = blank();
    if (!raw || typeof raw !== 'object') return out;
    FIELDS.forEach(function (k) {
      var v = typeof raw[k] === 'string' ? raw[k] : '';
      if (LISTS[k]) {
        var ok = LISTS[k].some(function (p) { return p[0] === v; });
        out[k] = ok ? v : '';
      } else {
        out[k] = v.slice(0, MAXLEN[k]);
      }
    });
    out.decision = STEP[raw.decision] ? raw.decision : '';
    return out;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw === null) { state = clean(EXAMPLE); return; }
    try { state = clean(JSON.parse(raw)); } catch (e) { state = clean(EXAMPLE); }
  }

  // ---------- logic ----------
  function analyze() {
    var evOk = ['few', 'seen', 'data'].indexOf(state.evidence) > -1;
    var reachOk = !!REACH_N[state.reach];
    var painOk = !!PAIN_N[state.pain];
    var checks = [
      { key: 'who', label: 'Who has the problem', short: 'who has the problem', ok: !!val('who'),
        q: 'Who runs into this problem most often?' },
      { key: 'goal', label: "What they're trying to get done", short: 'what they are trying to get done', ok: !!val('goal'),
        q: 'What are they trying to get done when it comes up?' },
      { key: 'today', label: 'What they do today', short: 'what they do today', ok: !!val('today'), optional: true,
        q: 'What do they do today when it comes up?' },
      { key: 'evidence', label: 'Real evidence it matters', short: 'real evidence it matters', ok: evOk,
        q: 'Have you seen this happen, or heard about it from anyone else? Any examples?' },
      { key: 'reach', label: 'How many people are affected', short: 'how many people are affected', ok: reachOk,
        q: 'Roughly how many people run into this?' },
      { key: 'pain', label: 'How bad it is when it happens', short: 'how bad it is', ok: painOk,
        q: 'How much does it get in their way when it happens?' }
    ];

    var suggestion, reason;
    var coreMissing = !val('who') || !val('goal');
    if (coreMissing) {
      suggestion = 'ask';
      reason = "We can't describe the problem yet. We still need to know who has it and what they are trying to get done.";
    } else if (state.reach === 'few' && state.pain === 'mild') {
      suggestion = 'notnow';
      reason = 'Only one or two people are affected, and it is a mild annoyance.';
    } else if (evOk && reachOk && painOk) {
      suggestion = 'forward';
      reason = 'We know who has the problem and what they are trying to do, and there is real evidence that it matters.';
    } else {
      suggestion = 'ask';
      var gaps = checks.filter(function (c) { return !c.ok && !c.optional; }).map(function (c) { return c.short; });
      reason = 'Still unknown: ' + listJoin(gaps) + '.';
    }

    var rating = null;
    if (reachOk && painOk) rating = SCORE_TO_RATING[REACH_N[state.reach] * PAIN_N[state.pain]];

    return {
      hasRequest: !!val('request'),
      checks: checks,
      suggestion: suggestion,
      reason: reason,
      rating: rating,
      effective: state.decision || suggestion
    };
  }

  function summaryRows(a) {
    var rows = [['Request', val('request')]];
    if (val('asker')) rows.push(['Asked by', val('asker')]);
    rows.push(['Who has the problem', val('who')]);
    rows.push(["What they're trying to get done", val('goal')]);
    rows.push(['What they do today', val('today')]);
    rows.push(['How we know', labelOf(EVIDENCE, state.evidence)]);
    rows.push(['How many people', labelOf(REACH, state.reach)]);
    rows.push(['How bad it is', labelOf(PAIN, state.pain)]);
    rows.push(['Next step', STEP[a.effective]]);
    if (a.effective === 'forward' && a.rating) rows.push(['Suggested rating for The Cut Line', RATING[a.rating]]);
    return rows;
  }

  function summaryText(a) {
    var lines = ['Request to Problem', ''];
    summaryRows(a).forEach(function (r) { lines.push(r[0] + ': ' + (r[1] || 'Not known yet')); });
    return lines.join('\n');
  }

  function replyText(a) {
    var eff = a.effective;
    var L = [val('asker') ? 'Hi ' + val('asker') + ',' : 'Hi,', ''];

    if (eff === 'forward') {
      L.push('Thanks for bringing this to me. Here is how I understand it:');
      L.push('- What you asked for: ' + val('request'));
      if (val('who')) L.push('- Who it affects: ' + val('who'));
      if (val('goal')) L.push('- What they are trying to get done: ' + val('goal'));
      if (val('today')) L.push('- What they do today: ' + val('today'));
      L.push('');
      L.push('I think this is worth taking forward. I will weigh it against everything else we are considering and let you know where it lands. If I have misunderstood anything, please tell me.');
    } else if (eff === 'ask') {
      L.push('Thanks for bringing this to me. I want to be sure we solve the right problem before we decide what to do.');
      L.push('');
      var qs = a.checks.filter(function (c) { return !c.ok; }).map(function (c) { return c.q; });
      if (!qs.length) {
        qs = ['Can you share one recent example of when this came up?',
              'What would be different for them if this were solved?'];
      }
      L.push('Could you help me with a few questions?');
      qs.forEach(function (q, i) { L.push((i + 1) + '. ' + q); });
    } else {
      L.push('Thanks for the suggestion ("' + val('request') + '"). I took a careful look at the problem behind it.');
      L.push('');
      var r = REACH_PHRASE[state.reach];
      var p = PAIN_PHRASE[state.pain];
      if (r && p) L.push('From what I know, it affects ' + r + ', and ' + p + '.');
      else if (r) L.push('From what I know, it affects ' + r + '.');
      else if (p) L.push('From what I know, ' + p + '.');
      if (r || p) L.push('');
      L.push('I am not able to fit it into this round, but I have written it down and will look at it again when we plan next. If you learn that more people are affected, or that it is costing more than it looks, tell me and I will take another look.');
    }
    L.push('');
    L.push('Thanks,');
    return L.join('\n');
  }

  // ---------- rendering ----------
  function render() {
    var a = analyze();
    $('resultPrompt').hidden = a.hasRequest;
    $('resultBody').hidden = !a.hasRequest;
    if (!a.hasRequest) return;

    // what we know
    var ul = $('checks');
    ul.textContent = '';
    a.checks.forEach(function (c) {
      var li = el('li', c.ok ? 'ok' : 'gap');
      var mark = el('span', 'mark', c.ok ? '✓' : '?');
      mark.setAttribute('aria-hidden', 'true');
      var text = el('span', 'text');
      text.appendChild(el('span', 'label', c.label));
      text.appendChild(el('span', 'status', c.ok ? 'Known' : (c.optional ? 'Not known yet (helpful, not required)' : 'Not known yet')));
      li.appendChild(mark);
      li.appendChild(text);
      ul.appendChild(li);
    });

    // suggestion
    $('suggestTitle').textContent = 'Suggested next step: ' + STEP[a.suggestion];
    $('suggestReason').textContent = a.reason;

    // decision radios
    ['forward', 'ask', 'notnow'].forEach(function (k) {
      $('dec-' + k).checked = a.effective === k;
      $('tag-' + k).textContent = a.suggestion === k ? 'Suggested' : '';
    });
    $('useSuggestion').hidden = !(state.decision && state.decision !== a.suggestion);

    // summary
    var dl = $('summary');
    dl.textContent = '';
    summaryRows(a).forEach(function (r) {
      var dt = el('dt', null, r[0]);
      var dd = el('dd', r[1] ? null : 'unknown', r[1] || 'Not known yet');
      dl.appendChild(dt);
      dl.appendChild(dd);
    });

    // reply
    $('reply').textContent = replyText(a);

    // what comes next
    var nextText;
    if (a.effective === 'forward') {
      nextText = a.rating
        ? 'Add it to The Cut Line next. Based on how many people are affected and how bad it is, a good starting rating is "' + RATING[a.rating] + '". Change it if you know better.'
        : 'Add it to The Cut Line next. Fill in how many people are affected and how bad it is above to get a suggested rating.';
    } else if (a.effective === 'ask') {
      nextText = 'Send the questions, then come back and fill in what you learn. The suggestion will update.';
    } else {
      nextText = 'Copy the summary and keep it somewhere you will see it at your next planning round, so the idea is not lost.';
    }
    $('nextText').textContent = nextText;
    $('nextLink').hidden = a.effective !== 'forward';
  }

  // ---------- events ----------
  function fillForm() {
    FIELDS.forEach(function (k) { $(k).value = state[k]; });
  }

  function anyAnswers() {
    return FIELDS.some(function (k) { return !!val(k); });
  }

  FIELDS.forEach(function (k) {
    var node = $(k);
    var ev = node.tagName === 'SELECT' ? 'change' : 'input';
    node.addEventListener(ev, function () {
      state[k] = node.value;
      save();
      render();
    });
  });

  document.querySelectorAll('input[name="decision"]').forEach(function (r) {
    r.addEventListener('change', function () {
      if (!r.checked) return;
      state.decision = r.value === analyze().suggestion ? '' : r.value;
      save();
      render();
    });
  });

  $('useSuggestion').addEventListener('click', function () {
    state.decision = '';
    save();
    render();
  });

  $('loadExample').addEventListener('click', function () {
    if (anyAnswers() && !window.confirm('Replace what you have written with the example?')) return;
    state = clean(EXAMPLE);
    fillForm();
    save();
    render();
  });

  $('startOver').addEventListener('click', function () {
    if (anyAnswers() && !window.confirm('Clear everything and start a new request?')) return;
    state = blank();
    fillForm();
    save();
    render();
    $('request').focus();
  });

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
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else {
      fallback();
    }
  }

  $('copySummary').addEventListener('click', function () { copy(summaryText(analyze())); });
  $('copyReply').addEventListener('click', function () { copy(replyText(analyze())); });

  // ---------- start ----------
  function fillSelect(id, list, placeholder) {
    var s = $(id);
    var p = el('option', null, placeholder);
    p.value = '';
    s.appendChild(p);
    list.forEach(function (pair) {
      var o = el('option', null, pair[1]);
      o.value = pair[0];
      s.appendChild(o);
    });
  }
  fillSelect('evidence', EVIDENCE, 'Choose one');
  fillSelect('reach', REACH, 'Choose one');
  fillSelect('pain', PAIN, 'Choose one');

  load();
  fillForm();
  render();

  // Exposed only so the logic can be tested from a script.
  window.__rtp = { analyze: analyze, summaryText: summaryText, replyText: replyText, getState: function () { return state; } };
})();
