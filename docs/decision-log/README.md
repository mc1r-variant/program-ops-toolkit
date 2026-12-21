# Decision Log

Write down what you decided and why, so the reasoning is still there when someone asks. Come back for a second look when it is time.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/flow/#decisions)**

> These four tools now live together in **[Decision Flow](../flow/)**, one app that keeps a single list of requests across all four stages. This write-up explains the stage; the old standalone page redirects there, and anything you saved is brought across automatically.


This is stage 4 of the flow: [Request Brief](../request-to-problem/) → [The Cut Line](../the-cut-line/) → [Assumption Board](../assumption-board/) → **Decision Log**.

## Challenge

Decisions get made in meetings and chat threads, and the reasons disappear. Months later people either re-argue something that was already settled, or keep following a decision long after the facts behind it changed. Neither is anyone's fault. Nobody wrote it down in a place they could find again.

## What it does

1. You record the decision, why you made it, what else you considered, what would change your mind, and who owns it.
2. You say how hard it is to undo (easy, possible but costly, or hard) and pick a date to look at it again. Buttons set that date one, three, or six months out.
3. Decisions whose second-look date has arrived rise to a "Due for a second look" group at the top.
4. On a due decision, **Still holds** sets a new date three months out. You can also mark a decision as replaced or dropped, which takes it out of the due group.
5. You can search by words or owner, copy one decision or the whole log as plain text, and edit anything.

It's written for someone who has never kept a decision log before.

## Outcomes it gives you

- A short, findable answer to "why did we do it that way?"
- A visible nudge to revisit decisions, rather than relying on someone remembering
- A habit of writing down "what would change my mind," which makes later reviews easier
- A plain-text export you can paste into a wiki, email, or ticket

## How it decides what is due

A decision is **due** when it is *in effect*, has a second-look date, and that date is today or earlier. Due decisions are listed most overdue first. Everything else is listed with in-effect decisions first, newest first, followed by replaced and dropped ones. A decision with no second-look date is never flagged, and the card says so, as a nudge to add one.

## Practices behind it

These are loose inspirations, not a faithful implementation of any one method:

- **Decision logs in project management.** A common companion to risk, assumption, issue, and dependency logs.
- **Architecture decision records.** Software teams record the context, the decision, and its consequences so later readers understand it.
- **One-way and two-way doors.** The idea that decisions that are easy to reverse can be made quickly and checked later, while hard-to-reverse ones deserve more care. The "how hard is it to undo" question comes from this.
- **Revisiting on a schedule.** Plans age. A date makes the review a default rather than a favor.

## Design choices, and what I'd test next

- **Few required fields.** Only the decision itself is required. If you skip the reason, the card says "No reason written down yet" instead of blocking you.
- **The review date is the feature.** Without it this is just a notes page.
- **Search stays simple.** It checks the decision, reasons, alternatives, what would change your mind, and owner.
- **Linking is included now:** a decision can be about one request or idea, and the reason starts from what you checked on the Assumption Board. **Not included yet:** attachments, sharing with a team, and a history of edits. I'd test whether the 3-month default for "still holds" is sensible for different kinds of decisions.

## Feedback wanted

If you manage projects, programs, or products and you try it, I'd like to hear what you would have wanted to record that isn't here, and whether the due-for-review nudge would actually get you to look again.

## Privacy

Everything runs in your browser. Your log is saved in your browser's local storage, together with the rest of Decision Flow, and is never sent anywhere.

## License

MIT
