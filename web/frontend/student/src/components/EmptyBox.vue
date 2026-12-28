<template>
  <div class="empty-box" role="status">
    <svg :width="imageSize" viewBox="0 0 128 84" fill="none" aria-hidden="true">
      <ellipse cx="64" cy="73" rx="32" ry="4" fill="var(--brand-soft)" />
      <path d="M6 57c14 8 25 4 23-6-3-10-16 0-9 8 4 5 12 8 24 4" stroke="var(--brand)" stroke-linecap="round" stroke-width="2" stroke-dasharray="2 6"/>
      <image href="/favicon.svg" x="36" y="10" width="60" height="60" transform="rotate(-14 66 40)" />
      <path d="M90 17l4-9m3 15 10-6m-5 14 8 1" stroke="var(--sun)" stroke-width="4" stroke-linecap="round"/>
    </svg>
    <p>{{ description }}</p>
    <slot />
  </div>
</template>

<script setup>
defineProps({
  description: { type: String, default: '暂无数据' },
  imageSize: { type: Number, default: 112 }
})
</script>

<style scoped>
.empty-box { display: grid; justify-items: center; align-content: center; gap: 12px; padding: 32px 14px; text-align: center; color: var(--ink-3); font-size: var(--fs-sm); }
.empty-box svg { height: auto; }
</style>
