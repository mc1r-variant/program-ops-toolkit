# Request to Problem

Someone asked for something. Before you say yes or no, find out what problem they are really trying to solve.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/request-to-problem/)**

This is step 1 of a four-step flow: **Request to Problem** → [The Cut Line](../the-cut-line/) → [Assumption Board](../assumption-board/) → [Decision Log](../decision-log/).

## Challenge

People rarely ask for a problem to be solved. They ask for a solution: "add a dashboard," "make it export to Excel," "we need a mobile app." Saying yes builds the wrong thing. Saying no feels dismissive. Asking questions can feel like stalling, partly because it's hard to know which questions to ask.

## What it does

1. You write down the request the way it was asked.
2. You answer a few plain questions: who has the problem, what they are trying to get done, what they do today, how you know it's real, how many people run into it, and how bad it is. Blank answers are fine.
3. The tool shows what you know and what is still missing, suggests a next step, writes a short plain-language summary, and drafts a reply you can edit and send.

The three possible next steps are **Take it forward**, **Ask more questions first**, and **Not now**. The tool suggests one, and you can override it. The draft reply changes to match: a restatement of the problem, a short list of questions, or a respectful "not this round."

It's written for someone who has never used the words "discovery" or "problem statement."

## Outcomes it gives you

- A request turned into a problem you can describe in a few lines
- A clear list of what you still don't know, with the questions already written
- A reply that is easy to send, including when the answer is "not now"
- A suggested rating you can carry into [The Cut Line](../the-cut-line/)

## How it decides

| | Mild annoyance | Costs them time | Blocks them completely |
|---|---|---|---|
| **One or two people** | Nice to have | Nice to have | Helpful |
| **A team or group** | Nice to have | Important | Very important |
| **Most of our users** | Helpful | Very important | Critical |

That table gives the rating suggested for The Cut Line. It uses the same five labels The Cut Line uses.

The suggestion rules are deliberately few:

- Don't know **who** has the problem or **what they're trying to do** → ask more questions.
- Only **one or two people** are affected and it's a **mild annoyance** → not now.
- Real evidence (at least "a few people have mentioned it") plus a known number of people and how bad it is → take it forward.
- Anything else → ask more questions, listing exactly what's missing.

"What they do today" is helpful but not required, since "nothing" is a legitimate answer.

## Practices behind it

These are loose inspirations, not a faithful implementation of any one method:

- **Change request evaluation (PMI).** Project management treats a request as something to assess before accepting, not an automatic task.
- **Definition of ready (Agile).** Teams often agree an item should be understood well enough before it enters a backlog. The checklist is a small version of that.
- **Jobs to be done.** "What are they trying to get done?" comes from that way of thinking about product problems.
- **Evidence over opinion.** The "how do you know" question separates one loud request from something you've seen several times.

## Design choices, and what I'd test next

- **A suggestion, not a verdict.** Some requests matter for reasons a form can't see, like a key customer or a deadline. The override is there for that.
- **The reply is half the product.** Asking questions and saying "not now" are the moments most people handle badly, so the draft is built in.
- **Coarse answers on purpose.** Three levels for reach and for pain, instead of numbers nobody can justify.
- **Not included yet:** handling several requests at once, filling in The Cut Line automatically, and sharing with a team. I'd test whether the questions feel natural to people outside product work, and whether the "not now" rule is too blunt.

## Feedback wanted

If you work in product or program management and you try it, I'd like to hear which question felt useless, which one is missing, and whether you'd actually send the drafted reply.

## Privacy

Everything runs in your browser. What you type is saved in your browser's local storage and is never sent anywhere.

## License

MIT
