# Program Ops Toolkit

Small, practical tools at the intersection of program management, operations, and product management: getting the right message to the right people, deciding what fits, and making change stick.

**[Open the toolkit →](https://mc1r-variant.github.io/program-ops-toolkit/)**

## Decision Flow

From a stakeholder's request to a finished project, in one app. Eight stages share one list, so you carry an idea from first ask to delivery instead of re-entering it at each step.

**[Open Decision Flow →](https://mc1r-variant.github.io/program-ops-toolkit/flow/)** · [How it works](docs/flow/)

| Stage | Problem addressed | Write-up |
|---|---|---|
| 1. **Request Brief** | People ask for solutions, and it is hard to ask questions or say no without sounding dismissive. | [Docs](docs/request-to-problem/) |
| 2. **The Cut Line** | Teams have more ideas than time, and a ranked list with no limit hides what you're choosing not to do. | [Docs](docs/the-cut-line/) |
| 3. **Assumption Board** | Plans depend on unchecked assumptions, and the risky ones get discovered too late. | [Docs](docs/assumption-board/) |
| 4. **Decision Log** | The reasoning behind a decision is gone by the time someone asks. | [Docs](docs/decision-log/) |
| 5. **Project Plan** | A decision turns into work with no owner, no dates and no way to tell if it is on track. | [Docs](docs/flow/) |
| 6. **Task Board** | Work gets stuck quietly, and nobody sees what is blocked or late until it matters. | [Docs](docs/flow/) |
| 7. **Risks & Issues** | Problems are known to a few people, with no plan and no owner. | [Docs](docs/flow/) |
| 8. **Status Report** | Status updates are written from memory, late, and say whatever is easiest. | [Docs](docs/flow/) |

Your work is saved in your browser and never sent anywhere. You can export it to a file and import it elsewhere. Decision Flow is for one person managing their own work. Shared, team-wide tracking is not built in: that would need a server or a tool like GitHub Projects (the Program Tracker template below is one way to do it), and the Stakeholder Communication Generator can open a pre-filled GitHub issue.

## More tools

| Tool | Problem it addresses | Try it |
|---|---|---|
| **Stakeholder Communication Generator** | Communication plans get written from scratch under deadline pressure, so audiences get the wrong detail at the wrong cadence. | [Open](https://mc1r-variant.github.io/program-ops-toolkit/stakeholder-communication-generator/) · [Docs](docs/stakeholder-communication-generator/) |
| **Program Tracker template** | Deliverables, contracts and invoices live in different places, so slippage is noticed late. | [Template](templates/program-tracker/) |
| **Tech Term Translator** *(side project)* | Jargon fatigue. Meant to be funny. | [Open](https://mc1r-variant.github.io/program-ops-toolkit/tech-term-translator/) · [Docs](docs/tech-term-translator/) |

## Why this exists

I come to this work from program and project management and operations, where I have focused on helping people navigate complex work, clarify what needs to happen, and make change stick. I am now building my product management skills, and this toolkit is a way to explore where those disciplines meet: understanding needs, deciding what to focus on, testing assumptions, and helping teams act on decisions.

Each tool starts with a practical problem from program, project, or operations work. I design and build small tools to explore a useful approach, then review and test what I have made. This is a work in progress: part toolkit, part hands-on learning project.

## Development

There is no build step and no dependencies. The decision logic for each tool is kept apart from the page, so it can be tested directly:

```
npm test        # or: node --test
```

The site is the `docs/` folder, served by GitHub Pages. Shared styles and helpers are in `docs/assets/`.

## License

MIT. Use and adapt freely.
