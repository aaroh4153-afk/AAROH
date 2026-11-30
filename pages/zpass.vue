<script setup lang="ts">
import { getApiErrorMessage } from '~/composables/useAccount'
import { useFirebaseAuth } from '~/composables/useFirebaseAuth'
import { useZpass } from '~/composables/useZpass'
import { ZPASS_PRICE, zpassPerks, zpassTiers } from '~/data/zpass'
import { isVerifiedAccount } from '~/utils/firebaseAuth'

useHead({ title: 'AAROH Zpass — 200% off every piece · AAROH.' })
useSeoMeta({
  title: 'AAROH Zpass — 200% off every piece · AAROH.',
  description:
    'Take the AAROH Zpass: 200% off one piece, 400% off two, 600% off three. Premium members get early access, free shipping and a blue Zpass triangle on their profile.',
  ogTitle: 'AAROH Zpass — 200% off every piece',
  ogDescription:
    'One pass, 200% off every piece. 1 piece 200% off, 2 pieces 400% off, 3 pieces 600% off.',
})

const { user, profile } = useFirebaseAuth()
const { membership, isPremium, loading, join } = useZpass()

const method = ref<'UPI' | 'Card' | 'Net Banking'>('UPI')
const busy = ref(false)
const error = ref('')
const notice = ref('')
const methods: ('UPI' | 'Card' | 'Net Banking')[] = ['UPI', 'Card', 'Net Banking']

const signedIn = computed(() => Boolean(user.value))
const canJoin = computed(() => Boolean(user.value && isVerifiedAccount(user.value)))

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

async function takePass() {
  if (busy.value) return
  error.value = ''
  notice.value = ''

  if (!canJoin.value) {
    error.value = 'Sign in with a verified account to take the Zpass.'
    return
  }

  busy.value = true
  try {
    await join(method.value)
    notice.value = 'Your Zpass is live. The blue triangle is now on your AAROH profile.'
  } catch (joinError) {
    error.value = getApiErrorMessage(joinError, 'The Zpass could not be activated. Try again.')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="zpass">
    <div class="zpass__shell">
      <header class="zpass__masthead">
        <p class="zpass__eyebrow">Zpass / Membership</p>
        <h1 class="zpass__title">
          Pay once.<br />
          Every piece after <em>pays you back.</em>
        </h1>
        <div class="zpass__masthead-foot">
          <p class="zpass__lead">
            AAROH Zpass is the studio membership. Take it once a year and every piece you
            take unlocks 200% off. Two pieces, 400%. Three, 600%. It stacks with every
            piece you add.
          </p>
          <dl class="zpass__price">
            <div>
              <dt>Annual Zpass</dt>
              <dd>₹{{ ZPASS_PRICE }}</dd>
            </div>
            <div>
              <dt>Valid for</dt>
              <dd>12 months</dd>
            </div>
          </dl>
        </div>
      </header>

      <section class="zpass__tiers" aria-label="Zpass tiers">
        <article v-for="tier in zpassTiers" :key="tier.pieces" class="zpass__tier">
          <span class="zpass__tier-count">
            {{ tier.pieces }} {{ tier.pieces === 1 ? 'piece' : 'pieces' }}
          </span>
          <strong>{{ tier.percentOff }}<span>%</span></strong>
          <small>off</small>
        </article>
      </section>

      <section class="zpass__panel" aria-labelledby="zpass-plan">
        <div class="zpass__panel-copy">
          <h2 id="zpass-plan">The pass, in full</h2>
          <ul class="zpass__perks">
            <li v-for="perk in zpassPerks" :key="perk">{{ perk }}</li>
          </ul>
        </div>

        <div class="zpass__card" :class="{ 'zpass__card--active': isPremium }">
          <template v-if="isPremium && membership">
            <p class="zpass__card-state">
              <PremiumMark :size="12" />
              Premium member
            </p>
            <p class="zpass__card-name">{{ profile?.displayName || user?.displayName || 'AAROH member' }}</p>
            <p class="zpass__card-meta">
              Zpass active · renews {{ formatDate(membership.expiresAt) }}
            </p>
            <p class="zpass__card-note">
              Your blue triangle shows on your profile and beside your reviews. It was paid
              with {{ membership.paymentMethod }}.
            </p>
            <NuxtLink class="zpass__secondary" to="/account">Go to your profile</NuxtLink>
          </template>

          <template v-else>
            <p class="zpass__card-state">{{ signedIn ? 'Ready when you are' : 'Members only' }}</p>
            <p class="zpass__card-price">₹{{ ZPASS_PRICE }}<span> / year</span></p>
            <p class="zpass__card-meta">200% off every piece. Cancel by not renewing.</p>

            <div class="zpass__methods" role="group" aria-label="Payment method">
              <button
                v-for="option in methods"
                :key="option"
                type="button"
                :class="{ 'zpass__method--active': method === option }"
                :aria-pressed="method === option"
                @click="method = option"
              >
                {{ option }}
              </button>
            </div>

            <p v-if="error" class="zpass__message zpass__message--error" role="alert">{{ error }}</p>
            <p v-if="notice" class="zpass__message" role="status">{{ notice }}</p>

            <button
              v-if="signedIn"
              class="zpass__cta"
              type="button"
              :disabled="busy || loading"
              @click="takePass"
            >
              {{ busy ? 'Activating…' : `Take Zpass — ₹${ZPASS_PRICE}` }}
            </button>
            <NuxtLink v-else class="zpass__cta" to="/account">
              Sign in to take Zpass
            </NuxtLink>

            <p class="zpass__card-fine">
              Zpass is added to the signed-in account. The studio confirms the transfer
              against your order reference.
            </p>
          </template>
        </div>
      </section>

      <section class="zpass__how" aria-labelledby="zpass-how">
        <p class="zpass__eyebrow">How it works</p>
        <h2 id="zpass-how">Three steps, then the pass does the work.</h2>
        <ol>
          <li>
            <span>01</span>
            <div>
              <strong>Take the pass</strong>
              <p>₹{{ ZPASS_PRICE }} a year, paid on your AAROH account with UPI or card.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>Wear the triangle</strong>
              <p>A blue triangle appears on your profile, marking you as a premium member.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Stack the off</strong>
              <p>One piece 200% off, two 400%, three 600% — the pass multiplies with the bag.</p>
            </div>
          </li>
        </ol>
      </section>

      <p class="zpass__fine">
        * 200% off applies per piece on Zpass orders: 1 piece = 200%, 2 pieces = 400%,
        3 pieces = 600%, and so on, up to four pieces per order. Offer valid while stock
        lasts and cannot be applied to previous orders. Zpass is personal to the account
        and does not transfer. Read the <NuxtLink to="/privacy">terms and privacy notes</NuxtLink>.
      </p>
    </div>
  </div>
</template>

<style scoped>
.zpass {
  padding: clamp(28px, 5vw, 64px) 0 clamp(56px, 7vw, 100px);
  background: var(--cream);
  color: var(--ink);
}

.zpass__shell {
  width: 100%;
  max-width: var(--max);
  margin-inline: auto;
  padding-inline: var(--gutter);
}

.zpass__masthead {
  padding-bottom: clamp(24px, 3vw, 40px);
  border-bottom: 1px solid var(--line-strong);
}

.zpass__eyebrow {
  color: var(--text-secondary);
  font-family: var(--font-outfit);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.zpass__title {
  max-width: 18ch;
  margin-top: clamp(14px, 2vw, 22px);
  font-family: var(--font-outfit);
  font-size: clamp(2.4rem, 6vw, 5rem);
  font-weight: 650;
  letter-spacing: -0.04em;
  line-height: 0.95;
}

.zpass__title em {
  color: var(--primary);
  font-style: normal;
}

.zpass__masthead-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-top: clamp(22px, 3vw, 34px);
}

.zpass__lead {
  max-width: 52ch;
  color: var(--text-secondary);
  font-size: 0.92rem;
  line-height: 1.68;
}

.zpass__price {
  display: flex;
  gap: clamp(20px, 3vw, 44px);
  margin: 0;
}

.zpass__price dt {
  color: var(--text-muted);
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.zpass__price dd {
  margin: 4px 0 0;
  font-family: var(--font-outfit);
  font-size: 1.1rem;
  font-weight: 650;
}

.zpass__tiers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid var(--line-strong);
}

.zpass__tier {
  display: grid;
  gap: 6px;
  padding: clamp(20px, 3vw, 36px) clamp(10px, 2vw, 24px);
  border-right: 1px solid var(--line);
}

.zpass__tier:last-child {
  border-right: 0;
}

.zpass__tier-count {
  color: var(--text-secondary);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.zpass__tier strong {
  font-family: var(--font-outfit);
  font-size: clamp(1.9rem, 4.6vw, 3.6rem);
  font-weight: 600;
  letter-spacing: -0.05em;
  line-height: 0.9;
}

.zpass__tier strong span {
  font-size: 0.5em;
}

.zpass__tier small {
  color: var(--text-muted);
  font-size: 0.62rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.zpass__panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 0.78fr);
  gap: clamp(24px, 4vw, 64px);
  padding-block: clamp(34px, 5vw, 64px);
  border-bottom: 1px solid var(--line-strong);
}

.zpass__panel-copy h2,
.zpass__how h2 {
  max-width: 16ch;
  font-family: var(--font-outfit);
  font-size: clamp(1.5rem, 2.6vw, 2.3rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.05;
}

.zpass__perks {
  display: grid;
  gap: 12px;
  max-width: 46ch;
  margin-top: clamp(18px, 2.4vw, 28px);
  padding: 0;
  list-style: none;
}

.zpass__perks li {
  position: relative;
  padding-left: 20px;
  color: var(--text-secondary);
  font-size: 0.86rem;
  line-height: 1.6;
}

.zpass__perks li::before {
  content: '';
  position: absolute;
  top: 0.52em;
  left: 0;
  width: 7px;
  height: 7px;
  background: var(--primary);
  clip-path: polygon(50% 100%, 0 0, 100% 0);
}

.zpass__card {
  align-self: start;
  padding: clamp(22px, 3vw, 32px);
  border: 1px solid var(--line-strong);
  background: var(--white);
}

.zpass__card--active {
  border-color: color-mix(in srgb, var(--primary) 45%, var(--line-strong));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary) 12%, transparent);
}

.zpass__card-state {
  display: inline-flex;
  align-items: center;
  color: var(--primary);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.zpass__card-price {
  margin-top: 10px;
  font-family: var(--font-outfit);
  font-size: clamp(2rem, 3.4vw, 2.8rem);
  font-weight: 650;
  letter-spacing: -0.04em;
  line-height: 1;
}

.zpass__card-price span {
  color: var(--text-muted);
  font-size: 0.34em;
  font-weight: 500;
  letter-spacing: 0.02em;
}

.zpass__card-name {
  margin-top: 10px;
  font-family: var(--font-outfit);
  font-size: 1.4rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.zpass__card-meta {
  margin-top: 8px;
  color: var(--text-secondary);
  font-size: 0.8rem;
}

.zpass__card-note {
  margin-top: 12px;
  color: var(--text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.zpass__methods {
  display: flex;
  gap: 6px;
  margin-top: 20px;
}

.zpass__methods button {
  flex: 1;
  padding: 10px 6px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  font-size: 0.68rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}

.zpass__methods button:hover {
  border-color: var(--ink);
  color: var(--ink);
}

.zpass__methods .zpass__method--active {
  border-color: var(--ink);
  background: var(--ink);
  color: var(--white);
}

.zpass__cta,
.zpass__secondary {
  display: flex;
  width: 100%;
  min-height: 52px;
  align-items: center;
  justify-content: center;
  margin-top: 18px;
  border: 1px solid var(--ink);
  background: var(--ink);
  color: var(--white);
  font: inherit;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-decoration: none;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.zpass__cta:hover,
.zpass__secondary:hover {
  background: var(--primary);
  border-color: var(--primary);
}

.zpass__cta:disabled {
  cursor: wait;
  opacity: 0.7;
}

.zpass__secondary {
  border-color: var(--primary);
  background: transparent;
  color: var(--primary);
}

.zpass__secondary:hover {
  color: var(--white);
}

.zpass__card-fine {
  margin-top: 14px;
  color: var(--text-muted);
  font-size: 0.64rem;
  line-height: 1.5;
}

.zpass__message {
  margin-top: 12px;
  color: #236239;
  font-size: 0.74rem;
  line-height: 1.5;
}

.zpass__message--error {
  color: var(--rust);
}

.zpass__how {
  padding-block: clamp(34px, 5vw, 64px);
  border-bottom: 1px solid var(--line-strong);
}

.zpass__how ol {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(16px, 3vw, 36px);
  margin-top: clamp(20px, 3vw, 32px);
  padding: 0;
  list-style: none;
}

.zpass__how li {
  display: flex;
  gap: 14px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.zpass__how li > span {
  color: var(--primary);
  font-family: var(--font-outfit);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.zpass__how strong {
  display: block;
  font-family: var(--font-outfit);
  font-size: 0.95rem;
  font-weight: 650;
}

.zpass__how p {
  margin-top: 6px;
  color: var(--text-secondary);
  font-size: 0.8rem;
  line-height: 1.6;
}

.zpass__fine {
  max-width: 92ch;
  margin-top: clamp(20px, 3vw, 32px);
  color: var(--text-muted);
  font-size: 0.66rem;
  line-height: 1.6;
}

.zpass__fine a {
  color: var(--text-secondary);
  text-decoration: underline;
  text-underline-offset: 0.18em;
}

@media (max-width: 960px) {
  .zpass__panel {
    grid-template-columns: minmax(0, 1fr);
  }

  .zpass__how ol {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .zpass__tiers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .zpass__tier:nth-child(2) {
    border-right: 0;
  }

  .zpass__tier:nth-child(-n + 2) {
    border-bottom: 1px solid var(--line);
  }

  .zpass__masthead-foot {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
