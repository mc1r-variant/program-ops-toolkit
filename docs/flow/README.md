# Decision Flow

Take a request from first ask to a finished project in one place: decide what to do, then plan it, track it and report on it.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/)**

## The eight stages

**Decide**

| Stage | Question it answers | Write-up |
|---|---|---|
| 1. Request Brief | What problem is behind this request, and what should we do next? | [Request Brief](../request-to-problem/) |
| 2. The Cut Line | Given the time we have, what fits and what waits? | [The Cut Line](../the-cut-line/) |
| 3. Assumption Board | What are we taking for granted, and which assumption should we check first? | [Assumption Board](../assumption-board/) |
| 4. Decision Log | What did we decide, why, and when do we look again? | [Decision Log](../decision-log/) |

**Deliver**

| Stage | Question it answers |
|---|---|
| 5. Project Plan | Who runs it, by when, and what are the milestones? |
| 6. Task Board | What is to do, in progress, blocked and done, and what is late? |
| 7. Risks & Issues | What could go wrong, what already has, what are we waiting on, and what will we do about each? |
| 8. Status Report | How is it going, in a form I can send? |

Each stage works on its own. They are one app because the same thing runs through all of them: a request becomes an idea on the Cut Line, gets assumptions written about it, ends up as a decision, and then becomes a project. Before this, each stage was a separate page and the handoff was a few words in a link. Now it is one list.

## What carries from stage to stage

- A request you write a brief for appears on The Cut Line under "From your requests", with the brief's suggested rating already chosen. You add the days of work and it joins the ranking.
- Anything on the Cut Line can have assumptions. The "Assumptions" button on a card opens the board filtered to that idea.
- A decision can be about one request or idea. When you arrive from the Assumption Board, the decision's reason starts from what you checked ("Checked and true: ..." or "Turned out wrong: ...").
- Search in the Decision Log also matches the name of the idea a decision is about.
- Requests that made the cut are offered on the Project Plan under "Ready to start". The project takes its name, goal and sponsor from the brief, and a finish date from the size you gave it on the Cut Line.
- A project shows the decisions behind it and how many assumptions are still unchecked. On Risks & Issues, each unchecked assumption can be turned into a risk in one click, with likelihood from how sure you were and impact from how bad it would be.
- "Copy the whole journey" on a request gives one plain-text summary: the brief, where it landed on the Cut Line, its assumptions, its decisions, and how the project is going.

## How the delivery stages work

- **A project** has an owner, a sponsor, dates and a status. A project can come from a request or stand alone. You can run several and switch between them with the project picker.
- **Milestones** are points you can say yes or no to. Their progress is the share of their tasks that are done. The timeline above them is a picture of the list below it.
- **Tasks** are in four columns. Overdue and blocked ones sort to the top of their column. Each card has quick buttons (Start, Done, Unblock, Reopen) and a status menu, so everything can be done without dragging.
- **Risks, issues and dependencies** share one log. Priority is likelihood times impact, on the same 1 to 9 scale as the Assumption Board; 6 and over is high priority. An issue is already happening and a dependency is a fact, so only risks ask how likely they are.
- **Status Report** drafts an update from the data: what finished since the last update, what is due in the next two weeks, and what needs attention. The overall status is suggested from simple rules and you can change it:
  - *Off track* when a milestone is more than 7 days late, the target finish has passed, three or more tasks are overdue, or there is an open issue with high impact.
  - *At risk* when anything is overdue or blocked, a milestone is late, or a risk or dependency is high priority.
  - *On track* otherwise.
  
  Your edits are kept until you ask for a fresh draft. Saved updates build a history, with a row of dots showing the trend.

## Your data

Everything, from the first brief to the latest status update, is saved in your browser's local storage under one key, `program-ops-toolkit:v1`. Exports from before the delivery stages existed still import: they simply have no projects. Nothing is sent anywhere. Because it lives in one browser:

- **Export** writes everything to a JSON file, and **Import** restores it, so you can back up or move to another computer.
- If you have it open in two tabs, a change in one shows up in the other.
- Removing a request keeps its assumptions, decisions and projects, but unlinks them. Removing a project removes its milestones, tasks, risks and updates after asking.

On first load there is a worked example: one idea, the call-prep view for account managers, running through all eight stages, from the brief to a project that is already underway. A banner offers to clear it.

### If you used the earlier standalone tools

The first time Decision Flow opens and finds no data of its own, it brings across what the old tools saved (`request-brief`, `the-cut-line`, `assumption-board`, `decision-log`): ideas become items on the list with the same ranking and capacity, the old brief becomes a request, and assumptions and decisions come across unlinked. The old keys are left untouched.

## Design choices, and what I'd test next

- **One list, not four.** The costly part of the old flow was re-entering context at each step. The test is whether people now carry a request all the way to a decision, rather than stopping after the Cut Line.
- **The example is a story, not four unrelated samples.** It shows the connections without you having to build them first.
- **Order on the Cut Line is stored per idea,** so moving things around there does not reshuffle your request list.
- **Status is suggested, not decided.** The rules are deliberately simple and visible, so you can see why it says amber and overrule it. A tool that quietly decides a project is green is worse than none.
- **No drag and drop.** Quick buttons and a menu work with a keyboard and a screen reader, and keep the code small. Drag and drop is a reasonable thing to add on top.
- **Not included yet:** sharing with a team, a history of edits, task dependencies, effort estimates per task, a Gantt chart, recurring status reports and reminders. Team tracking would need a server or a link to something like GitHub issues, which this deliberately does not do. Team tracking would need a server or a link to something like GitHub issues, which this deliberately does not do.

## Development

No build step and no dependencies. The rules (cleaning, ranking, project health, status drafts) are in [`logic.js`](logic.js) with no access to the page, so they can be tested on their own:

```
node --test
```

The first four stages are in [`flow.js`](flow.js) and the delivery stages are in [`delivery.js`](delivery.js); shared styles and helpers are in [`../assets/`](../assets/).

## License

MIT
