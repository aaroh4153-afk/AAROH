<script setup lang="ts">
useHead({ title: 'Privacy & cookies · AAROH.' })
useSeoMeta({
  title: 'Privacy & cookies · AAROH.',
  description:
    'How AAROH uses cookies, stores your account details, order history and product reviews.',
})

const sections = [
  {
    title: 'What we collect',
    body: 'Your name, email or phone number, delivery addresses and order history are stored so we can send your pieces and keep your account in order. Reviews you publish, including any photos you upload, are shown on the product page.',
  },
  {
    title: 'Cookies',
    body: 'A small set of cookies keeps you signed in, remembers your bag and tells us which pages are working. You can accept all cookies or only the essential ones from the cookie card on your first visit; the choice is kept in your browser.',
  },
  {
    title: 'Photos in reviews',
    body: 'Photos you add to a review are attached to that review on the product page. Only publish photos you are happy to show publicly. You can replace a review, including its photos, by publishing again for the same piece.',
  },
  {
    title: 'Zpass membership',
    body: 'If you take an AAROH Zpass we store the plan, the payment method you chose and the renewal date on your account. The blue Zpass triangle is shown beside your name and reviews while the pass is active.',
  },
  {
    title: 'Getting in touch',
    body: 'Write to studio@aaroh.in for anything about your data, an order or a review, and the studio will reply from Mumbai.',
  },
]
</script>

<template>
  <div class="legal">
    <div class="legal__shell">
      <p class="legal__eyebrow">AAROH. / Privacy</p>
      <h1>Privacy &amp; cookies</h1>
      <p class="legal__lead">
        The short version: we keep what we need to make and send your clothes, and nothing
        more. Here is the longer version.
      </p>

      <div class="legal__sections">
        <section v-for="section in sections" :key="section.title">
          <h2>{{ section.title }}</h2>
          <p>{{ section.body }}</p>
        </section>
      </div>

      <NuxtLink class="legal__back" to="/">Back to AAROH.</NuxtLink>
    </div>
  </div>
</template>

<style scoped>
.legal {
  padding: clamp(36px, 6vw, 80px) 0 clamp(56px, 7vw, 100px);
  background: var(--cream);
  color: var(--ink);
}

.legal__shell {
  width: 100%;
  max-width: 920px;
  margin-inline: auto;
  padding-inline: var(--gutter);
}

.legal__eyebrow {
  color: var(--text-secondary);
  font-family: var(--font-outfit);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.legal h1 {
  margin-top: 12px;
  font-family: var(--font-outfit);
  font-size: clamp(2.2rem, 5vw, 3.8rem);
  font-weight: 650;
  letter-spacing: -0.04em;
  line-height: 1;
}

.legal__lead {
  max-width: 56ch;
  margin-top: 18px;
  color: var(--text-secondary);
  font-size: 0.96rem;
  line-height: 1.7;
}

.legal__sections {
  display: grid;
  gap: 0;
  margin-top: clamp(28px, 4vw, 44px);
  border-top: 1px solid var(--line-strong);
}

.legal__sections section {
  display: grid;
  grid-template-columns: minmax(0, 0.4fr) minmax(0, 1fr);
  gap: 20px;
  padding-block: clamp(18px, 2.6vw, 26px);
  border-bottom: 1px solid var(--line);
}

.legal__sections h2 {
  font-family: var(--font-outfit);
  font-size: 0.9rem;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.legal__sections p {
  color: var(--text-secondary);
  font-size: 0.84rem;
  line-height: 1.7;
}

.legal__back {
  display: inline-flex;
  margin-top: 32px;
  padding-bottom: 4px;
  border-bottom: 1px solid currentColor;
  color: var(--ink);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-decoration: none;
  text-transform: uppercase;
}

@media (max-width: 640px) {
  .legal__sections section {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }
}
</style>
