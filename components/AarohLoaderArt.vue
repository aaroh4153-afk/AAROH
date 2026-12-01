<script setup lang="ts">
/** The reclining figure illustration with its swinging legs, shared by every loader. */
</script>

<template>
  <span class="aaroh-loader-art" aria-hidden="true">
    <img
      class="aaroh-loader-art__img"
      src="/images/loader/legs.webp"
      alt=""
      width="404"
      height="315"
      decoding="async"
      fetchpriority="low"
    />
    <span class="aaroh-loader-art__shadow" />
  </span>
</template>

<style scoped>
.aaroh-loader-art {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 404 / 315;
}

/* The artwork sits on white; multiply lets it blend into any light surface. */
.aaroh-loader-art__img {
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

.aaroh-loader-art__shadow {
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

@media (prefers-reduced-motion: reduce) {
  .aaroh-loader-art__img,
  .aaroh-loader-art__shadow {
    animation: none;
  }
}
</style>
