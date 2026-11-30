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
const submitting = ref(false)
const error = ref('')
const notice = ref('')

let poll: ReturnType<typeof setInterval> | null = null
const trackRef = ref<HTMLElement | null>(null)
const atStart = ref(true)
const atEnd = ref(false)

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
        body: { rating: rating.value, body: body.value.trim() },
      },
    )

    feed.value = [data.review, ...feed.value.filter((review) => review.id !== data.review.id)]
    average.value = feed.value.length
      ? Math.round(
          (feed.value.reduce((total, review) => total + review.rating, 0) / feed.value.length) * 10,
        ) / 10
      : 0

    body.value = ''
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

onMounted(async () => {
  await fetchReviews()
  if (signedIn.value) await loadOrders().catch(() => undefined)

  poll = setInterval(() => {
    if (document.visibilityState === 'visible') void fetchReviews(true)
  }, 15_000)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', syncArrows)
})

onBeforeUnmount(() => {
  if (poll) clearInterval(poll)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('resize', syncArrows)
})
</script>

<template>
  <section class="voices" aria-labelledby="voices-title">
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

      <p class="voices__lede">
        Worn in, washed, Reviews open
        once an AAROH order is delivered, and publish here for everyone to see.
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

    <form v-if="formOpen && canReview" class="voices__form" @submit.prevent="submitReview">
      <div class="voices__form-head">
        <h3>Review the {{ productName }}</h3>
        <button class="voices__close" type="button" @click="formOpen = false">Close</button>
      </div>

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

      <label class="voices__field">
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

      <p v-if="error" class="voices__message voices__message--error" role="alert">{{ error }}</p>

      <button class="voices__submit" type="submit" :disabled="submitting">
        {{ submitting ? 'Publishing…' : 'Publish review' }}
      </button>
    </form>

    <p v-if="notice" class="voices__message" role="status">{{ notice }}</p>
    <p v-if="error && !formOpen" class="voices__message voices__message--error" role="alert">
      {{ error }}
    </p>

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
        </article>
      </div>
    </div>

    <div v-else class="voices__empty">
      <p>No reviews on this piece yet. If you have worn it, yours is the first voice.</p>
    </div>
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

.voices__head h2 {
  margin-top: 10px;
  font-family: var(--font-outfit);
  font-size: clamp(2.1rem, 5.4vw, 4.2rem);
  font-weight: 600;
  letter-spacing: -0.045em;
  line-height: 0.98;
}

.voices__rail {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: clamp(20px, 3vw, 30px);
  color: var(--text-muted);
  font-size: 0.56rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.voices__rail i {
  display: block;
  width: clamp(46px, 10vw, 120px);
  height: 1px;
  background: var(--line-strong);
}

.voices__lede {
  max-width: 46ch;
  margin: 16px auto 0;
  color: var(--text-secondary);
  font-size: 0.84rem;
  line-height: 1.7;
}

.voices__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 46px;
  margin-top: 20px;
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
  margin-top: 18px;
  color: var(--text-muted);
  font-size: 0.74rem;
}

.voices__gate a {
  color: var(--primary);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

/* Composer */
.voices__form {
  display: grid;
  gap: 14px;
  width: min(100%, 640px);
  margin: clamp(24px, 3vw, 34px) auto 0;
  padding: clamp(18px, 3vw, 26px);
  border: 1px solid var(--line-strong);
  background: var(--white);
  text-align: left;
}

.voices__form-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.voices__form-head h3 {
  font-family: var(--font-outfit);
  font-size: 1rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.voices__close {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 0.66rem;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

.voices__stars {
  display: flex;
  gap: 4px;
}

.voices__stars button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #d4d4d4;
  font-size: 1.5rem;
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

@media (max-width: 760px) {
  .voices__card {
    flex-basis: min(78vw, 320px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .voices__pulse {
    animation: none;
  }
}
</style>
