import { watch } from 'vue'
import { useFirebaseAuth } from '~/composables/useFirebaseAuth'
import { useZpass } from '~/composables/useZpass'

/** Keeps the Zpass state in step with the signed-in account on every page. */
export default defineNuxtPlugin(() => {
  const { user } = useFirebaseAuth()
  const { load, clear } = useZpass()

  watch(
    user,
    (account) => {
      if (account) void load()
      else clear()
    },
    { immediate: true, flush: 'post' },
  )
})
