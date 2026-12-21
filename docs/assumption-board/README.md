# Assumption Board

Every plan rests on things you are taking for granted. List them, find the ones that could hurt you most, and check those first.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/#assumptions)**

> These four tools now live together in **[Decision Flow](../flow/)**, one app that keeps a single list of requests across all four stages. This write-up explains the stage; the old standalone page redirects there, and anything you saved is brought across automatically.


This is stage 3 of the flow: [Request Brief](../request-to-problem/) → [The Cut Line](../the-cut-line/) → **Assumption Board** → [Decision Log](../decision-log/).

## Challenge

Most plans quietly depend on things nobody has checked: that people will use the feature, that the data is available, that nobody needs to approve it. These are rarely written down, so the shaky, high-stakes ones get discovered late, when they are expensive to fix. Writing assumptions down is a start, but a flat list doesn't say which ones to check first.

## What it does

1. You write down an assumption, say how bad it would be if you are wrong (a small problem, a big problem, or it would sink the idea), and how sure you are (a guess, some hints, or solid evidence).
2. The board ranks your assumptions by risk and shows a 3×3 risk map, with the danger zone at the top left.
3. For each one you can note the cheapest way to find out, who will check, and by when. A check-by date that has passed is flagged as overdue.
4. You mark each assumption as not checked, being checked, checked and true, or checked and wrong. Checked ones leave the ranking, and the next riskiest one moves up.

If an assumption turns out to be wrong, the page points you to the [Decision Log](../decision-log/) to record what you will change.

It's written for someone who has never used the word "hypothesis."

## Outcomes it gives you

- A short list of what to check first, instead of an undifferentiated pile
- A picture (the risk map) that makes the conversation about priorities quick
- A reason to pick the cheapest test, not the most thorough one
- A copyable text version for an email or document

## How it decides

Risk is *how bad it is if you are wrong* × *how unsure you are*, each on a three-point scale.

| | Just a guess | Some hints | Solid evidence |
|---|---|---|---|
| **Would sink the idea** | 9, test first | 6, test first | 3, test soon |
| **A big problem** | 6, test first | 4, test soon | 2, low worry |
| **A small problem** | 3, test soon | 2, low worry | 1, low worry |

Ties are broken by how bad the impact is, then by the earlier check-by date, then alphabetically.

## Practices behind it

These are loose inspirations, not a faithful implementation of any one method:

- **Assumption logs (PMI).** Project management commonly keeps a log of assumptions. This version adds ranking and a cheapest test.
- **Risk scoring.** The usual likelihood × impact method. Here "how unsure you are" stands in for likelihood, since the question is whether the assumption holds.
- **Assumption mapping (product discovery).** Plotting assumptions by how much they matter and how much evidence you have, then testing the high-stakes, low-evidence ones first. The risk map is a simplified version.
- **Cheap tests first.** A mock-up or a conversation can often answer a question that a build would answer at a hundred times the cost.

## Design choices, and what I'd test next

- **Three levels, in plain words.** Numbers like "probability 0.7" would imply a precision nobody has.
- **Honesty is the input.** The ranking is only as good as how candidly someone rates "how sure." The README and page say so.
- **One form for adding and editing,** so the page stays simple. The three ratings are also editable right on each card, so re-rating as you learn is quick.
- **Linking is included now:** each assumption can be about one request or idea, and the board can be filtered to a single one. **Not included yet:** linking an assumption to a specific decision, sharing with a team, and a history of how ratings changed. I'd test whether the three-level scale feels too coarse to people who already do this work.

## Feedback wanted

If you do product, project, or program work and you try it, I'd like to hear whether the ranking matched your instinct, and where it didn't.

## Privacy

Everything runs in your browser. Your board is saved in your browser's local storage, together with the rest of Decision Flow, and is never sent anywhere.

## License

MIT
