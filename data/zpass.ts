export const ZPASS_PRICE = 999
export const ZPASS_PLAN = 'Annual Zpass'
export const ZPASS_PER_PIECE = 200

export interface ZpassTier {
  pieces: number
  amountOff: number
}

/**
 * Zpass takes a flat amount off the number of pieces in the bag:
 * 1 piece = ₹200 off, 2 pieces = ₹400 off, and so on.
 */
export const zpassTiers: ZpassTier[] = [1, 2, 3, 4].map((pieces) => ({
  pieces,
  amountOff: pieces * ZPASS_PER_PIECE,
}))

export const zpassPerks = [
  '₹200 off every single piece, ₹400 off when two go together.',
  'Early access to every studio drop before it reaches the shop.',
  'Free shipping on all Zpass orders, no minimum.',
  'A blue Zpass triangle on your AAROH profile so the studio knows you.',
]

export interface ZpassMembership {
  status: 'active'
  plan: string
  price: number
  paymentMethod: string
  activatedAt: string
  expiresAt: string
}

export function isZpassActive(membership: ZpassMembership | null | undefined): boolean {
  if (!membership) return false
  return (
    membership.status === 'active' && new Date(membership.expiresAt).getTime() > Date.now()
  )
}
