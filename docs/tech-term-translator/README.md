# Tech Term Translator

A sarcastic glossary for tech and corporate jargon. A side project, and meant to be funny.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/tech-term-translator/)**

## What it does

- Type a buzzword or tool and get a brutally honest translation.
- If you mistype something, it suggests the nearest terms instead of giving up.
- "Surprise me" picks a term for you, and Clippy comments on each one.

## Why it exists

Jargon fatigue is real, and making fun of it is cheaper than a workshop. It is also a small example of lookup logic kept separate from the page, so it can be tested.

## Adding a term

Add one line to [`terms.js`](terms.js): the term in lowercase, then its definition. A definition can contain links written as `[text](https://...)`; only `https` links are turned into links. Keep each term once. The tests in `tests/translator.test.js` fail on duplicates and on unreadable links.

## Notes

- The jokes are about tools, habits and jargon, not people. Tools named here belong to their respective owners.
- Links in definitions point to third-party videos and are not checked automatically, so a link may stop working.

## License

MIT
