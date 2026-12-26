<template>
  <div class="empty-box" role="status">
    <svg :width="imageSize" viewBox="0 0 128 84" fill="none" aria-hidden="true">
      <ellipse cx="68" cy="42" rx="48" ry="36" fill="var(--brand-soft)" />
      <path d="M4 72C42 71 46 54 33 52c-14-2-8 32 30 4" stroke="var(--brand)" stroke-linecap="round" stroke-width="2" stroke-dasharray="3 6"/>
      <path d="M35 34 103 13 74 69 62 48Z" fill="var(--surface)" stroke="var(--brand)" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M103 13 56 44l1 18 7-13Z" fill="var(--brand)" stroke-linejoin="round" stroke="var(--brand)" />
      <path d="M23 20h10m-5-5v10m73 33h12m-6-6v12" stroke="#ecab38" stroke-width="3" stroke-linecap="round"/>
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
