# Gyms and roles: notes (CS-3)

Working notes from Week 4 Day 1. They become the design doc on Day 2.

## Goal

Let every person use one account in one or more gyms, doing only what their role allows there, and make sure no gym ever sees another gym's data.

## Product owner answers

1. **Coaches join by invite.** The owner invites a coach by email. The link works once and expires after 7 days. A new coach sets a name and password; an existing account (like Lena's) just gets the new gym added.
2. **Clients join through the gym's own sign-up link.** There is no public list of gyms.
3. **Another gym's data answers "Not found"**, so nobody learns that it exists (story S2).
4. **Only the owner** invites and removes coaches, creates, edits and archives session types, changes the gym's name, and sees all bookings. No role changes for now. One owner per gym. The owner wants to see who changed what (audit log).
5. **One login for many gyms.** A person in more than one gym picks the gym after login and can switch from the menu.

## Permission table

yes = anything in their gym · own = only their own things · no = never

| Action                        | owner | coach | client |
| ----------------------------- | ----- | ----- | ------ |
| See the list of clients       | yes   | own   | no     |
| Create or edit a session type | yes   | no    | no     |
| Invite a coach                | yes   | no    | no     |
| See bookings                  | yes   | own   | own    |
| Book a session                | no    | no    | own    |
| Cancel a booking              | yes   | own   | own    |

## 403 or 404

- **403**: the person is in this gym, but their role can't do this.
- **404**: the person is not in this gym, or the thing belongs to another gym.

## Cross-gym test plan

Sara's Studio: Sara (owner), Mark (client). Iron Gym: Ivan (owner). Lena: coach in both.

| #   | Who  | Asks for                                              | Answer |
| --- | ---- | ----------------------------------------------------- | ------ |
| 1   | Ivan | Sara's Studio's session types                         | 404    |
| 2   | Mark | his own bookings at Sara's Studio                     | 200    |
| 3   | Lena | create a session type at Sara's Studio                | 403    |
| 4   | Lena | her bookings at Iron Gym                              | 200    |
| 5   | Ivan | Sara's booking through `/gyms/iron-gym/bookings/<id>` | 404    |

## URLs

| Method and URL                    | What it does                  | Who                                     |
| --------------------------------- | ----------------------------- | --------------------------------------- |
| `GET /gyms`                       | the gyms I'm in, with my role | any logged-in user, only their own gyms |
| `GET /gyms/:gymId/session-types`  | list session types            | everyone in this gym                    |
| `POST /gyms/:gymId/session-types` | create a session type         | owner                                   |
| `POST /gyms/:gymId/invitations`   | invite a coach by email       | owner                                   |
| `GET /gyms/:gymId/bookings`       | list bookings                 | owner: all, coach: own, client: own     |

## Data

Already in the database: `gyms`, `memberships` (role owner, coach or client), `session_types`, `bookings`.

Missing, to add:

`invitations` (PO answer 1: owner invites a coach, link works once, expires after 7 days)

| Column       | What it holds                                                 |
| ------------ | ------------------------------------------------------------- |
| `id`         | the invitation's id                                           |
| `gym_id`     | which gym the invite is for                                   |
| `invited_by` | the owner's user id                                           |
| `email`      | who is invited                                                |
| `token_hash` | hash of the link's token, never the raw token (like sessions) |
| `expires_at` | created + 7 days, as a moment                                 |
| `used_at`    | empty = still valid; a date = already used (once only)        |
| `created_at` | when the invite was sent                                      |

`audit_log` (PO answer 4: "who changed what")

| Column       | What it holds                                                |
| ------------ | ------------------------------------------------------------ |
| `id`         | the row's id                                                 |
| `gym_id`     | which gym it happened in                                     |
| `actor_id`   | who did it (user id)                                         |
| `action`     | what they did, e.g. `session_type.updated`, `coach.invited`  |
| `target_id`  | which thing it was done to (the session type, the invite...) |
| `created_at` | when                                                         |

Audit rows are only ever added, never edited or deleted.
