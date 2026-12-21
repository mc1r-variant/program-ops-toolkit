# Stakeholder Communication Generator

Answer a few questions about a project and its audiences, and get a communication plan to adapt rather than a blank page to fill.

**[Open the tool →](https://mc1r-variant.github.io/program-ops-toolkit/stakeholder-communication-generator/)**

## Challenge

Every project needs a communication plan, and most get written from scratch under deadline pressure. Audiences end up with the wrong level of detail at the wrong cadence: executives get the weekly detail, end users get a surprise.

## What you get

1. **A stakeholder matrix.** For each group you choose: how closely to engage them, how much detail they need, how often to update them, and what they usually care about.
2. **Message templates.** An executive brief, a team update, and an end-user announcement, matched to the groups you chose rather than all three every time. Placeholders are in square brackets.
3. **Escalation paths.** Three levels, with typical issues, timeframes and roles.
4. **Success metrics.** Communication and project measures with starting targets.
5. **A note on what to focus on in your current phase.**

Copy the plan as markdown, download it as a `.md` file, or open a pre-filled GitHub issue on a repository you choose. You review and submit the issue yourself; nothing is posted from the page.

## How the plan is worked out

You pick a **baseline cadence**. Each group is adjusted from it:

- The **project team** hears one step more often (daily, if the baseline is weekly), because they need the detail to do the work.
- **Executives** hear one step less often, unless the project's impact is **high**, in which case they stay at the baseline.
- Groups that are not always closely involved move to **high engagement** when the impact is high.
- Cadence never shifts into or out of "as needed".

The cadence steps are daily, weekly, every two weeks, and monthly. Escalation paths and metric targets are common starting points, not recommendations for your organization.

## Design choices, and what I'd test next

- **One page instead of a two-step wizard.** The two steps were five short questions and a checklist.
- **Rules you can read.** The adjustments above are simple on purpose, so you can disagree with them and change the output.
- **Not included yet:** custom stakeholder groups, saving several plans, and phase-specific templates. Project type and duration are recorded in the plan but do not change it yet. I would test whether they should.

## Privacy

Everything runs in your browser. Your last answers are kept in local storage so a refresh does not lose them. Nothing is sent anywhere.

## Development

The plan logic is in [`plan.js`](plan.js) and is covered by tests (`node --test` from the repository root). The page is [`generator.js`](generator.js).

## License

MIT
