# Student Housing Finder — Submission

## ZIP contents

Upload `Student_Housing_Finder_Submission.zip`. The archive contains a `Student_Housing_Finder/` folder with:

| Requirement | Included files |
| --- | --- |
| Frontend application | `frontend/index.html`, `frontend/src/`, images, fonts, and public assets |
| Backend application | `backend/src/` with the Express API, authentication, housing logic, and database models; `backend/scripts/create-staff.js` for administrator provisioning |
| Dependencies and configuration | Both `package.json` and `package-lock.json` files, Vite and hosting configuration, and `backend/.env.example` |
| Database schema and sample data | Root-level `database.sql` creates six tables and seeds the five housing tables; staff accounts are provisioned separately |
| Database upgrades | `migrations/` for existing installations; not needed after a fresh import |
| Setup and design documentation | `README.md`, `PRD.md`, `DATABASE_DESIGN.md`, `ER_DIAGRAM.md`, `Housing-ER-Model.svg`, `backend/STAFF_ACCOUNTS.md`, and this guide |

The archive excludes private `.env` credentials, `node_modules`, generated builds, Git history, and local deployment or presentation working files. Follow the README to configure a local environment and install dependencies from the included lockfiles.

## Submission textbox

Replace the partner placeholder with your partner's name, or `None` if this is an individual project. Copy the following text into the submission textbox:

**Partner's name:** [Enter partner's name, or None]

**Project topic:** Topic 6 — Housing Resources for Students

**Project title:** Student Housing Finder

**Brief project description:** A web application that helps CUNY students browse available campus housing, submit housing requests, and track their request and placement history. Students and staff use separate sign-in pages, with account password hashes stored in Neon PostgreSQL. Staff can manage housing units, approve or deny requests, assign housing, and record check-ins and check-outs.

**Programming language used:** JavaScript, with React for the frontend and Node.js/Express for the backend; HTML, CSS, and SQL.

**Database system used:** PostgreSQL, hosted on Neon.

**GitHub:** [Student Housing Finder repository](https://github.com/PhyoThihaOo32/student-housing-finder)

**Hosted application:** [Student Housing Finder](https://student-housing-finder.vercel.app/)

## Before submitting

- Replace the partner placeholder in the textbox.
- Attach the ZIP, which includes both application source and `database.sql`.
- Open the GitHub and hosted application links to confirm access before including them. These URLs are recorded in the project; availability and repository visibility have not been verified as part of packaging.
- If the separate presentation/video deliverable is due, provide the recording link as well. No recording URL is currently documented in this project.

The updated archive's required files and ZIP integrity were checked. The current SQL was verified in an empty PostgreSQL schema: six tables, one student demo account, and sample rows in the five housing tables. `staff_account` starts empty; the local template imports a demo staff account when the API starts. Real hosted staff credentials are not packaged. Neon-backed staff sign-in was verified on the hosted app, and authentication tests cover role restrictions and inactive accounts. A full CRUD walkthrough was not repeated during this documentation update.
