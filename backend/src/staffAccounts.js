import { Staff } from './models.js'
import { hashPassword, normalizeEmail, validPassword } from './passwords.js'

// Import the previous environment-based account once. Subsequent sign-ins and
// password changes use the database; an existing account is never overwritten.
export async function importLegacyStaffAccount() {
  const email = normalizeEmail(process.env.STAFF_EMAIL)
  const password = process.env.STAFF_PASSWORD
  if (!email || !validPassword(password)) return
  await Staff.findOrCreate({
    where: { email },
    defaults: { passwordHash: await hashPassword(password) },
  })
}
