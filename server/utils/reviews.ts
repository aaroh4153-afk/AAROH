import { randomUUID } from 'node:crypto'
import { createError } from 'h3'
import type { DecodedIdToken } from 'firebase-admin/auth'
import { query } from './db'
import { REVIEW_LIMITS, type ProductReview } from '~/data/reviews'

interface ReviewRow {
  id: string
  product_id: string
  author_name: string
  rating: number
  body: string
  images: unknown
  created_at: Date | string
  premium: boolean
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((entry) => String(entry)).filter(Boolean) : []
}

function mapReview(row: ReviewRow): ProductReview {
  return {
    id: row.id,
    productId: row.product_id,
    authorName: row.author_name,
    rating: Number(row.rating) || 5,
    body: row.body,
    images: toStringArray(row.images),
    createdAt: toIso(row.created_at),
    premium: Boolean(row.premium),
  }
}

export async function loadProductReviews(productId: string): Promise<ProductReview[]> {
  const { rows } = await query<ReviewRow>(
    `SELECT r.id, r.product_id, r.author_name, r.rating, r.body, r.images, r.created_at,
            (m.firebase_uid IS NOT NULL) AS premium
     FROM product_reviews r
     LEFT JOIN zpass_memberships m
       ON m.firebase_uid = r.firebase_uid
      AND m.status = 'active'
      AND m.expires_at > now()
     WHERE r.product_id = $1
     ORDER BY r.created_at DESC
     LIMIT 60`,
    [productId],
  )
  return rows.map(mapReview)
}

function parseImages(input: unknown): string[] {
  if (input === undefined || input === null) return []
  if (!Array.isArray(input)) {
    throw createError({ statusCode: 400, statusMessage: 'Review photos must be a list.' })
  }
  if (input.length > REVIEW_LIMITS.maxImages) {
    throw createError({
      statusCode: 400,
      statusMessage: `Add no more than ${REVIEW_LIMITS.maxImages} photos.`,
    })
  }

  return input.map((entry) => {
    const value = String(entry ?? '').trim()
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value)) {
      throw createError({ statusCode: 400, statusMessage: 'Upload photos as JPG, PNG or WebP.' })
    }
    if (value.length > REVIEW_LIMITS.maxImageChars) {
      throw createError({
        statusCode: 413,
        statusMessage: 'One of those photos is too large. Try a smaller image.',
      })
    }
    return value
  })
}

export interface ReviewInput {
  rating: number
  body: string
  images: string[]
}

function parseReview(input: unknown): ReviewInput {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid review payload.' })
  }

  const body = input as Record<string, unknown>
  const rating = Math.round(Number(body.rating) || 0)
  if (rating < 1 || rating > 5) {
    throw createError({ statusCode: 400, statusMessage: 'Choose a rating from 1 to 5 stars.' })
  }

  const text = String(body.body ?? '').trim()
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length < REVIEW_LIMITS.minWords) {
    throw createError({ statusCode: 400, statusMessage: 'Write a few words about the piece.' })
  }
  if (words.length > REVIEW_LIMITS.maxWords) {
    throw createError({
      statusCode: 400,
      statusMessage: `Keep the review to ${REVIEW_LIMITS.maxWords} words or fewer.`,
    })
  }

  return { rating, body: text, images: parseImages(body.images) }
}

/**
 * Reviews are only open on a piece the customer actually received: the server
 * checks for a Delivered order containing this product before writing anything.
 */
export async function saveProductReview(
  decoded: DecodedIdToken,
  productId: string,
  input: unknown,
): Promise<ProductReview> {
  const review = parseReview(input)

  const product = await query<{ id: string }>(
    `SELECT id FROM products WHERE id = $1 AND status = 'active' LIMIT 1`,
    [productId],
  )
  if (!product.rows[0]) {
    throw createError({ statusCode: 404, statusMessage: 'This piece is no longer available.' })
  }

  const delivered = await query<{ id: string }>(
    `SELECT o.id
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE o.firebase_uid = $1 AND o.delivery_status = 'Delivered' AND oi.product_id = $2
     LIMIT 1`,
    [decoded.uid, productId],
  )
  const order = delivered.rows[0]
  if (!order) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Reviews open once an order with this piece is delivered.',
    })
  }

  const profile = await query<{ display_name: string; email: string | null }>(
    'SELECT display_name, email FROM auth_users WHERE firebase_uid = $1',
    [decoded.uid],
  )
  const authorName =
    profile.rows[0]?.display_name?.trim() ||
    String(decoded.name ?? '').trim() ||
    profile.rows[0]?.email?.split('@')[0] ||
    'AAROH customer'

  const { rows } = await query<ReviewRow>(
    `INSERT INTO product_reviews (
       id, product_id, firebase_uid, author_name, rating, body, images, order_id, created_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, now())
     ON CONFLICT (product_id, firebase_uid) DO UPDATE SET
       author_name = EXCLUDED.author_name,
       rating = EXCLUDED.rating,
       body = EXCLUDED.body,
       images = EXCLUDED.images,
       order_id = EXCLUDED.order_id,
       created_at = now()
     RETURNING id, product_id, author_name, rating, body, images, created_at`,
    [
      randomUUID(),
      productId,
      decoded.uid,
      authorName,
      review.rating,
      review.body,
      JSON.stringify(review.images),
      order.id,
    ],
  )

  const saved = rows[0]
  if (!saved) {
    throw createError({ statusCode: 500, statusMessage: 'The review could not be saved.' })
  }

  const premium = await query<{ active: boolean }>(
    `SELECT true AS active FROM zpass_memberships
     WHERE firebase_uid = $1 AND status = 'active' AND expires_at > now() LIMIT 1`,
    [decoded.uid],
  )

  return mapReview({ ...saved, premium: Boolean(premium.rows[0]) })
}
