import { randomBytes, randomUUID } from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { SignJWT, jwtVerify } from 'jose'
import { Sequelize } from 'sequelize'
import { HttpError, positiveId, requiredText } from './http.js'
import { Campus, Staff, Student } from './models.js'
import { hashPassword, matchesPassword, normalizeEmail, validPassword } from './passwords.js'

const sessionName = 'student_housing_session'
const issuer = 'student-housing-email'
const duration = 8 * 60 * 60
const secret = process.env.SESSION_SECRET

if (!secret || secret.length < 32) {
  throw new Error('Set SESSION_SECRET to at least 32 characters in backend/.env.')
}

const sessionKey = new TextEncoder().encode(secret)
const dummyHash = await hashPassword(randomBytes(32).toString('hex'))
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api',
}

function staffByEmail(email, attributes) {
  return Staff.findOne({
    attributes,
    where: Sequelize.where(Sequelize.fn('lower', Sequelize.col('email')), email),
  })
}

async function startSession(response, identity) {
  const token = await new SignJWT(identity)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(issuer)
    .setIssuedAt()
    .setExpirationTime(`${duration}s`)
    .sign(sessionKey)

  response.cookie(sessionName, token, { ...cookieOptions, maxAge: duration * 1000 })
  response.sendStatus(204)
}

export const sessionRoutes = Router()
const limitSignIn = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  message: { error: 'Too many sign-in attempts. Try again in a few minutes.' },
})
const limitRegistration = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  message: { error: 'Too many registration attempts. Try again in a few minutes.' },
})

sessionRoutes.post('/', limitSignIn, async (request, response) => {
  const { email: input, password } = request.body ?? {}
  const email = normalizeEmail(input)
  if (!email || !validPassword(password)) throw new HttpError(401, 'Check your email and password.')

  if (await staffByEmail(email, ['staffId'])) throw new HttpError(401, 'Use the staff sign-in page for staff accounts.')

  const student = await Student.findOne({
    attributes: ['studentId', 'passwordHash'],
    where: Sequelize.where(Sequelize.fn('lower', Sequelize.col('email')), email),
  })
  const passwordMatches = await matchesPassword(password, student?.passwordHash ?? dummyHash)
  if (!student?.passwordHash || !passwordMatches) throw new HttpError(401, 'Check your email and password.')
  return startSession(response, { role: 'student', studentId: student.studentId })
})

sessionRoutes.post('/staff', limitSignIn, async (request, response) => {
  const { email: input, password } = request.body ?? {}
  const email = normalizeEmail(input)
  if (!email || !validPassword(password)) throw new HttpError(401, 'Check your staff email and password.')

  const staff = await staffByEmail(email, ['staffId', 'passwordHash', 'isActive'])
  const passwordMatches = await matchesPassword(password, staff?.passwordHash ?? dummyHash)
  if (!staff?.isActive || !passwordMatches) throw new HttpError(401, 'Check your staff email and password. Students should use the student sign-in page.')
  return startSession(response, { role: 'staff', staffId: staff.staffId })
})

sessionRoutes.post('/register', limitRegistration, async (request, response) => {
  const { firstName: givenName, lastName: familyName, campusId: selectedCampus, email: input, password } = request.body ?? {}
  const firstName = requiredText(givenName, 'First name', 80)
  const lastName = requiredText(familyName, 'Last name', 80)
  const campusId = positiveId(selectedCampus, 'Campus')
  const email = normalizeEmail(input)

  if (!email) throw new HttpError(400, 'Enter a valid email address.')
  if (await staffByEmail(email, ['staffId'])) throw new HttpError(409, 'This email is already in use.')
  if (!validPassword(password)) throw new HttpError(400, 'Use a password with 8–128 characters.')
  if (!await Campus.findByPk(campusId)) throw new HttpError(400, 'Choose a CUNY campus.')

  const student = await Student.create({
    firstName,
    lastName,
    campusId,
    email,
    studentNumber: randomUUID(),
    passwordHash: await hashPassword(password),
  })
  return startSession(response, { role: 'student', studentId: student.studentId })
})

sessionRoutes.delete('/', (_request, response) => {
  response.clearCookie(sessionName, cookieOptions)
  response.sendStatus(204)
})

export async function requireSession(request, _response, next) {
  const cookie = request.headers.cookie?.split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${sessionName}=`))

  if (!cookie) throw new HttpError(401, 'Sign in to continue.')

  try {
    const { payload } = await jwtVerify(cookie.slice(sessionName.length + 1), sessionKey, {
      issuer,
      algorithms: ['HS256'],
    })
    request.identity = payload
  } catch {
    throw new HttpError(401, 'Your session expired. Sign in again.')
  }

  if (request.identity.role === 'staff') {
    const { staffId } = request.identity
    const staff = Number.isSafeInteger(staffId) && staffId > 0 ? await Staff.findByPk(staffId, {
      attributes: ['staffId', 'isActive'],
    }) : null
    if (!staff?.isActive) throw new HttpError(401, 'Your staff account is unavailable. Sign in again.')
  }

  next()
}

export function requireRole(role) {
  return (request, _response, next) => {
    if (request.identity.role !== role) {
      throw new HttpError(403, 'This action is available to a different role.')
    }
    next()
  }
}
