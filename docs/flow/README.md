# Decision Flow

Take a request from first ask to recorded decision in one place.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/)**

## The four stages

| Stage | Question it answers | Write-up |
|---|---|---|
| 1. Request Brief | What problem is behind this request, and what should we do next? | [Request Brief](../request-to-problem/) |
| 2. The Cut Line | Given the time we have, what fits and what waits? | [The Cut Line](../the-cut-line/) |
| 3. Assumption Board | What are we taking for granted, and which assumption should we check first? | [Assumption Board](../assumption-board/) |
| 4. Decision Log | What did we decide, why, and when do we look again? | [Decision Log](../decision-log/) |

Each stage works on its own. They are one app because the same thing runs through all four: a request becomes an idea on the Cut Line, gets assumptions written about it, and ends up as a decision. Before this, each stage was a separate page and the handoff was a few words in a link. Now it is one list.

## What carries from stage to stage

- A request you write a brief for appears on The Cut Line under "From your requests", with the brief's suggested rating already chosen. You add the days of work and it joins the ranking.
- Anything on the Cut Line can have assumptions. The "Assumptions" button on a card opens the board filtered to that idea.
- A decision can be about one request or idea. When you arrive from the Assumption Board, the decision's reason starts from what you checked ("Checked and true: ..." or "Turned out wrong: ...").
- Search in the Decision Log also matches the name of the idea a decision is about.
- "Copy the whole journey" on a request gives one plain-text summary: the brief, where it landed on the Cut Line, its assumptions, and its decisions.

## Your data

Everything is saved in your browser's local storage under one key, `program-ops-toolkit:v1`. Nothing is sent anywhere. Because it lives in one browser:

- **Export** writes everything to a JSON file, and **Import** restores it, so you can back up or move to another computer.
- If you have it open in two tabs, a change in one shows up in the other.
- Removing a request keeps its assumptions and decisions, but unlinks them.

On first load there is a worked example: one idea, the call-prep view for account managers, running through all four stages. A banner offers to clear it.

### If you used the earlier standalone tools

The first time Decision Flow opens and finds no data of its own, it brings across what the old tools saved (`request-brief`, `the-cut-line`, `assumption-board`, `decision-log`): ideas become items on the list with the same ranking and capacity, the old brief becomes a request, and assumptions and decisions come across unlinked. The old keys are left untouched.

## Design choices, and what I'd test next

- **One list, not four.** The costly part of the old flow was re-entering context at each step. The test is whether people now carry a request all the way to a decision, rather than stopping after the Cut Line.
- **The example is a story, not four unrelated samples.** It shows the connections without you having to build them first.
- **Order on the Cut Line is stored per idea,** so moving things around there does not reshuffle your request list.
- **Not included yet:** sharing with a team, a history of edits, and linking an assumption to a specific decision. Team tracking would need a server or a link to something like GitHub issues, which this deliberately does not do.

## Development

No build step and no dependencies. The decision logic is in [`logic.js`](logic.js) with no access to the page, so it can be tested on its own:

```
node --test
```

The page is [`flow.js`](flow.js); shared styles and helpers are in [`../assets/`](../assets/).

## License

MIT
