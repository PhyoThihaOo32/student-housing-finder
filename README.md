# Student Housing Finder

This is my CIS 395 database project. CUNY students can browse demo rooms and beds, submit a request, and see their housing history. Staff review requests, manage units, and record check-ins and check-outs.

**Student:** Phyo Thiha Oo  
**Topic:** Topic 6 — Housing Resources for Students  
**Title:** Student Housing Finder

[Open the live demo](https://student-housing-finder.vercel.app/) · [GitHub repository](https://github.com/PhyoThihaOo32/student-housing-finder)

The programming language is JavaScript, with HTML, CSS, and SQL. The app uses React with Vite and a Node.js/Express API with Sequelize. The frontend runs on Vercel, the API runs on Render, and the PostgreSQL database runs on Neon.

## Submission

Upload `Student_Housing_Finder_Submission.zip` and use the text in [SUBMISSION.md](SUBMISSION.md) for the submission textbox. Replace the partner placeholder with a name or `None` before submitting.

The ZIP includes frontend and backend source files, images and fonts, package manifests and lockfiles, configuration templates, SQL migrations, and project documentation. The root [database.sql](database.sql) creates all six tables and seeds the five housing tables. Staff accounts are provisioned separately. It can initialize an empty PostgreSQL database without running migrations separately.

Private `.env` files, installed `node_modules`, generated `dist` folders, Git history, and local deployment metadata are excluded. [backend/.env.example](backend/.env.example) documents the configuration needed to run the project locally.

## Run locally

You need Node.js 22.12 or newer and PostgreSQL. From the project folder, create an empty database and load the tables and sample data.

```sh
createdb student_housing_finder
psql -v ON_ERROR_STOP=1 -d student_housing_finder -f database.sql
cp -n backend/.env.example backend/.env
```

In `backend/.env`, set `DATABASE_URL` for your database. Run `openssl rand -hex 32` and paste the result into `SESSION_SECRET`. The template optionally imports the local demo staff account into PostgreSQL when the API first starts; it does not overwrite an existing account.

Start the API in one terminal.

```sh
npm --prefix backend ci
npm --prefix backend start
```

In a second terminal, start Vite and open the local URL it prints.

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

For an older local database, apply the pending SQL files in [migrations/](migrations/) in order. A fresh import of [database.sql](database.sql) already includes those changes.

## Local demo accounts

| Account | Email | Password |
| --- | --- | --- |
| BMCC student | `phyo@gmail.com` | `phyo@1234` |
| Staff (local template) | `staff@example.org` | `CampusStaffDemo!` |

The SQL seeds one student with sample request history and a completed stay. Staff accounts live in `staff_account`, with a unique normalized email, a salted scrypt password hash, and an active flag. The local template imports the staff demo account at API startup. The optional `STAFF_EMAIL` and `STAFF_PASSWORD` values can be removed after import; sign-in reads the database. Real hosted staff credentials are not included in the submission files.

Students sign in at `/login` and staff sign in at `/staff/login`. Use the **Student sign in** and **Staff sign in** links to switch portals. Students can register at `/register`. Staff accounts require administrator provisioning; see [staff account setup](backend/STAFF_ACCOUNTS.md). Disabling a staff account blocks sign-in and existing sessions on their next request.

Housing chat can answer basic questions about the demo listings and requests. For OpenAI replies and staff intake summaries, set `OPENAI_API_KEY` and `OPENAI_MODEL` in `backend/.env` and restart the API.

## Project files

- [Database schema and sample data](database.sql)
- [ER diagram](ER_DIAGRAM.md)
- [Database design](DATABASE_DESIGN.md)
- [Staff account setup and migration](backend/STAFF_ACCOUNTS.md)
- [Project requirements](PRD.md)
- [Submission checklist and textbox text](SUBMISSION.md)
