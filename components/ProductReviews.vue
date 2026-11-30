<script setup lang="ts">
import { getApiErrorMessage, useAccount } from '~/composables/useAccount'
import { useFirebaseAuth } from '~/composables/useFirebaseAuth'
import { REVIEW_LIMITS, type ProductReview } from '~/data/reviews'
import { isVerifiedAccount } from '~/utils/firebaseAuth'

const props = defineProps<{
  productId: string
  productName: string
}>()

const { user } = useFirebaseAuth()
const { orders: accountOrders, loadOrders } = useAccount()

const feed = ref<ProductReview[]>([])
const average = ref(0)
const loading = ref(true)
const live = ref(false)

const formOpen = ref(false)
const rating = ref(5)
const body = ref('')
const photos = ref<string[]>([])
const submitting = ref(false)
const error = ref('')
const notice = ref('')

let poll: ReturnType<typeof setInterval> | null = null
const trackRef = ref<HTMLElement | null>(null)
const atStart = ref(true)
const atEnd = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const count = computed(() => feed.value.length)
const signedIn = computed(() => Boolean(user.value))
const wordCount = computed(() => body.value.trim().split(/\s+/).filter(Boolean).length)
const canReview = computed(() =>
  accountOrders.value.some(
    (order) =>
      order.deliveryStatus === 'Delivered' &&
      order.items.some((item) => item.productId === props.productId),
  ),
)

function syncArrows() {
  const track = trackRef.value
  if (!track) return
  atStart.value = track.scrollLeft <= 2
  atEnd.value = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2
}

/** Moves the live review rail one card at a time. */
function scrollReviews(direction: -1 | 1) {
  const track = trackRef.value
  if (!track) return
  const card = track.querySelector<HTMLElement>('.voices__card')
  const step = card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.85
  track.scrollBy({ left: direction * step, behavior: 'smooth' })
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

async function fetchReviews(silent = false) {
  try {
    const data = await $fetch<{ reviews: ProductReview[]; count: number; average: number }>(
      `/api/products/${encodeURIComponent(props.productId)}/reviews`,
    )
    feed.value = data.reviews
    average.value = data.average
    live.value = true
    await nextTick()
    syncArrows()
  } catch (fetchError) {
    live.value = false
    if (!silent) console.warn('[aaroh/reviews] Could not load the review feed.', fetchError)
  } finally {
    loading.value = false
  }
}

async function compressPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const maxEdge = 1000
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  return canvas.toDataURL('image/jpeg', 0.72)
}

async function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  error.value = ''

  for (const file of files) {
    if (photos.value.length >= REVIEW_LIMITS.maxImages) break
    if (!file.type.startsWith('image/')) continue
    try {
      photos.value.push(await compressPhoto(file))
    } catch {
      error.value = 'One of those photos could not be read. Try a JPG or PNG.'
    }
  }

  input.value = ''
}

function removePhoto(index: number) {
  photos.value.splice(index, 1)
}

async function submitReview() {
  if (submitting.value) return
  error.value = ''
  notice.value = ''

  if (wordCount.value < REVIEW_LIMITS.minWords) {
    error.value = 'Write a few words about the piece.'
    return
  }
  if (wordCount.value > REVIEW_LIMITS.maxWords) {
    error.value = `Keep the review to ${REVIEW_LIMITS.maxWords} words or fewer.`
    return
  }

  const account = user.value
  if (!account || !isVerifiedAccount(account)) {
    error.value = 'Sign in with a verified account to post a review.'
    return
  }

  submitting.value = true
  try {
    const token = await account.getIdToken()
    const data = await $fetch<{ review: ProductReview }>(
      `/api/products/${encodeURIComponent(props.productId)}/reviews`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: { rating: rating.value, body: body.value.trim(), images: photos.value },
      },
    )

    feed.value = [data.review, ...feed.value.filter((review) => review.id !== data.review.id)]
    average.value = feed.value.length
      ? Math.round(
          (feed.value.reduce((total, review) => total + review.rating, 0) / feed.value.length) * 10,
        ) / 10
      : 0

    body.value = ''
    photos.value = []
    rating.value = 5
    formOpen.value = false
    notice.value = 'Your review is live on this piece.'
  } catch (submitError) {
    error.value = getApiErrorMessage(submitError, 'The review could not be published.')
  } finally {
    submitting.value = false
  }
}

function onVisibility() {
  if (document.visibilityState === 'visible') void fetchReviews(true)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && formOpen.value) formOpen.value = false
}

watch(formOpen, (open) => {
  if (!import.meta.client) return
  document.body.style.overflow = open ? 'hidden' : ''
})

onMounted(async () => {
  await fetchReviews()
  if (signedIn.value) await loadOrders().catch(() => undefined)

  // A delivered order opens the review popup once per session for this piece.
  if (canReview.value) {
    const key = `aaroh.review.${props.productId}`
    try {
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1')
        formOpen.value = true
      }
    } catch {}
  }

  poll = setInterval(() => {
    if (document.visibilityState === 'visible') void fetchReviews(true)
  }, 15_000)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', syncArrows)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  if (poll) clearInterval(poll)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('resize', syncArrows)
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <section class="voices" aria-label="Live reviews">
    <header class="voices__head">
      <p class="voices__eyebrow">
        <span class="voices__pulse" :class="{ 'voices__pulse--off': !live }" aria-hidden="true" />
        {{ live ? 'Live reviews' : 'Reviews' }}
        <span aria-hidden="true">·</span>
        {{ count }} {{ count === 1 ? 'voice' : 'voices' }}
        <template v-if="count">
          <span aria-hidden="true">·</span>
          {{ average }} / 5
        </template>
      </p>

      <button
        v-if="canReview && !formOpen"
        class="voices__cta"
        type="button"
        @click="formOpen = true"
      >
        Share your review
        <span aria-hidden="true">→</span>
      </button>
      <p v-else-if="!signedIn" class="voices__gate">
        <NuxtLink to="/account">Sign in</NuxtLink> to review this piece — it opens once your
        order is delivered.
      </p>
      <p v-else-if="!canReview" class="voices__gate">
        Reviews open here once an order with this piece is marked delivered.
      </p>
    </header>

    <p v-if="notice" class="voices__message" role="status">{{ notice }}</p>

    <div v-if="loading" class="voices__empty">Loading the review feed…</div>

    <div v-else-if="feed.length" class="voices__feed">
      <div class="voices__feed-head">
        <p>All reviews <span>({{ count }})</span></p>
        <div class="voices__arrows">
          <button
            type="button"
            aria-label="Previous reviews"
            :disabled="atStart"
            @click="scrollReviews(-1)"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next reviews"
            :disabled="atEnd"
            @click="scrollReviews(1)"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>

      <div ref="trackRef" class="voices__grid" @scroll.passive="syncArrows">
        <article v-for="review in feed" :key="review.id" class="voices__card">
          <header>
            <span class="voices__avatar" aria-hidden="true">{{ initials(review.authorName) }}</span>
            <div>
              <strong>
                {{ review.authorName }}
                <PremiumMark v-if="review.premium" :size="9" />
              </strong>
              <small>{{ formatDate(review.createdAt) }} · Verified wear</small>
            </div>
            <span class="voices__rating" :aria-label="`${review.rating} out of 5`">
              <template v-for="star in 5" :key="star">{{ star <= review.rating ? '★' : '☆' }}</template>
            </span>
          </header>
          <p>{{ review.body }}</p>
          <div v-if="review.images.length" class="voices__card-photos">
            <img
              v-for="(image, index) in review.images"
              :key="index"
              :src="image"
              :alt="`${productName} review photo ${index + 1}`"
              loading="lazy"
              decoding="async"
            />
          </div>
        </article>
      </div>
    </div>

    <div v-else class="voices__empty">
      <p>No reviews on this piece yet. If you have worn it, yours is the first voice.</p>
    </div>

    <Teleport to="body">
      <Transition name="review-panel">
        <div v-if="formOpen && canReview" class="review-panel" @click.self="formOpen = false">
          <div class="review-panel__card" role="dialog" aria-modal="true" aria-label="Write a review">
            <button type="button" class="review-panel__close" aria-label="Close review" @click="formOpen = false">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M5 5l14 14M19 5 5 19" />
              </svg>
            </button>

            <p class="review-panel__badge"><span aria-hidden="true" />Verified purchase</p>
            <h2 class="review-panel__title">Review your<br />{{ productName }}</h2>

            <form class="review-panel__form" @submit.prevent="submitReview">
              <div
                class="review-panel__stage"
                :class="{ 'review-panel__stage--filled': photos.length }"
              >
                <img v-if="photos.length" :src="photos[0]" alt="Your review photo" />
                <div v-else class="review-panel__stage-empty">
                  <span class="review-panel__stage-icon" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
                      <rect x="3" y="4" width="18" height="16" rx="3" />
                      <circle cx="9" cy="10" r="1.8" />
                      <path d="m4 17 5-5 4 4 3-2 4 4" />
                    </svg>
                  </span>
                  <strong>Add a photo of the piece</strong>
                  <small>Optional · up to {{ REVIEW_LIMITS.maxImages }} shots</small>
                </div>
                <button
                  class="review-panel__stage-btn"
                  type="button"
                  :disabled="photos.length >= REVIEW_LIMITS.maxImages"
                  @click="fileInput?.click()"
                >
                  {{ photos.length ? 'Add another photo' : 'Upload photos' }}
                  <span>{{ photos.length }}/{{ REVIEW_LIMITS.maxImages }}</span>
                </button>
              </div>

              <input
                ref="fileInput"
                class="voices__file"
                type="file"
                accept="image/*"
                multiple
                @change="onFiles"
              />

              <div class="review-panel__stars">
                <div class="voices__stars" role="group" aria-label="Your rating">
                  <button
                    v-for="star in 5"
                    :key="star"
                    type="button"
                    :class="{ 'voices__star--on': star <= rating }"
                    :aria-label="`${star} star${star === 1 ? '' : 's'}`"
                    :aria-pressed="star === rating"
                    @click="rating = star"
                  >
                    ★
                  </button>
                </div>
                <span>{{ rating }} / 5</span>
              </div>

              <label class="review-panel__field">
                <span>Your review · 40 words</span>
                <textarea
                  v-model="body"
                  :maxlength="REVIEW_LIMITS.maxBody"
                  rows="4"
                  placeholder="How does it fit, how does it wash, where did you wear it?"
                  required
                />
                <small :class="{ 'voices__count--over': wordCount > REVIEW_LIMITS.maxWords }">
                  {{ wordCount }} / {{ REVIEW_LIMITS.maxWords }} words
                </small>
              </label>

              <div v-if="photos.length > 1" class="voices__thumbs">
                <figure v-for="(photo, index) in photos.slice(1)" :key="index">
                  <img :src="photo" alt="Your review photo" />
                  <button type="button" aria-label="Remove photo" @click="removePhoto(index + 1)">×</button>
                </figure>
              </div>

              <p v-if="error" class="voices__message voices__message--error" role="alert">{{ error }}</p>

              <button class="review-panel__submit" type="submit" :disabled="submitting">
                {{ submitting ? 'Publishing…' : 'Publish review' }}
              </button>
              <p class="review-panel__fine">
                Your review appears on this piece for everyone to see.
              </p>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.voices {
  width: 100%;
  max-width: var(--max);
  margin-inline: auto;
  padding: clamp(44px, 6vw, 84px) var(--gutter) 0;
}

.voices__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  max-width: 980px;
  margin-inline: auto;
  text-align: center;
}

.voices__eyebrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  color: var(--text-muted);
  font-family: var(--font-outfit);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.voices__pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #2f9e64;
  box-shadow: 0 0 0 0 rgba(47, 158, 100, 0.5);
  animation: voices-pulse 2.2s infinite;
}

.voices__pulse--off {
  background: var(--text-muted);
  animation: none;
  box-shadow: none;
}

@keyframes voices-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(47, 158, 100, 0.45);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(47, 158, 100, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(47, 158, 100, 0);
  }
}

.voices__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 46px;
  padding-inline: 26px;
  border: 1px solid var(--ink);
  background: var(--ink);
  color: var(--white);
  font: inherit;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.voices__cta:hover {
  border-color: var(--primary);
  background: var(--primary);
}

.voices__gate {
  color: var(--text-muted);
  font-size: 0.74rem;
}

.voices__gate a {
  color: var(--primary);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

/* Composer fields (shared with the side panel) */
.voices__stars {
  display: flex;
  gap: 4px;
}

.voices__stars button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #d4d4d4;
  font-size: 1.6rem;
  line-height: 1;
  cursor: pointer;
  transition: color 0.15s ease, transform 0.15s ease;
}

.voices__stars button:hover {
  transform: translateY(-1px);
}

.voices__stars .voices__star--on {
  color: var(--ink);
}

.voices__field {
  display: grid;
  gap: 6px;
  color: var(--text-secondary);
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.voices__field textarea {
  padding: 12px;
  border: 1px solid var(--line-strong);
  background: var(--white);
  color: var(--ink);
  font-family: var(--font-bricolage);
  font-size: 0.86rem;
  font-weight: 400;
  letter-spacing: 0;
  line-height: 1.6;
  text-transform: none;
  resize: vertical;
}

.voices__field textarea:focus-visible {
  border-color: var(--ink);
  outline: none;
}

.voices__field small {
  color: var(--text-muted);
  font-size: 0.62rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: none;
}

.voices__field .voices__count--over {
  color: var(--rust);
}

.voices__upload {
  display: grid;
  gap: 10px;
}

.voices__file {
  display: none;
}

.voices__upload-btn {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 9px;
  padding: 10px 16px;
  border: 1px dashed var(--line-strong);
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
}

.voices__upload-btn span {
  color: var(--text-muted);
  font-size: 0.62rem;
}

.voices__upload-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.voices__thumbs {
  display: flex;
  gap: 8px;
}

.voices__thumbs figure {
  position: relative;
  width: 68px;
  height: 82px;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--line);
}

.voices__thumbs img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.voices__thumbs button {
  position: absolute;
  top: 2px;
  right: 2px;
  display: grid;
  width: 18px;
  height: 18px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(11, 18, 32, 0.72);
  color: #fff;
  font-size: 0.72rem;
  line-height: 1;
  cursor: pointer;
}

.voices__submit {
  min-height: 48px;
  border: 1px solid var(--blue);
  background: var(--blue);
  color: var(--white);
  font: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}

.voices__submit:disabled {
  cursor: wait;
  opacity: 0.7;
}

.voices__message {
  max-width: 640px;
  margin: 14px auto 0;
  color: #236239;
  font-size: 0.76rem;
  text-align: center;
}

.voices__message--error {
  color: var(--rust);
}

/* Feed */
.voices__feed {
  margin-top: clamp(28px, 4vw, 44px);
}

.voices__feed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.voices__feed-head p {
  color: var(--text-muted);
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.voices__arrows {
  display: flex;
  gap: 8px;
}

.voices__arrows button {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  background: var(--white);
  color: var(--ink);
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;
}

.voices__arrows button:hover:not(:disabled) {
  border-color: var(--ink);
  background: var(--ink);
  color: var(--white);
}

.voices__arrows button:disabled {
  cursor: default;
  opacity: 0.35;
}

.voices__grid {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  padding-bottom: 6px;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}

.voices__grid::-webkit-scrollbar {
  display: none;
}

.voices__card {
  flex: 0 0 clamp(250px, 32vw, 380px);
  padding: clamp(16px, 2.2vw, 22px);
  border: 1px solid var(--line);
  background: var(--white);
  scroll-snap-align: start;
}

.voices__card header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.voices__avatar {
  display: grid;
  width: 34px;
  height: 34px;
  flex: none;
  place-items: center;
  border-radius: 50%;
  background: var(--bg-subtle);
  color: var(--ink);
  font-size: 0.68rem;
  font-weight: 700;
}

.voices__card header div {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.voices__card strong {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  color: var(--ink);
  font-size: 0.8rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.voices__card small {
  color: var(--text-muted);
  font-size: 0.62rem;
  letter-spacing: 0.04em;
}

.voices__rating {
  margin-left: auto;
  color: var(--ink);
  font-size: 0.74rem;
  letter-spacing: 0.08em;
}

.voices__card > p {
  margin-top: 12px;
  color: var(--text-secondary);
  font-size: 0.82rem;
  line-height: 1.68;
}

.voices__card-photos {
  display: flex;
  gap: 6px;
  margin-top: 14px;
}

.voices__card-photos img {
  width: 72px;
  height: 88px;
  border: 1px solid var(--line);
  object-fit: cover;
}

.voices__empty {
  max-width: 560px;
  margin: clamp(26px, 3vw, 38px) auto 0;
  padding: 22px;
  border: 1px dashed var(--line-strong);
  color: var(--text-secondary);
  font-size: 0.82rem;
  line-height: 1.6;
  text-align: center;
}

/* Centered review popup */
.review-panel {
  position: fixed;
  inset: 0;
  z-index: 9100;
  display: grid;
  place-items: center;
  padding: 20px;
  overflow-y: auto;
  background:
    radial-gradient(85% 70% at 12% 0%, rgba(150, 176, 255, 0.42), transparent 62%),
    radial-gradient(75% 70% at 96% 100%, rgba(255, 198, 168, 0.4), transparent 64%),
    rgba(244, 246, 252, 0.8);
  -webkit-backdrop-filter: blur(14px) saturate(1.08);
  backdrop-filter: blur(14px) saturate(1.08);
}

.review-panel__card {
  position: relative;
  display: flex;
  width: min(100%, 520px);
  max-height: calc(100svh - 40px);
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
  padding: clamp(24px, 4vw, 34px);
  border: 1px solid rgba(255, 255, 255, 0.75);
  border-radius: 30px;
  background: #fff;
  box-shadow:
    0 44px 90px -50px rgba(20, 30, 62, 0.55),
    0 1px 0 rgba(255, 255, 255, 0.9) inset;
  text-align: center;
}

.review-panel__close {
  position: absolute;
  top: 15px;
  right: 15px;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(17, 20, 32, 0.06);
  color: var(--ink);
  cursor: pointer;
}

.review-panel__close:hover {
  background: rgba(17, 20, 32, 0.12);
}

.review-panel__badge {
  display: inline-flex;
  align-self: center;
  align-items: center;
  gap: 7px;
  padding: 5px 12px 5px 6px;
  border-radius: 999px;
  background: #f2f4f7;
  color: #4c5566;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.review-panel__badge span {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: linear-gradient(140deg, #d8f26f, #b4e23c);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
}

.review-panel__title {
  color: #0b1a33;
  font-family: var(--font-outfit);
  font-size: clamp(1.5rem, 4vw, 1.9rem);
  font-weight: 650;
  letter-spacing: -0.03em;
  line-height: 1.12;
}

.review-panel__form {
  display: grid;
  gap: 15px;
  text-align: left;
}

.review-panel__stage {
  position: relative;
  display: grid;
  aspect-ratio: 16 / 10;
  place-items: center;
  overflow: hidden;
  border-radius: 22px;
  background:
    radial-gradient(80% 90% at 18% 0%, #bcd5f7, transparent 70%),
    radial-gradient(70% 90% at 100% 18%, #d9c8f5, transparent 65%),
    linear-gradient(160deg, #e8f2fb, #cfeadf 55%, #f6e7d8);
}

.review-panel__stage img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.review-panel__stage-empty {
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 18px 18px 46px;
  color: #273a52;
}

.review-panel__stage-icon {
  display: grid;
  width: 46px;
  height: 46px;
  place-items: center;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.75);
  box-shadow: 0 12px 26px -18px rgba(15, 26, 48, 0.6);
}

.review-panel__stage-empty strong {
  font-size: 0.86rem;
  font-weight: 650;
}

.review-panel__stage-empty small {
  color: #5c6b80;
  font-size: 0.66rem;
}

.review-panel__stage-btn {
  position: absolute;
  bottom: 12px;
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: #16233a;
  font: inherit;
  font-size: 0.68rem;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 12px 26px -16px rgba(15, 26, 48, 0.55);
  transform: translateX(-50%);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}

.review-panel__stage-btn span {
  color: #7b869a;
  font-size: 0.6rem;
}

.review-panel__stage-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.review-panel__stars {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.review-panel__stars > span {
  color: #8b93a6;
  font-size: 0.68rem;
  font-weight: 650;
}

.review-panel__field {
  display: grid;
  gap: 6px;
}

.review-panel__field > span {
  color: #5b6577;
  font: inherit;
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.review-panel__field textarea {
  padding: 13px 16px;
  border: 1px solid #e2e6ef;
  border-radius: 16px;
  background: #f8f9fc;
  color: var(--ink);
  font-family: var(--font-bricolage);
  font-size: 0.86rem;
  line-height: 1.6;
  resize: none;
}

.review-panel__field textarea:focus-visible {
  border-color: #b9c4d8;
  background: #fff;
  outline: none;
}

.review-panel__field small {
  color: #9aa2b2;
  font-size: 0.62rem;
}

.review-panel__field .voices__count--over {
  color: var(--rust);
}

.review-panel__submit {
  min-height: 50px;
  border: 0;
  border-radius: 999px;
  background: #101828;
  color: #fff;
  font: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
}

.review-panel__submit:hover {
  background: var(--primary);
}

.review-panel__submit:disabled {
  cursor: wait;
  opacity: 0.65;
}

.review-panel__fine {
  color: #9aa2b2;
  font-size: 0.62rem;
  line-height: 1.5;
  text-align: center;
}

.review-panel-enter-active,
.review-panel-leave-active {
  transition: opacity 0.25s ease;
}

.review-panel-enter-active .review-panel__card,
.review-panel-leave-active .review-panel__card {
  transition: transform 0.3s var(--ease), opacity 0.25s ease;
}

.review-panel-enter-from,
.review-panel-leave-to {
  opacity: 0;
}

.review-panel-enter-from .review-panel__card,
.review-panel-leave-to .review-panel__card {
  opacity: 0;
  transform: translateY(14px) scale(0.96);
}

@media (max-width: 760px) {
  .voices__card {
    flex-basis: min(78vw, 320px);
  }

  .review-panel {
    padding: 14px;
  }

  .review-panel__card {
    max-height: calc(100svh - 28px);
    border-radius: 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .voices__pulse {
    animation: none;
  }

  .review-panel-enter-active,
  .review-panel-leave-active,
  .review-panel-enter-active .review-panel__sheet,
  .review-panel-leave-active .review-panel__sheet {
    transition: none;
  }
}
</style>
