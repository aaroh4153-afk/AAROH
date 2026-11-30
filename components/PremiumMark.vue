<script setup lang="ts">
/** The blue Zpass triangle that marks a premium AAROH member. */
withDefaults(
  defineProps<{
    label?: string
    size?: number
  }>(),
  { label: 'AAROH Zpass member', size: 10 },
)
</script>

<template>
  <span class="premium-mark" :title="label" role="img" :aria-label="label">
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 12 10"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M6 10 0 0h12L6 10Z" />
    </svg>
  </span>
</template>

<style scoped>
.premium-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 0.35rem;
  color: var(--blue, #1e40ff);
  line-height: 0;
  vertical-align: 0.08em;
}
</style>
