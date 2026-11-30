<script setup lang="ts">
import { useStore } from '~/composables/useStore'
import { ZPASS_PRICE } from '~/data/zpass'

const route = useRoute()
const { products } = useStore()

const STORAGE_KEY = 'aaroh.zpass.offer.v1'
const suppressed = ['/zpass', '/checkout', '/privacy', '/account']

const open = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

/** Four product shots for the collage; a single piece repeats with new framing. */
const tiles = computed(() => {
  const images = products.value
    .map((product) => product.images[0])
    .filter((image): image is string => Boolean(image))
    .slice(0, 4)

  if (!images.length) return []
  return [0, 1, 2, 3].map((index) => images[index % images.length]!)
})

function dismiss() {
  open.value = false
  try {
    window.localStorage.setItem(STORAGE_KEY, 'dismissed')
  } catch {
    // Private mode: the offer simply returns on the next visit.
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) dismiss()
}

onMounted(() => {
  if (suppressed.includes(route.path)) return
  try {
    if (window.localStorage.getItem(STORAGE_KEY)) return
  } catch {
    // Storage unavailable; still show the offer once per page load.
  }

  timer = setTimeout(() => {
    open.value = true
  }, 5200)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="zpop">
      <div v-if="open" class="zpop" @click.self="dismiss">
        <div
          class="zpop__card"
          role="dialog"
          aria-modal="true"
          aria-label="AAROH Zpass offer"
        >
          <header class="zpop__bar">
            <span>Exclusive Zpass offer</span>
            <button class="zpop__close" type="button" aria-label="Close offer" @click="dismiss">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">
                <path d="M5 5l14 14M19 5 5 19" />
              </svg>
            </button>
          </header>

          <div class="zpop__stage">
            <div class="zpop__collage" aria-hidden="true">
              <template v-if="tiles.length">
                <figure class="zpop__tile zpop__tile--a"><img :src="tiles[0]" alt="" /></figure>
                <figure class="zpop__tile zpop__tile--b"><img :src="tiles[1]" alt="" /></figure>
                <figure class="zpop__tile zpop__tile--c"><img :src="tiles[2]" alt="" /></figure>
                <figure class="zpop__tile zpop__tile--d"><img :src="tiles[3]" alt="" /></figure>
              </template>
              <span class="zpop__badge"><i>+</i><b>ZPASS</b></span>
              <p class="zpop__display">200<span>%</span> OFF</p>
            </div>

            <div class="zpop__copy">
              <p class="zpop__lede">
                Take the AAROH Zpass and every piece unlocks 200% off. Two pieces,
                400% off. Three, 600% — it stacks with every piece you add.
              </p>
              <NuxtLink class="zpop__cta" to="/zpass" @click="dismiss">
                Unlock Zpass
              </NuxtLink>
              <p class="zpop__fine">
                * Zpass is ₹{{ ZPASS_PRICE }} for a year. 200% off applies per piece on Zpass
                orders — 1 piece 200%, 2 pieces 400%, 3 pieces 600%, and so on. The Zpass
                triangle appears on your AAROH profile as soon as the pass is paid. Offer
                valid while stock lasts. Cannot be applied to previous orders. See
                <NuxtLink to="/privacy">terms</NuxtLink>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.zpop {
  position: fixed;
  inset: 0;
  z-index: 9000;
  display: grid;
  place-items: center;
  padding: 18px;
  overflow-y: auto;
  background: rgba(20, 18, 14, 0.52);
  backdrop-filter: blur(3px);
  font-family: var(--font-bricolage);
}

.zpop__card {
  width: min(100%, 620px);
  max-height: calc(100svh - 36px);
  overflow-y: auto;
  border-radius: 2px;
  background: #f4f1e8;
  box-shadow: 0 32px 80px -30px rgba(0, 0, 0, 0.55);
  scrollbar-width: thin;
}

.zpop__bar {
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: #f2e1ec;
  color: #2a2230;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.32em;
  text-transform: uppercase;
}

.zpop__close {
  display: grid;
  width: 26px;
  height: 26px;
  flex: none;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: #2a2230;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.zpop__close:hover {
  transform: rotate(90deg);
}

.zpop__stage {
  padding: clamp(14px, 3vw, 24px) clamp(16px, 3.4vw, 28px) clamp(22px, 3vw, 30px);
}

.zpop__collage {
  position: relative;
  height: clamp(230px, 38vh, 300px);
  margin-bottom: clamp(12px, 2vw, 20px);
  overflow: hidden;
}

.zpop__tile {
  position: absolute;
  margin: 0;
  overflow: hidden;
  border: 1px solid rgba(42, 34, 30, 0.1);
  background: #fff;
  box-shadow: 0 18px 32px -24px rgba(42, 34, 30, 0.5);
}

.zpop__tile img {
  width: 100%;
  height: 100%;
  padding: 8%;
  object-fit: contain;
}

.zpop__tile--a {
  top: -8%;
  left: -7%;
  width: 28%;
  height: 44%;
  transform: rotate(-1.5deg);
}

.zpop__tile--b {
  bottom: 2%;
  left: 1%;
  width: 25%;
  height: 42%;
}

.zpop__tile--c {
  top: 4%;
  right: -6%;
  width: 27%;
  height: 60%;
  transform: rotate(1deg);
}

.zpop__tile--d {
  right: 8%;
  bottom: -8%;
  width: 22%;
  height: 36%;
}

.zpop__display {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 3;
  width: 100%;
  margin: 0;
  color: #2c2a26;
  font-family: 'Playfair Display', 'Times New Roman', serif;
  font-size: clamp(3.2rem, 10.5vw, 5.1rem);
  font-weight: 500;
  letter-spacing: -0.015em;
  line-height: 0.9;
  text-align: center;
  transform: translate(-50%, -50%);
}

.zpop__display span {
  font-size: 0.62em;
}

.zpop__badge {
  position: absolute;
  top: 33%;
  left: 56%;
  z-index: 2;
  display: grid;
  width: clamp(78px, 17vw, 104px);
  height: clamp(52px, 11vw, 68px);
  place-content: center;
  border-radius: 50%;
  background: #b06346;
  color: #f6ede4;
  font-size: clamp(0.5rem, 1.2vw, 0.58rem);
  letter-spacing: 0.16em;
  line-height: 1.35;
  text-align: center;
  text-transform: uppercase;
  transform: rotate(-13deg);
}

.zpop__badge b {
  display: block;
  font-size: 1.15em;
  letter-spacing: 0.2em;
}

.zpop__copy {
  text-align: center;
}

.zpop__lede {
  max-width: 32ch;
  margin: 0 auto;
  color: #3d3a33;
  font-size: clamp(0.92rem, 2.1vw, 1.06rem);
  line-height: 1.5;
}

.zpop__cta {
  display: flex;
  width: 100%;
  min-height: 58px;
  align-items: center;
  justify-content: center;
  margin-block: clamp(16px, 2.6vw, 24px);
  border: 1px solid #5c6238;
  background: #5c6238;
  color: #f7f4ec;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.36em;
  text-decoration: none;
  text-transform: uppercase;
  transition: background-color 0.25s ease, color 0.25s ease;
}

.zpop__cta:hover {
  background: #4a4f2c;
}

.zpop__fine {
  margin: 0;
  color: #6c675c;
  font-size: 0.6rem;
  line-height: 1.55;
}

.zpop__fine a {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

.zpop-enter-active,
.zpop-leave-active {
  transition: opacity 0.3s ease;
}

.zpop-enter-active .zpop__card,
.zpop-leave-active .zpop__card {
  transition: transform 0.35s var(--ease), opacity 0.3s ease;
}

.zpop-enter-from,
.zpop-leave-to {
  opacity: 0;
}

.zpop-enter-from .zpop__card,
.zpop-leave-to .zpop__card {
  opacity: 0;
  transform: translateY(18px) scale(0.985);
}

@media (max-width: 560px) {
  .zpop {
    padding: 0;
    place-items: end center;
  }

  .zpop__card {
    width: 100%;
    max-height: 94svh;
    border-radius: 0;
  }

  .zpop__display {
    font-size: clamp(2.9rem, 15vw, 4rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .zpop-enter-active,
  .zpop-leave-active,
  .zpop-enter-active .zpop__card,
  .zpop-leave-active .zpop__card,
  .zpop__close {
    transition: none;
  }
}
</style>
