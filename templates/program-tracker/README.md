# Program Tracker template

A lightweight way to track deliverables, schedules and dependencies day to day, for a small technical or research program. Built for GitHub Projects, written so it can move to other tools.

## The problem

Deliverables, partner check-ins, contracts and invoices tend to live in different places. Slippage is noticed late, especially when one item quietly waits on another.

## What is here

| File | Use it for |
|---|---|
| [SPEC.md](SPEC.md) | The tracker in plain terms: items, fields, stages, rules |
| [github-setup.md](github-setup.md) | Building it in GitHub Projects |
| [status-report.md](status-report.md) | Weekly and funder updates |
| [platforms/trello.md](platforms/trello.md) | Adapting it to Trello |
| [platforms/jira.md](platforms/jira.md) | Adapting it to Jira |

## Daily and weekly routine

| When | Do this |
|---|---|
| Daily (10 min) | Check the **Overdue**, **Due this week** and **Check in** views. Update Status, Health and notes. |
| After technical meetings | Add action items with an owner and a due date. |
| Weekly | Review **Board** and **Gaps**. Walk the blocked items. Send the status report. |
| Monthly or quarterly | Check each objective has a next deliverable. Send the funder update. |

## Design choices

- **Four item types, four statuses.** Contract and invoice steps go in one extra field, so the board stays simple.
- **Health is a human call.** Someone marks an item At risk or Blocked. Nothing calculates it.
- **No automation to start.** Saved views do the daily work. Add scripts once the routine is in use.

## Limits

- An indirect slip (C waits on B, which waits on A, which is late) is not flagged for you. Follow the "blocked by" links in the weekly review.
- All names and dates in the sample data are made up. Do not put amounts, contract terms or contact details in a public repository.
