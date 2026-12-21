# The Cut Line

A tiny prioritization tool. List what you'd like to do, say how much time you have, and see what makes the cut.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/#cut)**

> These four tools now live together in **[Decision Flow](../flow/)**, one app that keeps a single list of requests across all four stages. This write-up explains the stage; the old standalone page redirects there, and anything you saved is brought across automatically.


## Challenge

Product and program teams almost always have more ideas than time. Scoring ideas helps, but the scores usually ignore how much the team can actually deliver, so the plan quietly promises too much. The conversation that should happen ("what are we *not* doing?") never gets a clear picture to talk about.

## What it does

1. You add ideas, each with how much it would help (five plain-language levels) and how many days of work it would take.
2. You enter how many days of work your team has.
3. The tool ranks the ideas by value for the effort, adds up the days from the top, and draws a line where time runs out.

Everything above the line fits. Everything below waits for next time. If you disagree with the order, move items with the arrows and the line moves with them. You can copy the result as plain text to paste into an email or doc.

It is meant to be understandable by someone who has never heard the words "backlog" or "prioritization framework."

## Outcomes it gives you

- A visible answer to "what fits?" instead of a long ranked list with no limit
- A shared picture for trade-off conversations ("if we add this, what drops below the line?")
- A starting point that is quick to change, because the only inputs are help, days, and capacity

## Practices behind it

- **Value for the effort.** The default order divides how much an idea helps by the days it takes. This is a simplified cousin of weighted shortest job first (WSJF), an Agile prioritization method, which also weighs urgency and risk reduction. This tool leaves those out on purpose.
- **Plan against capacity.** Scrum teams forecast work against what the team can really do in a period. The cut line is that idea made visible.
- **Scope versus time and resources.** In traditional project management, adding scope means adding time or people. The line makes that trade-off concrete.

## Design choices, and what I'd test next

- **A strict line.** The line stops at the first idea that doesn't fit, even if a smaller idea further down would. This is easier to explain than best-fit packing. The tool points out when days are left over so the person can decide.
- **No jargon, no scoring formulas to learn.** Five labels instead of numbers, and "days of work" instead of points.
- **Manual override.** Numbers can't know that something is urgent or depends on something else, so people can reorder.
- **Not included yet:** confidence in the estimates, dependencies between ideas, and saving more than one list. These are the first things I'd test with real product managers.

## Feedback wanted

If you're a product or program manager and you try this, I'd like to hear what's confusing, what's missing, and what you'd change.

## Privacy

Everything runs in your browser. Your list is saved in your browser's local storage, together with the rest of Decision Flow, and is never sent anywhere.

## License

MIT
