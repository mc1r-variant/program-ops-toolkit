#!/usr/bin/env python3
"""Create the Program Tracker board with the GitHub CLI.

    gh auth refresh -s project
    python3 setup_board.py --repo OWNER/REPO [--public] [--no-samples]

Run it once. It stops if a project with the same title already exists.
"""
import argparse
import datetime
import json
import pathlib
import subprocess
import sys

STATUSES = [("Not started", "GRAY"), ("In progress", "BLUE"), ("In review", "YELLOW"), ("Done", "GREEN")]
LABELS = {"deliverable": "1D76DB", "action-item": "5319E7", "contract": "B60205", "invoice": "0E8A16"}
FIELDS = [
    ("Due", "DATE", []),
    ("Check-in", "DATE", []),
    ("Objective", "TEXT", []),
    ("Partner", "TEXT", []),
    ("Stage detail", "SINGLE_SELECT", ["Drafting", "Internal review", "Approval", "Out for signature",
                                       "Executed", "Received", "Approved", "Paid"]),
    ("Health", "SINGLE_SELECT", ["On track", "At risk", "Blocked"]),
]


def gh(*args, stdin=None):
    result = subprocess.run(["gh", *args], input=stdin, capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit("Stopped at: gh " + " ".join(args[:3]) + "\n" + result.stderr.strip())
    return result.stdout.strip()


def gh_json(*args, stdin=None):
    return json.loads(gh(*args, stdin=stdin))


def set_statuses(field_id):
    options = [{"name": name, "color": color, "description": ""} for name, color in STATUSES]
    query = """mutation($input: UpdateProjectV2FieldInput!) {
      updateProjectV2Field(input: $input) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }"""
    body = {"query": query, "variables": {"input": {"fieldId": field_id, "singleSelectOptions": options}}}
    gh("api", "graphql", "--input", "-", stdin=json.dumps(body))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--repo", required=True, help="OWNER/REPO that will hold the issues")
    parser.add_argument("--title", default="Program Tracker")
    parser.add_argument("--public", action="store_true", help="make the board public")
    parser.add_argument("--no-samples", action="store_true", help="do not create made-up sample issues")
    args = parser.parse_args()
    owner = args.repo.split("/")[0]

    existing = gh_json("project", "list", "--owner", owner, "--limit", "100", "--format", "json")
    if any(p["title"] == args.title for p in existing["projects"]):
        sys.exit(f'A project called "{args.title}" already exists. Delete it or pass --title.')

    project = gh_json("project", "create", "--owner", owner, "--title", args.title, "--format", "json")
    number, project_id = str(project["number"]), project["id"]
    gh("project", "link", number, "--owner", owner, "--repo", args.repo)
    print("Created board:", project["url"])

    for name, color in LABELS.items():
        gh("label", "create", name, "--repo", args.repo, "--color", color, "--force")

    for name, kind, options in FIELDS:
        command = ["project", "field-create", number, "--owner", owner, "--name", name, "--data-type", kind]
        if options:
            command += ["--single-select-options", ",".join(options)]
        gh(*command)

    def read_fields():
        data = gh_json("project", "field-list", number, "--owner", owner, "--limit", "50", "--format", "json")
        return {f["name"]: f for f in data["fields"]}

    set_statuses(read_fields()["Status"]["id"])
    fields = read_fields()  # read again: the status option ids are new

    if not args.no_samples:
        add_samples(args.repo, owner, number, project_id, fields)

    if args.public:
        gh("project", "edit", number, "--owner", owner, "--visibility", "PUBLIC")
    print("Done. Now add the saved views in github-setup.md.")


def add_samples(repo, owner, number, project_id, fields):
    samples = json.loads(pathlib.Path(__file__).with_name("sample-items.json").read_text())
    found = gh_json("issue", "list", "--repo", repo, "--state", "all", "--limit", "500", "--json", "title,url")
    urls = {issue["title"]: issue["url"] for issue in found}
    today = datetime.date.today()
    numbers = {}

    for sample in samples:
        url = urls.get(sample["title"])
        if not url:
            body = "Made-up example.\n\n### What does done look like?\n" + sample["done"]
            if sample.get("owner_note"):
                body += "\n\n### Latest note or blocker\n" + sample["owner_note"]
            url = gh("issue", "create", "--repo", repo, "--title", sample["title"],
                     "--body", body, "--label", sample["label"]).splitlines()[-1]
        numbers[sample["key"]] = url.rstrip("/").split("/")[-1]
        item = gh_json("project", "item-add", number, "--owner", owner, "--url", url, "--format", "json")

        def edit(field, flag, value):
            gh("project", "item-edit", "--id", item["id"], "--project-id", project_id,
               "--field-id", fields[field]["id"], flag, value)

        def pick(field, name):
            option = next(o["id"] for o in fields[field]["options"] if o["name"] == name)
            edit(field, "--single-select-option-id", option)

        pick("Status", sample["status"])
        pick("Health", sample["health"])
        if "stage" in sample:
            pick("Stage detail", sample["stage"])
        edit("Due", "--date", str(today + datetime.timedelta(days=sample["due"])))
        if "checkin" in sample:
            edit("Check-in", "--date", str(today + datetime.timedelta(days=sample["checkin"])))
        for key, field in (("objective", "Objective"), ("partner", "Partner")):
            if key in sample:
                edit(field, "--text", sample[key])
        if sample["status"] == "Done":
            gh("issue", "close", numbers[sample["key"]], "--repo", repo)
        print("Added", sample["title"])

    for sample in samples:
        for key in sample["blocked_by"]:
            path = f"repos/{repo}/issues/{numbers[sample['key']]}/dependencies/blocked_by"
            listed = gh_json("api", path)
            blocker = gh_json("api", f"repos/{repo}/issues/{numbers[key]}")["id"]
            if all(issue["id"] != blocker for issue in listed):
                gh("api", "--method", "POST", path, "-F", f"issue_id={blocker}")


if __name__ == "__main__":
    main()
