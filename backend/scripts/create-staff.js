import { readFileSync } from 'node:fs'
import { Sequelize } from 'sequelize'
import { Staff, Student, sequelize } from '../src/models.js'
import { hashPassword, normalizeEmail, validPassword } from '../src/passwords.js'

try {
  const email = normalizeEmail(process.argv[2])
  if (!email) throw new Error('Provide a valid staff email as the command argument.')
  if (process.stdin.isTTY) throw new Error('Pipe the staff password to standard input; do not put it in command arguments.')
  const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '')
  if (!validPassword(password)) throw new Error('Use a password with 8–128 characters.')
  const student = await Student.findOne({
    attributes: ['studentId'],
    where: Sequelize.where(Sequelize.fn('lower', Sequelize.col('email')), email),
  })
  if (student) throw new Error('This email is already used by a student account.')
  const [, created] = await Staff.findOrCreate({
    where: { email },
    defaults: { passwordHash: await hashPassword(password) },
  })
  if (!created) throw new Error('A staff account already uses this email. No changes were made.')
  console.log(`Created staff account for ${email}.`)
} catch (error) {
  // Database errors can contain query parameters; never log them with credentials.
  console.error(error.name === 'Error' ? error.message : 'Could not create the staff account. Check the database and migration.')
  process.exitCode = 1
} finally {
  await sequelize.close()
}
