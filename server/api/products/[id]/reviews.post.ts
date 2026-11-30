import { createError } from 'h3'
import { verifyCustomerRequest } from '../../../utils/firebaseAuth'
import { saveProductReview } from '../../../utils/reviews'

/** POST /api/products/:id/reviews — only for a piece the customer received. */
export default defineEventHandler(async (event) => {
  const id = String(getRouterParam(event, 'id') ?? '').trim()
  if (!id) throw createError({ statusCode: 400, statusMessage: 'A product id is required.' })

  const decoded = await verifyCustomerRequest(event)
  const body = await readBody(event)
  const review = await saveProductReview(decoded, id, body)
  return { review }
})
