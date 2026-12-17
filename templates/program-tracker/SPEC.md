# Tracker specification

This describes the tracker without reference to any tool.

## Item types

| Type | What it is |
|---|---|
| Deliverable | Work with a clear finish line |
| Action item | A follow-up from a discussion |
| Contract | A partner agreement |
| Invoice | A bill to approve and pay |

## Fields

| Field | Notes |
|---|---|
| Title | What needs to happen |
| Owner | One person |
| Status | Not started, In progress, In review, Done |
| Stage detail | Contracts: Drafting, Internal review, Approval, Out for signature, Executed. Invoices: Received, Approved, Paid |
| Due | Date |
| Check-in | Next date to contact the partner |
| Objective | The OKR it supports |
| Partner | Partner or vendor |
| Health | On track, At risk, Blocked |
| Done means | Written when the item is created |
| Waits on | Links to other items |

## What needs attention

1. Open and past its due date
2. Open and due within 7 days
3. Marked At risk or Blocked
4. Check-in date is today or earlier
5. Open with no owner or no due date

## Dependency rules

- Mark an item Blocked when it cannot move until something else finishes.
- Mark it At risk if anything it waits on is late, or is due after it.
- Do not create loops.

## Finished

An item is finished when its status is Done. Executed contracts and paid invoices are Done.
