import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import { SignJWT } from 'jose'

// Stub database access so these regression tests never use a real database.
process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:1/housing_test'
process.env.SESSION_SECRET = 'isolated-housing-test-secret-at-least-32-characters'

const { Campus, HousingPlacement, HousingRequest, HousingUnit, Staff, sequelize } = await import('./models.js')
const { housingRoutes } = await import('./housing.js')

test('staff can correct referenced housing units without breaking campus and placement rules', async (t) => {
  let unit
  let placement
  let incomingRequest
  let saved
  const transaction = {}
  t.mock.method(Staff, 'findByPk', async () => ({ staffId: 1, isActive: true }))
  t.mock.method(Campus, 'findByPk', async (id) => [1, 2].includes(id) ? { campusId: id } : null)
  t.mock.method(sequelize, 'transaction', async (callback) => callback(transaction))
  t.mock.method(HousingUnit, 'findByPk', async (id, options) => {
    assert.equal(id, 7)
    assert.equal(options.transaction, transaction)
    assert.equal(options.lock, true)
    return unit
  })
  t.mock.method(HousingPlacement, 'findOne', async (options) => options.where.endedAt === null
    ? placement?.endedAt === null ? placement : null
    : placement)
  t.mock.method(HousingRequest, 'findOne', async () => incomingRequest)

  const app = express()
  app.use(express.json())
  app.use('/api', housingRoutes)
  app.use((error, _request, response, _next) => {
    response.status(error.status ?? 500).json({ error: error.message })
  })
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())))
  await once(server, 'listening')
  const token = await new SignJWT({ role: 'staff', staffId: 1 }).setProtectedHeader({ alg: 'HS256' })
    .setIssuer('student-housing-email').setExpirationTime('1h')
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET))
  const base = { campusId: 1, buildingName: 'Cypress Hall', unitLabel: '204', unitType: 'SINGLE_ROOM', isActive: true }
  const reset = () => {
    saved = null
    placement = null
    incomingRequest = null
    unit = { ...base, housingUnitId: 7, update: async (values, options) => {
      assert.equal(options.transaction, transaction)
      saved = values
    } }
  }
  const patch = (values) => fetch(`http://127.0.0.1:${server.address().port}/api/units/7`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: `student_housing_session=${token}` },
    body: JSON.stringify({ ...base, ...values }),
  })

  for (const history of ['request', 'placement']) {
    await t.test(`building, label, and type remain editable with ${history} history`, async () => {
      reset()
      if (history === 'request') incomingRequest = { requestId: 3 }
      else placement = { requestId: 3, endedAt: null }
      const changes = { buildingName: 'Updated Hall', unitLabel: '204-B', unitType: 'SHARED_ROOM_BED' }
      assert.equal((await patch(changes)).status, 204)
      assert.deepEqual(saved, { ...base, ...changes })
      assert.equal(unit.housingUnitId, 7)
    })
    await t.test(`campus changes are rejected with ${history} history`, async () => {
      reset()
      if (history === 'request') incomingRequest = { requestId: 3 }
      else placement = { requestId: 3, endedAt: '2026-01-01' }
      const response = await patch({ campusId: 2 })
      assert.equal(response.status, 409)
      assert.match((await response.json()).error, /campus cannot change/i)
      assert.equal(saved, null)
    })
  }
  await t.test('an unused unit can still change campus', async () => {
    reset()
    assert.equal((await patch({ campusId: 2 })).status, 204)
    assert.equal(saved.campusId, 2)
  })
  await t.test('an active placement still prevents retirement', async () => {
    reset()
    placement = { requestId: 3, endedAt: null }
    assert.equal((await patch({ isActive: false })).status, 409)
    assert.equal(saved, null)
  })
  await t.test('a completed placement allows retirement and detail corrections', async () => {
    reset()
    placement = { requestId: 3, endedAt: '2026-01-01' }
    assert.equal((await patch({ buildingName: 'Corrected Hall', isActive: false })).status, 204)
    assert.equal(saved.isActive, false)
    assert.equal(saved.buildingName, 'Corrected Hall')
  })
})
