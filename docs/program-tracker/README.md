# Program Tracker

A lightweight, day-to-day tracker for a small technical or research program.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/program-tracker/)**

## Challenge

Deliverables, partner check-ins, contracts and invoices tend to live in different places. Slippage is noticed late, especially when one item quietly waits on another.

## What it does

- Tracks deliverables, action items, contracts and invoices, each with the stages that fit it
- Records owner, due date, objective (OKR), partner, next check-in, and what "done" looks like
- Links items that wait on each other, and blocks circular links
- Puts what needs attention at the top: overdue, due within 7 days, waiting, at risk, check-in due, missing owner or date
- Flags an item as at risk when something upstream of it is overdue or due later than it is
- Writes a status report for internal leadership, or a shorter one for funders (deliverables only, without owners or notes)
- Downloads a JSON backup or a CSV

## A simple routine

| When | Do this |
|---|---|
| Daily (10 min) | Work through **Needs attention today**. Update statuses and notes. |
| After technical meetings | Add action items with an owner and date. |
| Weekly | Check every objective has a next deliverable. Copy the internal report. Download a backup. |
| Monthly or quarterly | Copy the funder report and edit it before sending. |

## Limits

- One person, one browser. There are no accounts, shared editing or reminders. To hand it over, send the backup file.
- Data is kept in the browser's local storage, which can be cleared. Keep backups.
- Do not commit backups with real contract, invoice or partner details to a public repository.
- The funder report still shows titles, statuses, dates and objectives. Read it before you send it.

## Privacy

Everything runs in your browser. Nothing is sent anywhere. The example data is made up.

## License

MIT
