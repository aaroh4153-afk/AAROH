import { existsSync, readFileSync } from 'node:fs'
import { createError, getHeader } from 'h3'
import type { H3Event } from 'h3'
import { query } from './db'
import { mapAuthUserProfile, type AuthUserRow } from './commerce'
import type { AccountProfile } from '~/data/account'

interface FirebaseServiceAccount {
  project_id?: string
  client_email?: string
  private_key?: string
}

/**
 * The subset of a Firebase ID token this app relies on. Declared locally so the
 * module does not have to load `firebase-admin` at import time.
 */
export interface DecodedIdToken {
  uid: string
  sub: string
  email?: string
  email_verified?: boolean
  phone_number?: string
  name?: string
  picture?: string
  [claim: string]: unknown
}

function readRawServiceAccount(): string {
  const config = useRuntimeConfig()
  const raw: unknown = config.firebaseServiceAccountJson || process.env.NUXT_FIREBASE_SERVICE_ACCOUNT_JSON || ''

  // Nitro maps NUXT_* variables onto runtimeConfig and parses JSON-looking values,
  // so a perfectly valid service account can arrive here as an object already.
  const value = (typeof raw === 'object' && raw !== null ? JSON.stringify(raw) : String(raw))
    .trim()
    .replace(/^\uFEFF/, '')

  if (!value || value.startsWith('{') || value.startsWith('"')) return value

  // Hosting providers also mount secrets as files; a path is easier to manage
  // than a two-kilobyte dashboard value that can be cut off while pasting.
  try {
    if (existsSync(value)) return readFileSync(value, 'utf8').trim().replace(/^\uFEFF/, '')
  } catch {
    // No filesystem (Cloudflare Workers) or an unreadable path: treat as a literal value.
  }

  return value
}

/**
 * Escapes real line breaks and tabs that ended up inside JSON strings, which is
 * what happens when the service-account file is pasted into a hosting dashboard
 * and the editor turns the `\n` sequences into actual newlines.
 */
function escapeRawControlCharacters(value: string): string {
  let insideString = false
  let afterBackslash = false
  let result = ''

  for (const character of value) {
    if (insideString) {
      if (afterBackslash) {
        afterBackslash = false
        result += character
        continue
      }
      if (character === '\\') {
        afterBackslash = true
        result += character
        continue
      }
      if (character === '"') {
        insideString = false
        result += character
        continue
      }
      if (character === '\n' || character === '\r' || character === '\t') {
        result +=
          character === '\n' ? '\\n' : character === '\r' ? '\\r' : '\\t'
        continue
      }
      result += character
      continue
    }

    if (character === '"') insideString = true
    result += character
  }

  return result
}

function parseServiceAccount(rawAccount: string): FirebaseServiceAccount | null {
  if (!rawAccount) return null

  // Hosting dashboards often keep the quotes that wrapped the value in .env.
  const unquoted =
    rawAccount.length > 1 && rawAccount.startsWith('"') && rawAccount.endsWith('"')
      ? rawAccount.slice(1, -1).replace(/\\"/g, '"')
      : rawAccount

  let parsedAccount: unknown
  try {
    parsedAccount = JSON.parse(unquoted)
  } catch {
    try {
      parsedAccount = JSON.parse(escapeRawControlCharacters(unquoted))
    } catch {
      return null
    }
  }

  if (typeof parsedAccount !== 'object' || parsedAccount === null) return null

  const account = parsedAccount as FirebaseServiceAccount
  if (!account.project_id || !account.client_email || !account.private_key) return null

  // A double-escaped key (`\\n` in the dashboard) survives JSON.parse with the
  // escapes intact; firebase-admin needs real line breaks to read the PEM.
  return { ...account, private_key: String(account.private_key).replace(/\\n/g, '\n') }
}

/** Low-sensitivity state of the service-account config, for /api/health. */
export function getFirebaseAccountStatus(): 'ok' | 'missing' | 'invalid' {
  const rawAccount = readRawServiceAccount()
  if (!rawAccount) return 'missing'
  return parseServiceAccount(rawAccount) ? 'ok' : 'invalid'
}

function getFirebaseProjectId(): string {
  const config = useRuntimeConfig()
  const projectId = String(
    config.public.firebaseProjectId || process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  ).trim()

  if (!projectId) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Set NUXT_PUBLIC_FIREBASE_PROJECT_ID to verify Firebase sign-ins.',
    })
  }

  return projectId
}

// Firebase signs ID tokens with the same Google keys as `securetoken`. Fetching
// the JWKS and verifying RS256 with WebCrypto works on Node and on Workers,
// unlike firebase-admin, whose jwks-rsa dependency cannot run in workerd.
const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
const JWKS_TTL_MS = 60 * 60 * 1000

let jwksCache: { keys: Array<Record<string, unknown>>; expiresAt: number } | null = null

async function loadGoogleKeys(force = false): Promise<Array<Record<string, unknown>>> {
  if (!force && jwksCache && jwksCache.expiresAt > Date.now()) return jwksCache.keys

  const response = await fetch(GOOGLE_JWKS_URL, { headers: { accept: 'application/json' } })
  if (!response.ok) {
    throw new Error(`Google token keys returned ${response.status}`)
  }

  const body = (await response.json()) as { keys?: Array<Record<string, unknown>> }
  const keys = Array.isArray(body.keys) ? body.keys : []
  if (!keys.length) throw new Error('Google token keys response had no keys')

  jwksCache = { keys, expiresAt: Date.now() + JWKS_TTL_MS }
  return keys
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '=',
  )
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

function decodeJsonPart<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as T
}

function tokenError(code: string, message: string): Error {
  const error = new Error(message) as Error & { code?: string }
  error.code = code
  return error
}

interface IdTokenHeader {
  alg?: string
  kid?: string
}

interface IdTokenClaims {
  aud?: string
  iss?: string
  sub?: string
  exp?: number
  iat?: number
  auth_time?: number
  [claim: string]: unknown
}

async function verifyIdToken(token: string, projectId: string): Promise<DecodedIdToken> {
  const parts = token.split('.')
  if (parts.length !== 3) throw tokenError('auth/argument-error', 'Malformed ID token')

  const header = decodeJsonPart<IdTokenHeader>(parts[0]!)
  if (header.alg !== 'RS256' || !header.kid) {
    throw tokenError('auth/argument-error', 'Unsupported ID token header')
  }

  let keys = await loadGoogleKeys()
  let jwk = keys.find((key) => key.kid === header.kid)
  if (!jwk) {
    // Google rotates keys; refetch once before rejecting the token.
    keys = await loadGoogleKeys(true)
    jwk = keys.find((key) => key.kid === header.kid)
  }
  if (!jwk) throw tokenError('auth/invalid-id-token', 'Unknown ID token signing key')

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk as JsonWebKey,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )

  const signature = decodeBase64Url(parts[2]!)
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signature,
    signed,
  )

  if (!valid) throw tokenError('auth/invalid-id-token', 'Bad ID token signature')

  const claims = decodeJsonPart<IdTokenClaims>(parts[1]!)
  const now = Math.floor(Date.now() / 1000)

  if (typeof claims.exp !== 'number' || claims.exp <= now) {
    throw tokenError('auth/id-token-expired', 'ID token expired')
  }
  if (typeof claims.iat !== 'number' || claims.iat > now + 300) {
    throw tokenError('auth/invalid-id-token', 'ID token issued in the future')
  }
  if (claims.aud !== projectId) {
    throw tokenError('auth/invalid-id-token', 'ID token audience mismatch')
  }
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) {
    throw tokenError('auth/invalid-id-token', 'ID token issuer mismatch')
  }
  if (typeof claims.sub !== 'string' || !claims.sub) {
    throw tokenError('auth/invalid-id-token', 'ID token has no subject')
  }

  return { ...claims, uid: claims.sub, sub: claims.sub }
}

export async function verifyFirebaseRequest(event: H3Event): Promise<DecodedIdToken> {
  const authorization = getHeader(event, 'authorization') ?? ''
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]

  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Sign in is required.' })
  }

  const projectId = getFirebaseProjectId()

  try {
    return await verifyIdToken(token, projectId)
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    if (
      code === 'auth/argument-error' ||
      code === 'auth/id-token-expired' ||
      code === 'auth/id-token-revoked' ||
      code === 'auth/invalid-id-token' ||
      code === 'auth/user-disabled' ||
      code === 'auth/user-not-found'
    ) {
      throw createError({ statusCode: 401, statusMessage: 'Your sign-in session has expired.' })
    }

    console.error('[aaroh/auth] Firebase ID token verification failed.', error)
    throw createError({
      statusCode: 503,
      statusMessage: 'Could not verify your Firebase sign-in. Please try again.',
    })
  }
}

export async function verifyCustomerRequest(event: H3Event): Promise<DecodedIdToken> {
  const decoded = await verifyFirebaseRequest(event)
  const email = decoded.email?.trim()
  const phone = decoded.phone_number?.trim()

  // AAROH accounts are phone-first; a verified email is equally accepted.
  if (!(decoded.email_verified && email) && !phone) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Verify your phone number or email before using your AAROH account.',
    })
  }

  return decoded
}

export async function ensureCustomerRecord(decoded: DecodedIdToken): Promise<AccountProfile> {
  const email = decoded.email?.trim().toLowerCase() || null
  const phone = decoded.phone_number?.trim() || ''
  const emailVerified = Boolean(decoded.email_verified && email)
  const phoneVerified = Boolean(phone)

  if (!emailVerified && !phoneVerified) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Verify your phone number or email before saving your account.',
    })
  }

  const displayName = String(decoded.name ?? '').trim() || phone || email || 'AAROH customer'
  const photoUrl = String(decoded.picture ?? '').trim()
  const result = await query<AuthUserRow>(
    `INSERT INTO auth_users (
       firebase_uid, email, display_name, photo_url, phone, phone_verified,
       email_verified, created_at, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
     ON CONFLICT (firebase_uid) DO UPDATE SET
       email = COALESCE(EXCLUDED.email, auth_users.email),
       display_name = CASE
         WHEN auth_users.display_name <> '' THEN auth_users.display_name
         ELSE EXCLUDED.display_name
       END,
       photo_url = CASE
         WHEN auth_users.photo_url <> '' THEN auth_users.photo_url
         ELSE EXCLUDED.photo_url
       END,
       phone = CASE
         WHEN EXCLUDED.phone <> '' THEN EXCLUDED.phone
         ELSE auth_users.phone
       END,
       phone_verified = auth_users.phone_verified OR EXCLUDED.phone_verified,
       email_verified = auth_users.email_verified OR EXCLUDED.email_verified,
       updated_at = now()
     RETURNING firebase_uid, email, display_name, photo_url, phone, phone_verified,
               email_verified, created_at, updated_at`,
    [decoded.uid, email, displayName, photoUrl, phone, phoneVerified, emailVerified],
  )

  const profile = result.rows[0]
  if (!profile) {
    throw createError({ statusCode: 500, statusMessage: 'The account profile could not be saved.' })
  }

  // The first verified account becomes the studio owner when no admin exists yet.
  await query(
    `UPDATE auth_users SET is_admin = true
     WHERE firebase_uid = (
       SELECT firebase_uid FROM auth_users
       WHERE email_verified
         AND NOT EXISTS (SELECT 1 FROM auth_users WHERE is_admin)
       ORDER BY created_at ASC
       LIMIT 1
     )`,
  )

  return mapAuthUserProfile(profile)
}

/** Studio access: the configured owner email, or the account flagged in auth_users. */
export async function isStudioAdmin(decoded: DecodedIdToken): Promise<boolean> {
  const config = useRuntimeConfig()
  const allowedEmail = String(
    config.studioAdminEmail || process.env.NUXT_STUDIO_ADMIN_EMAIL || '',
  )
    .trim()
    .toLowerCase()

  if (
    allowedEmail &&
    decoded.email_verified &&
    decoded.email?.trim().toLowerCase() === allowedEmail
  ) {
    return true
  }

  const result = await query<{ is_admin: boolean }>(
    'SELECT is_admin FROM auth_users WHERE firebase_uid = $1',
    [decoded.uid],
  )
  return Boolean(result.rows[0]?.is_admin)
}

export async function verifyStudioAdmin(event: H3Event): Promise<DecodedIdToken> {
  const decoded = await verifyFirebaseRequest(event)
  if (!(await isStudioAdmin(decoded))) {
    throw createError({
      statusCode: 403,
      statusMessage:
        'This account cannot change the studio. Sign in with the studio owner account.',
    })
  }

  return decoded
}

/**
 * Firebase Admin Auth, loaded on demand. It is Node-only (its jwks-rsa dependency
 * cannot run in workerd), so importing it lazily keeps sign-in and checkout working
 * on Cloudflare and only limits the email-verification link feature there.
 */
export async function getFirebaseAdmin() {
  const account = parseServiceAccount(readRawServiceAccount())
  if (!account) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Firebase Admin is not configured on the server.',
    })
  }

  try {
    const { cert, getApps, initializeApp } = await import('firebase-admin/app')
    const { getAuth } = await import('firebase-admin/auth')
    const existingApp = getApps().find((app) => app.name === 'aaroh-auth')
    if (existingApp) return getAuth(existingApp)

    const app = initializeApp(
      {
        credential: cert({
          projectId: account.project_id,
          clientEmail: account.client_email,
          privateKey: account.private_key,
        }),
      },
      'aaroh-auth',
    )
    return getAuth(app)
  } catch (error) {
    console.error('[aaroh/auth] Firebase Admin credentials could not be loaded.', error)
    throw createError({
      statusCode: 503,
      statusMessage: 'Firebase Admin is not available on the server.',
    })
  }
}
