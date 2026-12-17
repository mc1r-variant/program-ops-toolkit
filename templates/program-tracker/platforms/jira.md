# Adapting to Jira

Not yet tested in Jira. Field and workflow setup may need an administrator.

| Tracker | Jira |
|---|---|
| Item | Work item (issue) |
| Type | Work types: Deliverable, Action item, Contract, Invoice |
| Status | Workflow statuses |
| Stage detail | Can become real statuses in separate Contract and Invoice workflows |
| Owner | Assignee |
| Due | Due date |
| Check-in, Partner, Objective, Health | Custom fields |
| Done means | Description |
| Waits on | "Blocks / is blocked by" links |

Starting filters (JQL). Change field names to match yours.

| View | Filter |
|---|---|
| Overdue | `statusCategory != Done AND due < startOfDay()` |
| Due this week | `statusCategory != Done AND due >= startOfDay() AND due <= endOfDay("+7d")` |
| At risk or blocked | `statusCategory != Done AND "Health" in ("At risk", "Blocked")` |
| Check in | `statusCategory != Done AND "Check-in" <= endOfDay()` |
| No owner or date | `statusCategory != Done AND (assignee is EMPTY OR due is EMPTY)` |

Import [the sample items](../sample-items.csv) with Jira's CSV import and map the columns.
