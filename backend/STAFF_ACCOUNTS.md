# Staff accounts

Students and staff authenticate against PostgreSQL (Neon in production). Staff use the `staff_account` table, which stores a normalized email, a salted scrypt password hash, and an active flag. Staff sessions contain a staff ID and the `staff` role. Each authenticated request checks that the staff account is still active.

For an existing database, apply [migration 004](../migrations/004_staff_accounts.sql) before deploying this version of the API. A fresh [database.sql](../database.sql) import includes the table. The migration adds a table and does not change student or housing records. See the [ER diagram](../ER_DIAGRAM.md) for all six tables.

On startup, the API imports the former `STAFF_EMAIL` / `STAFF_PASSWORD` account if those optional environment variables are present. It never overwrites an existing database account. After the first import, remove those two variables from Render when convenient; sign-in reads only the database. `DATABASE_URL` and `SESSION_SECRET` remain required.

Staff sign in at `/staff/login`; students use `/login` and can register at `/register`. Staff provisioning requires database administrator access. There is no public staff registration endpoint. From `backend`, configure `DATABASE_URL` for the intended database, then use a hidden terminal prompt and pipe the password into the provisioning script:

```sh
read -r -s STAFF_ACCOUNT_PASSWORD
printf '%s' "$STAFF_ACCOUNT_PASSWORD" | npm run create-staff -- person@example.org
unset STAFF_ACCOUNT_PASSWORD
```

The script hashes the password before saving it, rejects student email addresses, and does not replace existing staff accounts. Do not put real account passwords or hashes in Git, SQL seed data, or command arguments. Deactivate an account by setting `is_active` to `false`; existing sessions then stop working.

Local demo: after starting the API once with the optional values in `.env.example`, use `staff@example.org` / `CampusStaffDemo!` at `/staff/login`.
