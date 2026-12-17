# GitHub Projects setup

Items are issues. The board adds the fields. Dependencies use GitHub's "blocked by" links.

## 1. Copy the issue forms

To use this in another repository, copy `.github/ISSUE_TEMPLATE/` and this folder into it. The forms work once they are on the default branch.

## 2. Create the board

You need [GitHub CLI](https://cli.github.com/) and Python 3.

```bash
gh auth refresh -s project
python3 templates/program-tracker/setup_board.py --repo OWNER/REPO --public
```

Leave off `--public` for a private board. Add `--no-samples` for an empty one. Sample items are real issues in your repository, with titles starting `[Sample]`.

If the script stops partway, delete the new project before running it again. Sample issues already created are reused.

## 3. Add saved views

Views are set up by hand. In the project, add a view, type the filter, rename it and save.

| View | Layout | Filter |
|---|---|---|
| Board | Board, by Status | (none) |
| Overdue | Table | `is:open due:<@today` |
| Due this week | Table | `is:open due:@today..@today+7` |
| At risk or blocked | Table | `is:open health:"At risk",Blocked` |
| Check in | Table | `is:open check-in:<=@today` |
| Gaps: no owner | Table | `is:open no:assignee` |
| Gaps: no date | Table | `is:open no:due` |
| Contracts and invoices | Table | `label:contract,invoice` |
| Timeline | Roadmap, using Due | `is:open` |

In table views, show the fields Status, Due, Health, Assignees and Stage detail.

## 4. Check the built-in workflows

Open the project's **Workflows** menu. Make sure "Item closed" sets Status to **Done**. The script replaces the default statuses, so this may need to be reselected. Turn on "Auto-add to project" for your repository so new issues land on the board.

## Adding an item

1. New issue, choose a form.
2. On the board, set the owner, Due, Status, Health and any other fields.
3. For a dependency, open the issue and add it under **Relationships** as "blocked by".
