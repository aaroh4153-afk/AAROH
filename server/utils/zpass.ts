import { createError } from 'h3'
import type { DecodedIdToken } from 'firebase-admin/auth'
import { query } from './db'
import { ZPASS_PLAN, ZPASS_PRICE, type ZpassMembership } from '~/data/zpass'

interface ZpassRow {
  plan: string
  price: number
  payment_method: string
  status: string
  activated_at: Date | string
  expires_at: Date | string
}

const paymentMethods = ['UPI', 'Card', 'Net Banking']

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function mapMembership(row: ZpassRow): ZpassMembership {
  return {
    status: 'active',
    plan: row.plan,
    price: row.price,
    paymentMethod: row.payment_method,
    activatedAt: toIso(row.activated_at),
    expiresAt: toIso(row.expires_at),
  }
}

/** The signed-in customer's live Zpass, or null when they never took one. */
export async function loadZpassMembership(uid: string): Promise<ZpassMembership | null> {
  const { rows } = await query<ZpassRow>(
    `SELECT plan, price, payment_method, status, activated_at, expires_at
     FROM zpass_memberships
     WHERE firebase_uid = $1 AND status = 'active' AND expires_at > now()
     LIMIT 1`,
    [uid],
  )
  const row = rows[0]
  return row ? mapMembership(row) : null
}

/**
 * Takes the pass for a customer. There is no card gateway on this store yet, so
 * the chosen method is recorded with the pass and the studio confirms the UPI
 * transfer against the order reference.
 */
export async function activateZpass(
  decoded: DecodedIdToken,
  input: unknown,
): Promise<ZpassMembership> {
  const body = (input ?? {}) as Record<string, unknown>
  const method = String(body.paymentMethod ?? 'UPI').trim()
  if (!paymentMethods.includes(method)) {
    throw createError({ statusCode: 400, statusMessage: 'Choose UPI, card or net banking.' })
  }

  const { rows } = await query<ZpassRow>(
    `INSERT INTO zpass_memberships (
       firebase_uid, plan, price, payment_method, status, activated_at, expires_at, updated_at
     )
     VALUES ($1, $2, $3, $4, 'active', now(), now() + interval '1 year', now())
     ON CONFLICT (firebase_uid) DO UPDATE SET
       plan = EXCLUDED.plan,
       price = EXCLUDED.price,
       payment_method = EXCLUDED.payment_method,
       status = 'active',
       activated_at = now(),
       expires_at = now() + interval '1 year',
       updated_at = now()
     RETURNING plan, price, payment_method, status, activated_at, expires_at`,
    [decoded.uid, ZPASS_PLAN, ZPASS_PRICE, method],
  )

  const row = rows[0]
  if (!row) {
    throw createError({ statusCode: 500, statusMessage: 'The Zpass could not be activated.' })
  }
  return mapMembership(row)
}
