<script setup lang="ts">
/**
 * Full-screen white loading screen with the illustrated leg swing. It covers the
 * site until the page is mounted and the account check has answered, and again
 * while a client-side navigation is fetching data, then fades away.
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
    <AarohLoaderArt class="aaroh-screen__art" />
    <p class="aaroh-screen__label">
      Loading
      <span class="aaroh-screen__dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </p>
  </div>
</template>

<style scoped>
.aaroh-screen {
  position: fixed;
  inset: 0;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(0.75rem, 2vh, 1.25rem);
  background: #ffffff;
}

.aaroh-screen__art {
  width: clamp(180px, 30vw, 280px);
}

.aaroh-screen__label {
  display: inline-flex;
  align-items: baseline;
  gap: 0.1rem;
  margin: 0;
  color: var(--text-secondary, #5a5a5a);
  font-size: 0.7rem;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.aaroh-screen__dots {
  display: inline-flex;
  gap: 3px;
  margin-left: 2px;
}

.aaroh-screen__dots i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
  animation: aaroh-screen-dot 1.05s ease-in-out infinite;
}

.aaroh-screen__dots i:nth-child(2) {
  animation-delay: 0.14s;
}

.aaroh-screen__dots i:nth-child(3) {
  animation-delay: 0.28s;
}

@keyframes aaroh-screen-dot {
  0%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .aaroh-screen__dots i {
    animation: none;
  }
}
</style>
