import assert from 'node:assert/strict'
import { scryptSync } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import { jwtVerify } from 'jose'

// Use isolated credentials and stub database reads; never connect to a real database.
process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:1/housing_test'
process.env.SESSION_SECRET = 'isolated-session-test-secret-at-least-32-characters'
process.env.STAFF_EMAIL = 'staff@example.org'
process.env.STAFF_PASSWORD = 'CampusStaffDemo!'

const { Student } = await import('./models.js')
const { sessionRoutes } = await import('./session.js')

test('student and staff sign-in portals enforce account roles', async (t) => {
  const salt = Buffer.alloc(16, 1)
  const passwordHash = `scrypt:${salt.toString('hex')}:${scryptSync('HousingDemo!', salt, 64).toString('hex')}`
  const originalFindOne = Student.findOne
  let studentLookups = 0
  Student.findOne = async (options) => {
    studentLookups += 1
    return options.where.logic === 'maya@example.org' ? { studentId: 1, passwordHash } : null
  }
  t.after(() => { Student.findOne = originalFindOne })

  const app = express()
  app.use(express.json())
  app.use('/api/session', sessionRoutes)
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
    assert.equal(payload.studentId, undefined)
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
