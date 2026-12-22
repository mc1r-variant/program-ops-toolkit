/* Tech Term Translator: lookup logic. No DOM. window.TermLookup in the browser, require() in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TermLookup = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // "  Circle   Back! " -> "circle back"
  function normalize(s) {
    return String(s || '').toLowerCase().replace(/[^\p{L}\p{N}.+#\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
  }

  // Edit distance, stopping early once it is clearly above `max`.
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [];
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      var cur = [i];
      var best = cur[0];
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  // Returns { status: 'empty' | 'found' | 'missing', term, text, suggestions: [terms] }
  function lookup(terms, input) {
    var q = normalize(input);
    if (!q) return { status: 'empty', suggestions: [] };
    if (Object.prototype.hasOwnProperty.call(terms, q)) return { status: 'found', term: q, text: terms[q], suggestions: [] };
    var keys = Object.keys(terms);
    var scored = [];
    keys.forEach(function (k) {
      var score = null;
      if (k.indexOf(q) === 0) score = 0;                         // starts with what was typed
      else if (q.length >= 3 && k.indexOf(q) > -1) score = 1;    // contains it
      else if (q.length >= 4 && q.indexOf(k) > -1 && k.length >= 4) score = 2; // typed phrase contains a term
      else {
        var max = q.length <= 4 ? 1 : 2;
        var d = distance(q, k, max);
        if (d <= max) score = 3 + d;                             // a typo away
      }
      if (score !== null) scored.push({ k: k, s: score });
    });
    scored.sort(function (a, b) { return a.s - b.s || a.k.length - b.k.length || (a.k < b.k ? -1 : 1); });
    return { status: 'missing', term: q, suggestions: scored.slice(0, 5).map(function (x) { return x.k; }) };
  }

  // Splits "text [label](https://url) more" into parts. Only https links become links.
  function parseLinks(text) {
    var parts = [];
    var re = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g;
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      if (m.index > last) parts.push({ text: text.slice(last, m.index) });
      parts.push({ text: m[1], href: m[2] });
      last = re.lastIndex;
    }
    if (last < text.length) parts.push({ text: text.slice(last) });
    return parts;
  }

  // Plain text version (links become their labels), for copying.
  function plain(text) {
    return parseLinks(text).map(function (p) { return p.text; }).join('');
  }

  function pickRandom(list, not) {
    if (!list.length) return '';
    if (list.length === 1) return list[0];
    var item;
    do { item = list[Math.floor(Math.random() * list.length)]; } while (item === not);
    return item;
  }

  return { normalize: normalize, distance: distance, lookup: lookup, parseLinks: parseLinks, plain: plain, pickRandom: pickRandom };
}));
