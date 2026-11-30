import { createError } from 'h3'
import { loadProductReviews } from '../../../utils/reviews'

/** GET /api/products/:id/reviews — the public, live review feed for one piece. */
export default defineEventHandler(async (event) => {
  const id = String(getRouterParam(event, 'id') ?? '').trim()
  if (!id) throw createError({ statusCode: 400, statusMessage: 'A product id is required.' })

  const reviews = await loadProductReviews(id)
  const count = reviews.length
  const average = count
    ? Math.round((reviews.reduce((total, review) => total + review.rating, 0) / count) * 10) / 10
    : 0

  return { reviews, count, average }
})
