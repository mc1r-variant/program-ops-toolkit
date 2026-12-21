// Run with: node --test
// Covers the Tech Term Translator's data and matching.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../docs/tech-term-translator/terms.js');
const Q = require('../docs/tech-term-translator/lookup.js');

test('every term is lowercase, has a real definition, and appears once in the source', () => {
  const src = fs.readFileSync(path.join(__dirname, '../docs/tech-term-translator/terms.js'), 'utf8');
  const keys = Object.keys(D.terms);
  assert.ok(keys.length > 150);
  keys.forEach((k) => {
    assert.equal(k, k.toLowerCase(), 'lowercase: ' + k);
    assert.equal(k, k.trim().replace(/\s+/g, ' '), 'tidy spacing: ' + k);
    assert.ok(D.terms[k].length > 8, 'definition: ' + k);
  });
  const raw = [...src.matchAll(/^\s{2}"([^"]+)":/gm)].map((m) => m[1]);
  const dup = raw.filter((k, i) => raw.indexOf(k) !== i);
  assert.deepEqual(dup, [], 'duplicate keys: ' + dup.join(', '));
});

test('every term can actually be found by typing it (the capitalised key used to be unreachable)', () => {
  Object.keys(D.terms).forEach((k) => {
    const r = Q.lookup(D.terms, k);
    assert.equal(r.status, 'found', k);
    assert.equal(r.text, D.terms[k]);
  });
  assert.equal(Q.lookup(D.terms, 'Windows 95 Launch').status, 'found');
});

test('typing is forgiving about case, spacing and punctuation', () => {
  assert.equal(Q.lookup(D.terms, '  Circle   BACK!! ').term, 'circle back');
  assert.equal(Q.lookup(D.terms, 'Microsoft Teams?').status, 'found');
  assert.equal(Q.lookup(D.terms, 'monday.com').status, 'found');
  assert.equal(Q.lookup(D.terms, '').status, 'empty');
  assert.equal(Q.lookup(D.terms, '   ').status, 'empty');
});

test('misses suggest near matches instead of a dead end', () => {
  const typo = Q.lookup(D.terms, 'synergi');
  assert.equal(typo.status, 'missing');
  assert.ok(typo.suggestions.includes('synergy'));
  const partial = Q.lookup(D.terms, 'stake');
  assert.ok(partial.suggestions.includes('stakeholder'));
  const none = Q.lookup(D.terms, 'qqqqzzzz');
  assert.deepEqual(none.suggestions, []);
  // inherited object keys are not terms
  assert.equal(Q.lookup(D.terms, 'constructor').status, 'missing');
  assert.equal(Q.lookup(D.terms, '__proto__').status, 'missing');
});

test('links: only https links are made, and the rest stays text', () => {
  const parts = Q.parseLinks('Hello [world](https://example.com/a?b=1) and [bad](javascript:alert(1)) end');
  assert.deepEqual(parts[0], { text: 'Hello ' });
  assert.deepEqual(parts[1], { text: 'world', href: 'https://example.com/a?b=1' });
  assert.ok(parts.slice(2).every((p) => !p.href));
  assert.ok(parts.map((p) => p.text).join('').includes('[bad](javascript:alert(1))'));
  assert.equal(Q.plain('a [b](https://x.y) c'), 'a b c');
});

test('every link in the glossary is a well-formed https link', () => {
  let count = 0;
  Object.values(D.terms).forEach((text) => {
    Q.parseLinks(text).forEach((p) => { if (p.href) { count += 1; assert.doesNotThrow(() => new URL(p.href)); assert.equal(new URL(p.href).protocol, 'https:'); } });
    assert.ok(!/\]\(/.test(Q.plain(text)), 'unparsed link in: ' + text);
  });
  assert.ok(count >= 5);
});

test('the glossary keeps to its brief: no named public figures', () => {
  assert.equal(Object.prototype.hasOwnProperty.call(D.terms, 'trump'), false);
});

test('random pick avoids repeating the last one', () => {
  for (let i = 0; i < 50; i++) assert.notEqual(Q.pickRandom(['a', 'b', 'c'], 'a'), 'a');
  assert.equal(Q.pickRandom(['only'], 'only'), 'only');
  assert.equal(Q.pickRandom([], 'x'), '');
});
