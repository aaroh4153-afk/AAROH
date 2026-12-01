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
    <span class="aaroh-loader__stage" aria-hidden="true">
      <img
        class="aaroh-loader__art"
        src="/images/loader/legs.webp"
        alt=""
        width="404"
        height="315"
        decoding="async"
      />
      <span class="aaroh-loader__shadow" />
    </span>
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
  position: relative;
  display: block;
  width: clamp(150px, 22vw, 210px);
  aspect-ratio: 404 / 315;
}

.aaroh-loader--compact .aaroh-loader__stage {
  width: clamp(92px, 14vw, 124px);
}

/* The artwork sits on white; multiply lets it blend into any light surface. */
.aaroh-loader__art {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  mix-blend-mode: multiply;
  transform-origin: 42% 62%;
  animation: aaroh-leg-swing 1.05s cubic-bezier(0.45, 0, 0.55, 1) infinite alternate;
  will-change: transform;
}

@keyframes aaroh-leg-swing {
  0% {
    transform: rotate(-2.6deg) translateY(1.5px) scale(0.995);
  }
  100% {
    transform: rotate(3deg) translateY(-2.5px) scale(1.005);
  }
}

.aaroh-loader__shadow {
  position: absolute;
  left: 18%;
  right: 10%;
  bottom: 2%;
  height: 8%;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(0, 18, 219, 0.22), rgba(0, 18, 219, 0));
  filter: blur(2px);
  animation: aaroh-loader-shadow 1.05s ease-in-out infinite alternate;
}

@keyframes aaroh-loader-shadow {
  0% {
    opacity: 0.75;
    transform: scaleX(1);
  }
  100% {
    opacity: 0.35;
    transform: scaleX(0.86);
  }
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
  .aaroh-loader__art,
  .aaroh-loader__shadow,
  .aaroh-loader__dots i {
    animation: none;
  }
}
</style>
