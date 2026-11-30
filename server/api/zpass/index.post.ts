import { verifyCustomerRequest } from '../../utils/firebaseAuth'
import { activateZpass } from '../../utils/zpass'

/** POST /api/zpass — take the pass with the chosen payment method. */
export default defineEventHandler(async (event) => {
  const decoded = await verifyCustomerRequest(event)
  const body = await readBody(event)
  return { membership: await activateZpass(decoded, body) }
})
