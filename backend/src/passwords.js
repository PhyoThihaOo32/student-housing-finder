import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derivePassword = promisify(scrypt)

export function normalizeEmail(input) {
  const email = typeof input === 'string' ? input.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
}

export function validPassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await derivePassword(password, salt, 64)
  return ['scrypt', salt.toString('hex'), hash.toString('hex')].join(':')
}

export async function matchesPassword(password, encoded) {
  if (!encoded || !/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(encoded)) return false
  const [, salt, expected] = encoded.split(':')
  const hash = await derivePassword(password, Buffer.from(salt, 'hex'), 64)
  return timingSafeEqual(hash, Buffer.from(expected, 'hex'))
}
