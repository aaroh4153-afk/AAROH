<script setup lang="ts">
/**
 * Full-screen white loading screen showing only the AAROH wordmark. It covers
 * the site until the page is mounted and the account check has answered, and
 * again while a client-side navigation is fetching data, then fades away.
 */
const FADE_MIN_MS = 650
/** Never keep the white screen up longer than this, even if the auth check hangs. */
const BOOT_CAP_MS = 5000
const NAV_DELAY_MS = 140
const NAV_MIN_MS = 420

const nuxtApp = useNuxtApp()
const { ready: authReady } = useFirebaseAuth()

const mounted = ref(false)
const minElapsed = ref(false)
const bootCapped = ref(false)
const navigating = ref(false)
let hideNavTimer: ReturnType<typeof setTimeout> | undefined
let showNavTimer: ReturnType<typeof setTimeout> | undefined
let navShownAt = 0

function startNavigation() {
  if (showNavTimer) clearTimeout(showNavTimer)
  if (hideNavTimer) clearTimeout(hideNavTimer)
  showNavTimer = setTimeout(() => {
    navShownAt = Date.now()
    navigating.value = true
  }, NAV_DELAY_MS)
}

function endNavigation() {
  if (showNavTimer) clearTimeout(showNavTimer)
  showNavTimer = undefined
  if (!navigating.value) return
  const remaining = Math.max(0, NAV_MIN_MS - (Date.now() - navShownAt))
  hideNavTimer = setTimeout(() => {
    navigating.value = false
  }, remaining)
}

const bootPending = computed(
  () => !mounted.value || (!authReady.value && !bootCapped.value),
)
const pending = computed(() => bootPending.value || navigating.value)
const visible = computed(() => pending.value || !minElapsed.value)

let minTimer: ReturnType<typeof setTimeout> | undefined
let capTimer: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  mounted.value = true
  minTimer = setTimeout(() => {
    minElapsed.value = true
  }, FADE_MIN_MS)
  capTimer = setTimeout(() => {
    bootCapped.value = true
  }, BOOT_CAP_MS)
})

watch(
  visible,
  (isVisible) => {
    if (typeof document === 'undefined') return
    document.body.style.overflow = isVisible ? 'hidden' : ''
  },
  { immediate: true },
)

const offStart = nuxtApp.hook('page:loading:start', startNavigation)
const offEnd = nuxtApp.hook('page:loading:end', endNavigation)

onBeforeUnmount(() => {
  if (minTimer) clearTimeout(minTimer)
  if (capTimer) clearTimeout(capTimer)
  if (showNavTimer) clearTimeout(showNavTimer)
  if (hideNavTimer) clearTimeout(hideNavTimer)
  if (typeof document !== 'undefined') document.body.style.overflow = ''
  offStart()
  offEnd()
})
</script>

<template>
  <div v-if="visible" class="aaroh-screen" role="status" aria-live="polite" aria-busy="true">
    <span class="aaroh-screen__wordmark">AAROH.</span>
    <span class="aaroh-screen__sr">Loading</span>
  </div>
</template>

<style scoped>
.aaroh-screen {
  position: fixed;
  inset: 0;
  z-index: 99999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  user-select: none;
}

.aaroh-screen__wordmark {
  font-family: var(--font-logo), 'Space Grotesk', -apple-system, sans-serif;
  font-size: clamp(3.5rem, 12vw, 8rem);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1;
  color: var(--primary, #0012db);
  animation: aaroh-screen-mark 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.aaroh-screen__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes aaroh-screen-mark {
  0% {
    opacity: 0;
    transform: scale(0.95);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .aaroh-screen__wordmark {
    animation: none;
  }
}
</style>
