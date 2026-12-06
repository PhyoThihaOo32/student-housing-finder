# CUNY Housing · ER Diagram

Six tables support student and staff accounts, campus housing, requests, and stay history. The five housing tables are connected by six foreign keys; `staff_account` stores staff authentication separately. Table and column names match [database.sql](database.sql) and the [Sequelize models](backend/src/models.js).

[Database design](DATABASE_DESIGN.md) · [PostgreSQL schema](database.sql) · [SVG version](Housing-ER-Model.svg)

## Database model

The diagram reads left to right for a compact landscape view. Open the [SVG version](Housing-ER-Model.svg) to fit the complete diagram to a browser window or presentation slide.

```mermaid
---
config:
  theme: base
  fontFamily: Arial
  er:
    nodeSpacing: 30
    rankSpacing: 45
    entityPadding: 10
    fontSize: 14
  themeVariables:
    primaryColor: "#e7f3f5"
    primaryTextColor: "#173b45"
    primaryBorderColor: "#739ba5"
    lineColor: "#657e88"
    secondaryColor: "#f5fafb"
    tertiaryColor: "#ffffff"
    fontFamily: Arial
---
erDiagram
    direction LR
    accTitle: CUNY Housing database with Neon staff accounts
    accDescr: Landscape diagram of six PostgreSQL tables. Five housing tables are connected by six foreign keys. Campuses have students and housing units. Students submit requests. A request may target a unit and may produce one placement. Each placement records the assigned unit and stay dates. Independent staff accounts store a unique normalized email, salted scrypt password hash, and active flag. Staff authentication has no foreign keys to housing records.

    campus {
        integer campus_id PK
        text campus_code UK
        text name
    }

    student {
        integer student_id PK
        integer campus_id FK
        text student_number UK
        text first_name
        text last_name
        text email UK
        text password_hash
    }

    housing_unit {
        integer housing_unit_id PK
        integer campus_id FK
        text building_name
        text unit_label
        text unit_type
        boolean is_active
    }

    housing_request {
        integer request_id PK
        integer student_id FK
        integer requested_unit_id FK
        timestamptz submitted_at
        text preferred_unit_type
        boolean reports_enrollment
        text move_in_timeframe
        text stay_through_move_in
        text expected_stay_length
        text open_to_another_unit
        text intake_summary
        text status
        timestamptz decided_at
        text denial_reason
    }

    housing_placement {
        integer request_id PK, FK
        integer housing_unit_id FK
        timestamptz checked_in_at
        timestamptz ended_at
    }

    staff_account {
        integer staff_id PK
        text email UK
        text password_hash
        boolean is_active
    }

    campus ||..o{ student : enrolls
    campus ||..o{ housing_unit : manages
    student ||..o{ housing_request : submits
    housing_unit |o..o{ housing_request : "requested in"
    housing_request ||--o| housing_placement : "results in"
    housing_unit ||..o{ housing_placement : hosts
```

**Keys:** `PK` = primary key · `FK` = foreign key · `UK` = unique key.

**Cardinality:** `||` = exactly one · `o|` = zero or one · `o{` = zero or many. A solid line identifies a child through its parent's key; a dashed line connects tables whose primary keys are independent.

## Relationships

| Parent → child | Cardinality | Foreign key | Meaning |
| --- | --- | --- | --- |
| Campus → Student | 1 → 0..many | `student.campus_id` | Each student belongs to exactly one campus. |
| Campus → Housing unit | 1 → 0..many | `housing_unit.campus_id` | Each room or bed belongs to exactly one campus. |
| Student → Housing request | 1 → 0..many | `housing_request.student_id` | A student can submit several requests over time. |
| Housing unit → Housing request | 0..1 → 0..many | `housing_request.requested_unit_id` | A unit may appear in many requests. Older requests can have no selected unit; new requests require one. |
| Housing request → Housing placement | 1 → 0..1 | `housing_placement.request_id` | A request has at most one placement. Its placement uses the same ID. |
| Housing unit → Housing placement | 1 → 0..many | `housing_placement.housing_unit_id` | A unit can have several stays over time. Each placement assigns exactly one unit. |

`requested_unit_id` records the student's choice. `housing_placement.housing_unit_id` records the assignment and connects it to stay history. The current API assigns the requested unit; staff select a unit for older requests that have no selected unit.

## Keys and constraints

| Rule | Enforced by |
| --- | --- |
| Each row has a stable identity | Generated integer primary keys; placement reuses its request's primary key. |
| Campus codes and student numbers are unique | PostgreSQL `UNIQUE` constraints. |
| Student email is unique regardless of case | Unique index on `lower(email)`. |
| Staff email is unique, lowercase, and trimmed | Unique index on `staff_account(lower(email))` plus an email `CHECK`. |
| Staff passwords are stored as hashes | Required `password_hash` with a `CHECK` for the encoded salted scrypt format. |
| Only active staff can use staff sessions | API checks `staff_account.is_active` at sign-in and on each authenticated staff request. |
| A room or bed is unique within its campus and building | Unique index on campus ID, normalized building name, and normalized unit label. |
| A student has at most one pending request | Partial unique index on student ID where status is `PENDING`. |
| A unit has at most one active placement | Partial unique index on unit ID where `ended_at IS NULL`. |
| Decisions agree with request status | `CHECK`: pending has no decision; approval requires a decision time; denial also requires a nonblank reason. |
| Event times are in order | `CHECK`: decision is not before submission; end is not before check-in when both are present. |
| Related history cannot be orphaned | All six foreign keys use `ON DELETE RESTRICT`. |
| Approval and placement stay consistent | The API saves both in one transaction after checking campus, availability, and student eligibility to reapply. |

An active placement reserves a unit even before check-in. Ending the placement releases it, provided the unit remains active. Lifetime relationships allow many requests and stays; the partial indexes limit only pending requests and active placements.

### Optional fields

- `student.password_hash` may be null for an older student record; new accounts require a password.
- Request preference, selected unit, intake answers, and summary allow nulls for older records. New requests require a unit and all five intake answers; the AI summary is optional.
- `decided_at` and `denial_reason` depend on request status.
- Placement dates are optional: no check-in means the student has not moved in; no end time means the unit is still reserved. A placement may end before check-in if the reservation is released.

## Normalization

| Form | How the design applies it |
| --- | --- |
| **1NF** | Each column holds one value. Each request and stay has its own row; shared-room beds have separate unit labels. |
| **2NF** | Non-key attributes describe the whole key. The primary keys are single columns, so there are no partial dependencies on part of a composite primary key. |
| **3NF** | Campus names stay in `campus`, student details in `student`, and unit details in `housing_unit`. Requests and placements reference these rows rather than repeating their details. |

Each request can receive one final decision, so its status, decision time, and denial reason stay on `housing_request`. The separate `housing_placement` table stores assignment and stay history. Staff sign-in uses `staff_account`, which stores a unique normalized email, a password hash, and an active flag. This authentication table has no foreign keys to the housing records. See [staff account setup](backend/STAFF_ACCOUNTS.md).

## Authentication and migration

Students sign in at `/login`; staff use `/staff/login`. Both account types are stored in Neon PostgreSQL. Staff sessions carry a staff ID and the `staff` role, but the role is derived from the account table rather than a `role` column. Staff accounts currently authorize access across campuses, and requests do not record a deciding staff ID.

[Migration 004](migrations/004_staff_accounts.sql) adds `staff_account` to an existing database. Administrators provision staff accounts; there is no public staff registration. Optional legacy environment values import a missing staff account at startup and never overwrite an existing database account. They are not used to verify sign-in requests.
