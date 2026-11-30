import { verifyCustomerRequest } from '../../utils/firebaseAuth'
import { loadZpassMembership } from '../../utils/zpass'

/** GET /api/zpass — the signed-in customer's live AAROH Zpass. */
export default defineEventHandler(async (event) => {
  const decoded = await verifyCustomerRequest(event)
  return { membership: await loadZpassMembership(decoded.uid) }
})
