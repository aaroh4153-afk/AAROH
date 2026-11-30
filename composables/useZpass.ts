import type { ZpassMembership } from '~/data/zpass'
import { isZpassActive } from '~/data/zpass'
import { useFirebaseAuth } from './useFirebaseAuth'
import { isVerifiedAccount } from '~/utils/firebaseAuth'

/**
 * Shared AAROH Zpass state. Premium is only ever read from the server, so the
 * blue triangle cannot be switched on from the browser.
 */
export function useZpass() {
  const { user } = useFirebaseAuth()
  const membership = useState<ZpassMembership | null>('aaroh.zpass.membership', () => null)
  const loading = useState<boolean>('aaroh.zpass.loading', () => false)

  const isPremium = computed(() => isZpassActive(membership.value))

  async function authorization(): Promise<string> {
    const account = user.value
    if (!account || !isVerifiedAccount(account)) return ''
    return `Bearer ${await account.getIdToken()}`
  }

  async function load(): Promise<ZpassMembership | null> {
    const header = await authorization()
    if (!header) {
      membership.value = null
      return null
    }

    loading.value = true
    try {
      const data = await $fetch<{ membership: ZpassMembership | null }>('/api/zpass', {
        headers: { Authorization: header },
      })
      membership.value = data.membership
      return data.membership
    } catch (error) {
      console.warn('[aaroh/zpass] Could not load the Zpass.', error)
      membership.value = null
      return null
    } finally {
      loading.value = false
    }
  }

  async function join(paymentMethod = 'UPI'): Promise<ZpassMembership> {
    const header = await authorization()
    if (!header) {
      throw new Error('Sign in with a verified account to take the Zpass.')
    }

    loading.value = true
    try {
      const data = await $fetch<{ membership: ZpassMembership }>('/api/zpass', {
        method: 'POST',
        headers: { Authorization: header },
        body: { paymentMethod },
      })
      membership.value = data.membership
      return data.membership
    } finally {
      loading.value = false
    }
  }

  function clear() {
    membership.value = null
  }

  return { membership, loading, isPremium, load, join, clear }
}
