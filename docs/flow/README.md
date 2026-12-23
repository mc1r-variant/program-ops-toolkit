# From Intake to Delivery

Take a request from first ask to a finished project in one place: decide what to do, then plan it, track it and report on it.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/)**

Everything runs in your browser. Nothing is sent anywhere.

## The eight stages

**Decide**

| Stage | Question it answers |
|---|---|
| 1. Request Brief | What problem is behind this request, and what should we do next? |
| 2. The Cut Line | Given the time we have, what fits and what waits? |
| 3. Assumption Board | What are we taking for granted, and which assumption should we check first? |
| 4. Decision Log | What did we decide, why, and when do we look again? |

**Deliver**

| Stage | Question it answers |
|---|---|
| 5. Project Plan | Who runs it, by when, and what are the milestones? |
| 6. Task Board | What is to do, in progress, blocked and done, and what is late? |
| 7. Risks & Issues | What could go wrong, what already has, what are we waiting on, and what will we do about each? |
| 8. Status Report | How is it going, in a form I can send? |

It is one app because the same thing runs through all of it: a request becomes an idea on the Cut Line, gets assumptions written about it, ends up as a decision, and then becomes a project. Each stage also has a "How it works" section inside the app.

## What carries from stage to stage

- A request you write a brief for appears on The Cut Line under "From your requests", with the brief's suggested rating already chosen. You add the days of work and it joins the ranking.
- Anything on the Cut Line can have assumptions. The "Assumptions" button on a card opens the board filtered to that idea.
- A decision can be about one request or idea. When you arrive from the Assumption Board, the decision's reason starts from what you checked ("Checked and true: ..." or "Turned out wrong: ...").
- Search in the Decision Log also matches the name of the idea a decision is about.
- Requests that made the cut are offered on the Project Plan under "Ready to start". The project takes its name, goal and sponsor from the brief, and a finish date from the size you gave it on the Cut Line.
- A project shows the decisions behind it and how many assumptions are still unchecked. On Risks & Issues, each unchecked assumption can be turned into a risk in one click, with likelihood from how sure you were and impact from how bad it would be.
- "Copy the whole journey" on a request gives one plain-text summary: the brief, where it landed on the Cut Line, its assumptions, its decisions, and how the project is going.

## Why each stage works the way it does

### 1. Request Brief

**The problem.** People ask for solutions rather than describing the problem. Saying yes too quickly can build the wrong thing, while saying no or asking questions can feel dismissive.

**What it does.** It captures the request and who made it, then frames who has the problem, what they are trying to accomplish, what they do today and how success would look. It records evidence, reach, impact, timing and an optional review date. It produces a copyable brief, a list of the specific unknowns, and a draft reply to the stakeholder. It suggests one of three next steps: **Explore further**, **Learn before deciding** or **Defer**.

**How it decides.** The suggested rating comes from reach and pain:

| | Mild annoyance | Costs them time | Blocks them completely |
|---|---|---|---|
| **One or two people** | Nice to have | Nice to have | Helpful |
| **A team or group** | Nice to have | Important | Very important |
| **Most of our users** | Helpful | Very important | Critical |

The suggestion rules are deliberately simple:

- If who has the problem or what they are trying to do is unknown, suggest learning before deciding.
- If one or two people are affected and the pain is mild, suggest deferring.
- If evidence, reach and impact are known, suggest exploring further.
- Otherwise, list the specific information still missing.

A suggested rating is only a starting point. Timing, risk, strategy and customer commitments can change the decision. Exploring further is not a commitment to deliver.

**Practices behind it** (loose inspirations, not faithful implementations): change request evaluation, evidence over opinion (firsthand evidence versus a single anecdote), jobs to be done, and definition of ready.

**Design choices.** The brief is the primary artifact, so it can be pasted into an email or a planning note. Discovery is kept distinct from delivery: "explore further" means investigate, not approve a build. Success is explicit, because the brief asks what change would show the problem is solved. Effort is left blank on purpose, since this stage cannot estimate delivery work.

### 2. The Cut Line

**The problem.** Teams almost always have more ideas than time. Scoring ideas helps, but the scores usually ignore how much the team can deliver, so the plan quietly promises too much. The conversation that should happen ("what are we *not* doing?") never gets a clear picture to talk about.

**What it does.** You add ideas, each with how much it would help (five plain-language levels) and how many days of work it would take, and say how many days your team has. It ranks ideas by value for the effort, adds up the days from the top, and draws a line where time runs out. Everything above the line fits. Everything below waits. If you disagree with the order, move items with the arrows and the line moves with them.

**Practices behind it.** *Value for the effort:* the default order divides how much an idea helps by the days it takes, a simplified cousin of weighted shortest job first (WSJF), which also weighs urgency and risk reduction. This leaves those out on purpose. *Plan against capacity:* Scrum teams forecast against what the team can really do, and the line makes that visible. *Scope versus time and resources:* adding scope means adding time or people, and the line makes that trade-off concrete.

**Design choices.** The line is strict: it stops at the first idea that does not fit, even if a smaller one further down would. That is easier to explain than best-fit packing, and the tool points out when days are left over. There are five labels instead of numbers, and "days of work" instead of points. Manual reordering exists because numbers cannot know that something is urgent or depends on something else. Manual order is stored per idea, so moving things around does not reshuffle your request list.

### 3. Assumption Board

**The problem.** Most plans quietly depend on things nobody has checked: that people will use the feature, that the data is available, that nobody needs to approve it. They are rarely written down, so the shaky, high-stakes ones are discovered late, when they are expensive to fix. A flat list does not say which to check first.

**What it does.** You write down an assumption, say how bad it would be if you are wrong (a small problem, a big problem, or it would sink the idea) and how sure you are (a guess, some hints, or solid evidence). The board ranks assumptions by risk and shows a 3×3 risk map with the danger zone at the top left. For each one you can note the cheapest way to find out, who will check, and by when. You mark each as not checked, being checked, checked and true, or checked and wrong. Checked ones leave the ranking and the next riskiest moves up. If one turns out wrong, the page points you to the Decision Log.

**How it decides.** Risk is *how bad it is if you are wrong* × *how unsure you are*, each on a three-point scale:

| | Just a guess | Some hints | Solid evidence |
|---|---|---|---|
| **Would sink the idea** | 9, test first | 6, test first | 3, test soon |
| **A big problem** | 6, test first | 4, test soon | 2, low worry |
| **A small problem** | 3, test soon | 2, low worry | 1, low worry |

Ties are broken by how bad the impact is, then by the earlier check-by date, then alphabetically.

**Practices behind it** (loose inspirations): assumption logs from project management, likelihood × impact risk scoring (here "how unsure you are" stands in for likelihood), assumption mapping from product discovery, and testing the cheapest thing first, since a mock-up or a conversation can answer what a build would answer at a hundred times the cost.

**Design choices.** Three levels in plain words, because "probability 0.7" would imply a precision nobody has. The ranking is only as good as how candidly someone rates "how sure". Each assumption can be about one request or idea.

### 4. Decision Log

**The problem.** Decisions get made in meetings and chat threads and the reasons disappear. Months later people either re-argue something already settled, or keep following a decision long after the facts behind it changed. Nobody wrote it down somewhere they could find it again.

**What it does.** You record the decision, why you made it, what else you considered, what would change your mind, and who owns it. You say how hard it is to undo (easy, possible but costly, or hard) and pick a date to look at it again. Decisions whose date has arrived rise to a "Due for a second look" group at the top. On a due decision, **Still holds** sets a new date three months out, or you can mark it replaced or dropped. You can search, copy one decision or the whole log as text, and edit anything.

**How it decides what is due.** A decision is due when it is *in effect*, has a second-look date, and that date is today or earlier. Due decisions are listed most overdue first. A decision with no date is never flagged, and the card says so as a nudge to add one.

**Practices behind it** (loose inspirations): decision logs from project management, architecture decision records, one-way and two-way doors (easy-to-reverse decisions can be made quickly, hard ones deserve more care), and revisiting on a schedule.

**Design choices.** Only the decision itself is required; a missing reason shows "No reason written down yet" instead of blocking you. The review date is the feature: without it this is just a notes page.

### 5 to 8. The delivery stages

- **A project** has an owner, a sponsor, dates and a status. It can come from a request or stand alone. You can run several and switch between them with the project picker.
- **Milestones** are points you can say yes or no to. Their progress is the share of their tasks that are done. The timeline above them is a picture of the list below it.
- **Tasks** are in four columns. Overdue and blocked ones sort to the top of their column, and Blocked and In progress are shown first so a long To do list cannot push them off screen. Each card has quick buttons (Start, Done, Unblock, Reopen) and a status menu, so everything can be done without dragging.
- **Risks, issues and dependencies** share one log. Priority is likelihood times impact, on the same 1 to 9 scale as the Assumption Board; 6 and over is high priority. An issue is already happening and a dependency is a fact, so only risks ask how likely they are.
- **Status Report** drafts an update from the data: what finished since the last update, what is due in the next two weeks, and what needs attention. The overall status is suggested from simple rules, and you can change it:
  - *Off track* when a milestone is more than 7 days late, the target finish has passed, three or more tasks are overdue, or there is an open issue with high impact.
  - *At risk* when anything is overdue or blocked, a milestone is late, or a risk or dependency is high priority.
  - *On track* otherwise.

  Your edits are kept until you ask for a fresh draft. Saved updates build a history, with a row of dots showing the trend.

## Your data

Everything, from the first brief to the latest status update, is saved in your browser's local storage under one key, `program-ops-toolkit:v1`. Nothing is sent anywhere. Because it lives in one browser:

- **Export** writes everything to a JSON file, and **Import** restores it, so you can back up or move to another computer. Exports from before the delivery stages existed still import: they simply have no projects.
- If you have it open in two tabs, a change in one shows up in the other.
- Removing a request keeps its assumptions, decisions and projects, but unlinks them. Removing a project removes its milestones, tasks, risks and updates after asking.

On first load there is a worked example: one idea, the call-prep view for account managers, running through all eight stages, from the brief to a project that is already underway. A banner offers to clear it.

## What I'd test next

- **One list, not eight pages.** The costly part of the old separate tools was re-entering context at each step. The test is whether people carry a request all the way through, rather than stopping after the Cut Line.
- **Status is suggested, not decided.** The rules are visible, so you can see why it says amber and overrule it. A tool that quietly decides a project is green is worse than none.
- **No drag and drop.** Buttons and a menu work with a keyboard and a screen reader and keep the code small. Drag and drop is a reasonable thing to add on top.
- **Not included yet:** sharing with a team, a history of edits, task dependencies, effort estimates per task, a Gantt chart, recurring reports and reminders. Team tracking would need a server or a link to something like GitHub issues, which this deliberately does not do.

If you do product, project or program work and you try it, I'd like to hear where the ranking and the status suggestions did not match your instinct.

## Development

No build step and no dependencies. The rules (cleaning, ranking, project health, status drafts) are in [`logic.js`](logic.js) with no access to the page, so they can be tested on their own:

```
node --test
```

The first four stages are in [`flow.js`](flow.js) and the delivery stages are in [`delivery.js`](delivery.js); shared styles and helpers are in [`../assets/`](../assets/).

The old standalone addresses (`/request-to-problem/`, `/the-cut-line/`, `/assumption-board/`, `/decision-log/`) are one-page redirects to the matching stage, so links shared earlier keep working.

## License

MIT
