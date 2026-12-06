import assert from 'node:assert/strict'
import { scryptSync } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import { SignJWT, jwtVerify } from 'jose'

// Use isolated credentials and stub database reads; never connect to a real database.
process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:1/housing_test'
process.env.SESSION_SECRET = 'isolated-session-test-secret-at-least-32-characters'
process.env.STAFF_EMAIL = 'environment-only@example.org'
process.env.STAFF_PASSWORD = 'UnusedLegacyPassword!'

const { Staff, Student } = await import('./models.js')
const { sessionRoutes, requireSession, requireRole } = await import('./session.js')
const { importLegacyStaffAccount } = await import('./staffAccounts.js')
const { matchesPassword } = await import('./passwords.js')

test('student and staff sign-in portals enforce account roles', async (t) => {
  const salt = Buffer.alloc(16, 1)
  const passwordHash = `scrypt:${salt.toString('hex')}:${scryptSync('HousingDemo!', salt, 64).toString('hex')}`
  const originalFindOne = Student.findOne
  const originalStaffFindOne = Staff.findOne
  const originalStaffFindByPk = Staff.findByPk
  const staffHash = `scrypt:${salt.toString('hex')}:${scryptSync('CampusStaffDemo!', salt, 64).toString('hex')}`
  const staffAccounts = new Map([
    ['staff@example.org', { staffId: 7, passwordHash: staffHash, isActive: true }],
    ['second@example.org', { staffId: 8, passwordHash: staffHash, isActive: true }],
    ['disabled@example.org', { staffId: 9, passwordHash: staffHash, isActive: false }],
  ])
  Staff.findOne = async (options) => staffAccounts.get(options.where.logic) ?? null
  Staff.findByPk = async (id) => [...staffAccounts.values()].find((staff) => staff.staffId === id) ?? null
  let studentLookups = 0
  Student.findOne = async (options) => {
    studentLookups += 1
    return options.where.logic === 'maya@example.org' ? { studentId: 1, passwordHash } : null
  }
  t.after(() => {
    Student.findOne = originalFindOne
    Staff.findOne = originalStaffFindOne
    Staff.findByPk = originalStaffFindByPk
  })

  const app = express()
  app.use(express.json())
  app.use('/api/session', sessionRoutes)
  app.get('/api/staff-check', requireSession, requireRole('staff'), (_request, response) => response.sendStatus(204))
  app.use((error, _request, response, _next) => {
    response.status(error.status ?? 500).json({ error: error.message })
  })
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())))
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/session`
  const signIn = (path, email, password) => fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const identity = async (response) => {
    assert.equal(response.status, 204)
    const cookie = response.headers.get('set-cookie')
    assert.match(cookie, /HttpOnly/i)
    const token = cookie.split(';')[0].split('=')[1]
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), {
      issuer: 'student-housing-email', algorithms: ['HS256'],
    })
    return payload
  }

  await t.test('student credentials issue a student session', async () => {
    const payload = await identity(await signIn('', ' Maya@Example.org ', 'HousingDemo!'))
    assert.equal(payload.role, 'student')
    assert.equal(payload.studentId, 1)
  })
  await t.test('staff credentials issue a staff session', async () => {
    const payload = await identity(await signIn('/staff', ' STAFF@example.org ', 'CampusStaffDemo!'))
    assert.equal(payload.role, 'staff')
    assert.equal(payload.staffId, 7)
    assert.equal(payload.studentId, undefined)
  })
  await t.test('additional database staff accounts can sign in', async () => {
    const payload = await identity(await signIn('/staff', 'second@example.org', 'CampusStaffDemo!'))
    assert.equal(payload.staffId, 8)
    assert.equal(payload.role, 'staff')
  })
  await t.test('environment credentials no longer authenticate directly', async () => {
    const response = await signIn('/staff', process.env.STAFF_EMAIL, process.env.STAFF_PASSWORD)
    assert.equal(response.status, 401)
    assert.equal(response.headers.get('set-cookie'), null)
  })
  await t.test('disabled staff accounts cannot sign in', async () => {
    assert.equal((await signIn('/staff', 'disabled@example.org', 'CampusStaffDemo!')).status, 401)
  })
  await t.test('staff sessions check the stored active account on every request', async () => {
    const response = await signIn('/staff', 'staff@example.org', 'CampusStaffDemo!')
    const cookie = response.headers.get('set-cookie').split(';')[0]
    const check = () => fetch(baseUrl.replace('/session', '/staff-check'), { headers: { Cookie: cookie } })
    assert.equal((await check()).status, 204)
    staffAccounts.get('staff@example.org').isActive = false
    try {
      assert.equal((await check()).status, 401)
    } finally {
      staffAccounts.get('staff@example.org').isActive = true
    }
  })
  await t.test('student sessions cannot access staff routes', async () => {
    const response = await signIn('', 'maya@example.org', 'HousingDemo!')
    const cookie = response.headers.get('set-cookie').split(';')[0]
    const check = await fetch(baseUrl.replace('/session', '/staff-check'), { headers: { Cookie: cookie } })
    assert.equal(check.status, 403)
  })
  await t.test('legacy staff sessions without a database identity are rejected', async () => {
    const token = await new SignJWT({ role: 'staff' }).setProtectedHeader({ alg: 'HS256' })
      .setIssuer('student-housing-email').setExpirationTime('1h')
      .sign(new TextEncoder().encode(process.env.SESSION_SECRET))
    const response = await fetch(baseUrl.replace('/session', '/staff-check'), {
      headers: { Cookie: `student_housing_session=${token}` },
    })
    assert.equal(response.status, 401)
  })
  await t.test('staff emails cannot register as students', async () => {
    const response = await fetch(`${baseUrl}/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'staff@example.org', password: 'HousingDemo!', firstName: 'Test', lastName: 'Staff', campusId: 1 }),
    })
    assert.equal(response.status, 409)
    assert.equal(response.headers.get('set-cookie'), null)
  })
  await t.test('there is no public staff registration endpoint', async () => {
    assert.equal((await signIn('/staff/register', 'new@example.org', 'CampusStaffDemo!')).status, 404)
  })
  await t.test('student portal rejects staff credentials', async () => {
    const response = await signIn('', 'staff@example.org', 'CampusStaffDemo!')
    assert.equal(response.status, 401)
    assert.equal(response.headers.get('set-cookie'), null)
    assert.match((await response.json()).error, /staff sign-in/)
  })
  await t.test('staff portal rejects student credentials without a student lookup', async () => {
    const before = studentLookups
    const response = await signIn('/staff', 'maya@example.org', 'HousingDemo!')
    assert.equal(response.status, 401)
    assert.equal(response.headers.get('set-cookie'), null)
    assert.equal(studentLookups, before)
  })
  await t.test('both portals reject incorrect passwords and unknown accounts', async () => {
    for (const [path, email, password] of [
      ['', 'maya@example.org', 'WrongPassword!'],
      ['/staff', 'staff@example.org', 'WrongPassword!'],
      ['', 'unknown@example.org', 'HousingDemo!'],
      ['/staff', 'unknown@example.org', 'CampusStaffDemo!'],
    ]) {
      const response = await signIn(path, email, password)
      assert.equal(response.status, 401)
      assert.equal(response.headers.get('set-cookie'), null)
    }
  })
  await t.test('both portals reject malformed credentials', async () => {
    for (const path of ['', '/staff']) {
      const response = await signIn(path, 'invalid', null)
      assert.equal(response.status, 401)
      assert.equal(response.headers.get('set-cookie'), null)
    }
  })
})

test('legacy staff import creates only missing accounts and is optional', async (t) => {
  const originalFindOrCreate = Staff.findOrCreate
  const originalEmail = process.env.STAFF_EMAIL
  const originalPassword = process.env.STAFF_PASSWORD
  const records = new Map()
  let calls = 0
  Staff.findOrCreate = async ({ where, defaults }) => {
    calls += 1
    if (records.has(where.email)) return [records.get(where.email), false]
    const record = { ...where, ...defaults }
    records.set(where.email, record)
    return [record, true]
  }
  t.after(() => {
    Staff.findOrCreate = originalFindOrCreate
    process.env.STAFF_EMAIL = originalEmail
    process.env.STAFF_PASSWORD = originalPassword
  })
  await importLegacyStaffAccount()
  const savedHash = records.get(originalEmail).passwordHash
  assert.equal(await matchesPassword(originalPassword, savedHash), true)
  process.env.STAFF_PASSWORD = 'ChangedEnvironmentPassword!'
  await importLegacyStaffAccount()
  assert.equal(records.get(originalEmail).passwordHash, savedHash)
  assert.equal(calls, 2)
  delete process.env.STAFF_EMAIL
  delete process.env.STAFF_PASSWORD
  await importLegacyStaffAccount()
  assert.equal(calls, 2)
})
