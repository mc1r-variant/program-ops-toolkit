# Request Brief

Someone asked for something. Turn that request into a reusable brief before deciding whether to explore it, learn more, or defer it.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/#brief)**

> These four tools now live together in **[Decision Flow](../flow/)**, one app that keeps a single list of requests across all four stages. This write-up explains the stage; the old standalone page redirects there, and anything you saved is brought across automatically.


This is stage 1 of the flow: **Request Brief** → [The Cut Line](../the-cut-line/) → [Assumption Board](../assumption-board/) → [Decision Log](../decision-log/).

## Challenge

People often ask for solutions rather than describing the problem. Saying yes too quickly can build the wrong thing, while saying no or asking questions can feel dismissive.

## What it does

1. Captures the original request and who made it.
2. Frames who has the problem, what they are trying to accomplish, what they do today, and how success would look.
3. Records evidence, reach, impact, timing, and an optional review date.
4. Produces a copyable Request Brief and a draft stakeholder reply.
5. Suggests one of three next steps: **Explore further**, **Learn before deciding**, or **Defer**.

## Outputs

- A plain-language brief to share or keep as an intake record
- A specific list of unknowns and suggested questions
- A suggested triage rating that can be carried into The Cut Line
- A stakeholder response that reflects the selected next step

## How it decides

| | Mild annoyance | Costs them time | Blocks them completely |
|---|---|---|---|
| **One or two people** | Nice to have | Nice to have | Helpful |
| **A team or group** | Nice to have | Important | Very important |
| **Most of our users** | Helpful | Very important | Critical |

The suggestion rules are deliberately simple:

- If who has the problem or what they are trying to do is unknown, suggest learning before deciding.
- If one or two people are affected and the pain is mild, suggest deferring.
- If evidence, reach, and impact are known, suggest exploring further.
- Otherwise, list the specific information still missing.

A suggested rating is only a starting point. Timing, risk, strategy, customer commitments, and other context can change the decision. Exploring further is not a commitment to deliver a solution.

## Practices behind it

These are loose inspirations, not faithful implementations of any one method:

- **Change request evaluation:** assess requests rather than accepting them automatically.
- **Evidence over opinion:** distinguish firsthand evidence from a single request or anecdote.
- **Jobs to be done:** understand what the affected person is trying to accomplish.
- **Definition of ready:** make gaps visible before work is treated as ready.

## Design choices and what to test

- **The brief is the primary artifact.** It can be copied into an email, planning note, or decision record.
- **Discovery is distinct from delivery.** Explore further means investigate or test assumptions, not approve a build.
- **Success is explicit.** The brief asks what change would show that the underlying problem is solved.
- **Timing is visible but not a promise.** A known date or event informs triage; an optional review date helps deferred work stay visible.
- **The Cut Line handoff** is the same request, not a copy. A request you decide to explore appears in The Cut Line's "From your requests" panel with the suggested rating already chosen, and you add the days of work. Effort stays blank because this tool cannot estimate delivery work.
- **Not included yet:** multi-request portfolio management, team sharing, and a formal response-time SLA.

## Privacy

Everything runs in your browser. Inputs are saved in your browser's local storage with the rest of Decision Flow and are not sent to a server. Answers saved by the earlier standalone versions are migrated locally the first time Decision Flow opens.

## License

MIT
