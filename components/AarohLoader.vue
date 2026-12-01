<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Shown under the illustration, e.g. "Loading your profile". */
    label?: string
    /** Smaller, inline variant for panels and cards. */
    compact?: boolean
  }>(),
  { label: 'Loading', compact: false },
)
</script>

<template>
  <div
    class="aaroh-loader"
    :class="{ 'aaroh-loader--compact': compact }"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <AarohLoaderArt class="aaroh-loader__stage" />
    <span class="aaroh-loader__copy">
      {{ label }}
      <span class="aaroh-loader__dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </span>
  </div>
</template>

<style scoped>
.aaroh-loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 46vh;
  padding: 2.5rem 1rem;
  text-align: center;
}

.aaroh-loader--compact {
  min-height: 0;
  padding: 1.5rem 1rem;
  gap: 0.35rem;
}

.aaroh-loader__stage {
  width: clamp(150px, 22vw, 210px);
}

.aaroh-loader--compact .aaroh-loader__stage {
  width: clamp(92px, 14vw, 124px);
}

.aaroh-loader__copy {
  display: inline-flex;
  align-items: baseline;
  gap: 0.1rem;
  color: var(--text-secondary, #5a5a5a);
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.aaroh-loader--compact .aaroh-loader__copy {
  font-size: 0.68rem;
  letter-spacing: 0.1em;
}

.aaroh-loader__dots {
  display: inline-flex;
  gap: 3px;
  margin-left: 2px;
}

.aaroh-loader__dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  animation: aaroh-loader-dot 1.05s ease-in-out infinite;
}

.aaroh-loader__dots i:nth-child(2) {
  animation-delay: 0.14s;
}

.aaroh-loader__dots i:nth-child(3) {
  animation-delay: 0.28s;
}

@keyframes aaroh-loader-dot {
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
  .aaroh-loader__dots i {
    animation: none;
  }
}
</style>
