<script setup lang="ts">
/** The illustrated AAROH head with its gentle head movement, shared by every loader. */
</script>

<template>
  <span class="aaroh-loader-art" aria-hidden="true">
    <img
      class="aaroh-loader-art__img"
      src="/images/loader/head.webp"
      alt=""
      width="736"
      height="736"
      decoding="async"
      fetchpriority="low"
    />
  </span>
</template>

<style scoped>
.aaroh-loader-art {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
}

/* The artwork sits on white; multiply lets it blend into any light surface. */
.aaroh-loader-art__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  mix-blend-mode: multiply;
  transform-origin: 50% 82%;
  animation: aaroh-head-move 2.2s cubic-bezier(0.45, 0, 0.55, 1) infinite;
  will-change: transform;
}

/* A slow tilt left, a tilt right, then a small nod back to centre. */
@keyframes aaroh-head-move {
  0%,
  100% {
    transform: rotate(0deg) translateY(0);
  }
  20% {
    transform: rotate(-3.4deg) translateY(-1px);
  }
  45% {
    transform: rotate(-1.2deg) translateY(1.5px);
  }
  70% {
    transform: rotate(3.4deg) translateY(-1px);
  }
  88% {
    transform: rotate(1deg) translateY(1.5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .aaroh-loader-art__img {
    animation: none;
  }
}
</style>
