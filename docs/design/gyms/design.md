# Design: <title>

**Author:*Zahra* · **Date:_2026-12-14_ · **Ticket:*CS-3* · **Status:\*\* draft

## Problem

Today, signing up always creates a new gym and makes that person its owner, so every account belongs to exactly one gym. Sara can't add her coaches to her gym, and a client who signs up gets a new gym of their own instead of joining Sara's. Lena, who coaches at Sara's Studio and Iron Gym, would need a separate account for each gym. Owners also worry that another gym could see their clients, coaches and prices: no gym may ever see another gym's data.

**How we'll know it's solved:** the cross-gym tests pass. Members get their own gym's data (200), a member whose role can't do something gets 403, and anyone from another gym gets 404 on every gym endpoint.

## Options

### Option A: Membership guard + gym filter in every query

How it works: a guard on every `/gyms/:gymId` route checks that the user is an
active member of that gym, and answers 404 if not. Every query on gym data also
filters by `gym_id`.

- \+ Simple: plain TypeScript, and our e2e tests can prove it.
- \- One forgotten `gym_id` filter leaks another gym's data.

### Option B: Postgres Row-Level Security (RLS)

How it works: each gym table gets an RLS policy, "only rows where gym_id is the
current gym". Each request tells the database the current gym, and the database
hides every other row, even when a query forgets the filter.

- \+ Protects us even when a query forgets the filter.
- \- Harder to set up, test and debug, and every request must set the current
  gym on its database connection.

## Decision and why

We choose **Option A**: the membership guard on every `/gyms/:gymId` route, plus one helper per table (for example `bookingsOf(gymId)`) that adds the `gym_id` filter. No route writes the filter itself.

**Why:** we can build it and prove it with e2e tests now, and every request needs the membership check anyway, because the database can't know who is a member.

**What we give up:** there's no database safety net if someone skips the helper and writes a raw query. The cross-gym tests catch that: one test per endpoint proves another gym gets 404. Row-Level Security stays a possible second lock for later.

## Data / API changes

**Tables:** `gyms` and `memberships` (with role and status) already exist. New: `invitations` and `audit_log`, added with a migration. Columns are in `docs/design/gyms/note.md`.

**Endpoints** (every one answers 401 when you're not logged in):

| Method and URL                    | Who                                     | Answers       |
| --------------------------------- | --------------------------------------- | ------------- |
| `GET /gyms`                       | any logged-in user, only their own gyms | 200           |
| `GET /gyms/:gymId`                | any member: the gym's name and my role  | 200, 404      |
| `GET /gyms/:gymId/session-types`  | everyone in this gym                    | 200, 404      |
| `POST /gyms/:gymId/session-types` | owner                                   | 201, 403, 404 |
| `POST /gyms/:gymId/invitations`   | owner                                   | 201, 403, 404 |
| `GET /gyms/:gymId/bookings`       | owner: all, coach: own, client: own     | 200, 404      |

## Risks

- A raw query skips the gym helper and leaks another gym's data. Now: a cross-gym test on every endpoint. Later: Row-Level Security as a second lock.
- A removed member keeps access if the guard only checks that a membership row exists. The guard counts only `active` memberships.
- Not known yet: how Lena picks and switches gym in the web app (PO answer 5). We decide that in #57 (`GET /gyms`).

## Test plan

Sara's Studio: Sara (owner), Mark (client). Iron Gym: Ivan (owner). Lena: coach in both.

| #   | Who  | Asks for                                              | Answer |
| --- | ---- | ----------------------------------------------------- | ------ |
| 1   | Ivan | Sara's Studio's session types                         | 404    |
| 2   | Mark | his own bookings at Sara's Studio                     | 200    |
| 3   | Lena | create a session type at Sara's Studio                | 403    |
| 4   | Lena | her bookings at Iron Gym                              | 200    |
| 5   | Ivan | Sara's booking through `/gyms/iron-gym/bookings/<id>` | 404    |

**Bad cases:** `/gyms/abc` (not a real gym id) answers 404, not 500. A removed member gets 404. Not logged in gets 401.

**After deploy:** log in on coachslot-web, open `/api/gyms/<your gym id>` (200), then another gym's id (404).
