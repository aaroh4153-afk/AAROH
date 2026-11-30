<script setup lang="ts">
const STORAGE_KEY = 'aaroh.cookies.v1'
const open = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

function choose(value: 'all' | 'essential') {
  open.value = false
  try {
    window.localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}

onMounted(() => {
  try {
    if (window.localStorage.getItem(STORAGE_KEY)) return
  } catch {
    // Storage unavailable; ask once per page load.
  }

  timer = setTimeout(() => {
    open.value = true
  }, 1600)
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="cookie">
      <div v-if="open" class="cookie" role="dialog" aria-label="Cookie preferences">
        <h2>Let's get this over with…</h2>
        <p>
          We use cookies to make our website the best in game. To learn more about our
          cookie recipe, read our
          <NuxtLink to="/privacy">Privacy Policy</NuxtLink>.
        </p>
        <div class="cookie__actions">
          <button class="cookie__btn cookie__btn--ghost" type="button" @click="choose('essential')">
            No thanks, Im full.
          </button>
          <button class="cookie__btn cookie__btn--solid" type="button" @click="choose('all')">
            Allow cookies.
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.cookie {
  position: fixed;
  bottom: 16px;
  left: 16px;
  z-index: 8900;
  width: min(400px, calc(100vw - 32px));
  padding: 20px 20px 18px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.4);
  box-shadow: 0 18px 46px -24px rgba(12, 12, 16, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.65);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  color: #16161a;
  font-family: var(--font-outfit);
}

.cookie h2 {
  margin: 0 0 8px;
  font-family: var(--font-outfit);
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.cookie p {
  margin: 0;
  max-width: 44ch;
  color: #26262c;
  font-size: 0.8rem;
  line-height: 1.5;
}

.cookie p a {
  color: #16161a;
  font-weight: 600;
  text-decoration: none;
}

.cookie p a:hover {
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

.cookie__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.cookie__btn {
  display: inline-flex;
  min-height: 40px;
  flex: 1 1 130px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding-inline: 14px;
  border-radius: 1px;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  transition: background-color 0.2s ease, color 0.2s ease;
}

.cookie__btn--ghost {
  border: 1px solid rgba(22, 22, 26, 0.55);
  background: rgba(255, 255, 255, 0.32);
  color: #16161a;
}

.cookie__btn--ghost:hover {
  background: rgba(255, 255, 255, 0.62);
}

.cookie__btn--solid {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(24, 24, 28, 0.86);
  color: #fff;
}

.cookie__btn--solid:hover {
  background: rgba(12, 12, 14, 0.94);
}

.cookie-enter-active,
.cookie-leave-active {
  transition: opacity 0.3s ease, transform 0.35s var(--ease);
}

.cookie-enter-from,
.cookie-leave-to {
  opacity: 0;
  transform: translateY(14px);
}

@media (max-width: 560px) {
  .cookie {
    right: 12px;
    bottom: 12px;
    left: 12px;
    width: auto;
    padding: 18px 14px 16px;
  }

  .cookie__btn {
    flex-basis: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cookie-enter-active,
  .cookie-leave-active {
    transition: none;
  }
}
</style>
