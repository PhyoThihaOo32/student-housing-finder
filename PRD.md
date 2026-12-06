# Student Housing Finder

**Product requirements document · CIS 395 final project · Topic 6, Housing Resources for Students**

## Project overview

Student Housing Finder is a housing request and placement app for CUNY campuses. Students can view available rooms or beds at their campus, submit one request at a time, and see the decisions and placements associated with their requests. Campus staff manage housing units, review requests, assign available spaces, and record check-in and check-out. The campus names come from CUNY's directory. Demo students, housing units, requests, and placements are fictional. [CUNY Colleges & Schools](https://www.cuny.edu/about/colleges/)

## Product requirements

| ID | Feature | Required behavior |
| --- | --- | --- |
| FR-1 | Student housing requests | Students choose an available unit, answer the housing questions, and submit a pending request. They can view, edit, or withdraw their own pending request. |
| FR-2 | Staff decisions | Staff approve and reserve the requested unit if available, or deny with a reason. A student can reapply after denial. |
| FR-3 | Housing inventory | Staff can create, view, and edit housing units and delete unused units. Referenced units allow building, label, and type corrections while keeping their campus and ID fixed; linked history shows the current details. Units with placement history can be retired when their active placement ends. |
| FR-4 | Placement history | Approval reserves the unit. Staff record check-in, check-out, or release before move-in. A student's history shows requests, decisions, denial reasons, and placement details. |
| FR-5 | Housing availability | Students can view available units at their campus. Availability depends on the inventory flag and whether the unit has an active placement. |
| FR-6 | Housing questions | Ask five short questions about enrollment, move-in timing, a place to stay until move-in, expected stay length, and willingness to consider another unit on campus. Store the answers for staff. OpenAI can generate an optional summary from the five answers. |
| FR-7 | Email and password | Students register with their first and last names, campus, email, and password. Students sign in at `/login`; staff use a separate sign-in page at `/staff/login`. Each sign-in accepts only its account role. |
| FR-8 | Database-backed staff accounts | Store staff email, salted scrypt password hash, and active status in Neon PostgreSQL. Staff accounts require administrator provisioning; there is no public staff registration. Inactive accounts cannot sign in, and existing staff sessions are rejected on their next request. |

The React interface stays minimal and works at desktop and phone widths. Browsing, intake, request history, staff review, and housing inventory have separate pages. Staff make all housing decisions.

## Database and stack

The six entities are `Campus`, `Student`, `Staff`, `HousingUnit`, `HousingRequest`, and `HousingPlacement`. `Staff` maps to the independent `staff_account` authentication table; the other five tables are connected by housing-related foreign keys. The normalized schema uses primary and foreign keys, PostgreSQL constraints, and a transaction for approval and assignment. The standalone `database.sql` creates all six tables and seeds the housing tables. Staff accounts are provisioned separately. **HousingRequest** and **HousingUnit** are the two full CRUD tables. [Database design](DATABASE_DESIGN.md) · [GitHub ER diagram](ER_DIAGRAM.md)

The implementation uses JavaScript, HTML, CSS, and SQL; React with Vite; Node.js with Express.js and Sequelize; and PostgreSQL. Hosting is configured for Vercel for React, Render for Express, and Neon for PostgreSQL. Local setup remains available for grading through the [README](README.md).

- [Hosted application](https://student-housing-finder.vercel.app/)
- [GitHub repository](https://github.com/PhyoThihaOo32/student-housing-finder)

## Acceptance criteria

1. Import `database.sql` into an empty PostgreSQL database. Start both services and sign in with the seeded demo credentials.
2. Register a student, select an available unit on the student's campus, and answer all five intake questions. Create, read, edit, and withdraw a pending request. Verify that a second pending request is rejected.
3. Deny a request with a required reason, then submit a new request. Approve it and reserve the requested unit. Verify that the same unit is unavailable for a second placement.
4. Check the student in and out and verify that housing history preserves the decision, assigned unit, and stay dates.
5. Use the staff GUI to add, view, edit, and delete an unused unit. Edit the building, label, and type of a unit with history and verify that its campus stays fixed and its request and placement links remain intact. Verify that retirement is blocked during an active placement and allowed after it ends.
6. Provision a staff account using the [administrator setup](backend/STAFF_ACCOUNTS.md), sign in through `/staff/login`, and verify staff workspace access. Verify that student accounts cannot access staff actions and that deactivating a staff account rejects its existing session.

## Course submission

- **ZIP file:** `Student_Housing_Finder_Submission.zip`, containing all frontend and backend application source, assets, package manifests and lockfiles, local setup instructions, configuration templates, and SQL files. Exclude private credentials, installed dependencies, generated builds, Git history, and local deployment metadata.
- **Database script:** root-level `database.sql`, containing six `CREATE TABLE` statements, including `staff_account`, and sample `INSERT` statements for the five housing tables. Staff accounts are provisioned separately; real staff credentials are excluded. A fresh import includes the schema changes represented in `migrations/`.
- **Submission textbox:** partner name if applicable, project topic, project title, brief description, programming language, and database system. GitHub and hosted application links are optional. See [SUBMISSION.md](SUBMISSION.md) for the text and checklist. The partner's name is not recorded in the project and must be completed before submission.

The broader project deliverables also include slides and a five-minute video. The ZIP and textbox requirements above reflect the submission instructions supplied for this package.

- **Slides:** explain the problem, the solution and how it helps, why the approach was chosen, challenges, and lessons learned. Include screenshots of the interface, key features, and database tables. The ER/EER diagram is encouraged.
- **Five-minute video:** introduce the topic and purpose, walk through the main screens, demonstrate CRUD, and explain database interaction and key design decisions. Add the recording link when submitting that deliverable. Use **Unlisted** visibility if hosting on YouTube. No recording link is currently documented in the project.
