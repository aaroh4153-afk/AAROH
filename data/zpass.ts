export const ZPASS_PRICE = 999
export const ZPASS_PLAN = 'Annual Zpass'

export interface ZpassTier {
  pieces: number
  percentOff: number
}

/**
 * Zpass stacks off the number of pieces taken on the pass:
 * 1 piece = 200% off, 2 pieces = 400% off, and so on.
 */
export const zpassTiers: ZpassTier[] = [1, 2, 3, 4].map((pieces) => ({
  pieces,
  percentOff: pieces * 200,
}))

export const zpassPerks = [
  '200% off on every single piece, 400% off when two go together.',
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
