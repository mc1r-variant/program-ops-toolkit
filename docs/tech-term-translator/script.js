/* Tech Term Translator: the page. Glossary in terms.js, matching in lookup.js. */
(function () {
  'use strict';

  var T = window.Toolkit;
  var $ = T.$;
  var el = T.el;
  var D = window.TechTerms;
  var Q = window.TermLookup;
  var lastQuote = '';

  function clippy() {
    lastQuote = Q.pickRandom(D.quotes, lastQuote);
    $('clippy').textContent = '\u201c' + lastQuote + '\u201d';
  }

  // Definitions can hold [label](https://...) links. Anything else is plain text.
  function setAnswer(text) {
    var node = $('answer');
    node.textContent = '';
    Q.parseLinks(text).forEach(function (p) {
      if (p.href) {
        var a = el('a', null, p.text);
        a.href = p.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        node.appendChild(a);
      } else {
        node.appendChild(document.createTextNode(p.text));
      }
    });
  }

  function say(term) {
    var r = Q.lookup(D.terms, term);
    var box = $('resultBox');
    var suggest = $('suggest');
    suggest.hidden = true;
    if (r.status === 'empty') {
      box.hidden = false;
      $('said').textContent = '';
      setAnswer('Type a term first. Try \u201csynergy\u201d or \u201ccircle back\u201d.');
      return;
    }
    box.hidden = false;
    clippy();
    if (r.status === 'found') {
      $('said').textContent = r.term;
      setAnswer(r.text);
      return;
    }
    $('said').textContent = r.term;
    setAnswer('Not in the dictionary yet.' + (r.suggestions.length ? '' : ' Try a simpler word, or tap \u201cSurprise me\u201d.'));
    if (r.suggestions.length) {
      var ul = $('suggestList');
      ul.textContent = '';
      r.suggestions.forEach(function (s) {
        var li = el('li');
        var b = el('button', 'chip', s);
        b.type = 'button';
        b.addEventListener('click', function () { $('term').value = s; say(s); });
        li.appendChild(b);
        ul.appendChild(li);
      });
      suggest.hidden = false;
    }
  }

  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    say($('term').value);
  });

  $('random').addEventListener('click', function () {
    var keys = Object.keys(D.terms);
    var k = Q.pickRandom(keys, Q.normalize($('term').value));
    $('term').value = k;
    say(k);
  });

  var keys = Object.keys(D.terms).sort();
  keys.forEach(function (k) {
    var o = document.createElement('option');
    o.value = k;
    $('termList').appendChild(o);
  });
  $('count').textContent = keys.length + ' terms and counting.';
  clippy();
  $('clippy').textContent = '\u201cIt looks like you\u2019re trying to decode corporate and tech speak\u2026\u201d';
})();
