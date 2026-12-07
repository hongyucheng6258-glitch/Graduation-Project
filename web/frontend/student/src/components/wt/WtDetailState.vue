<template>
  <section class="detail-state" role="status" aria-live="polite">
    <span class="detail-state__mark" aria-hidden="true">!</span>
    <h1 class="detail-state__title">{{ title }}</h1>
    <p v-if="description" class="detail-state__desc">{{ description }}</p>
    <div class="detail-state__actions">
      <RouterLink v-if="to" class="btn primary" :to="to">{{ linkText }}</RouterLink>
      <button v-if="retryable" type="button" class="btn" @click="$emit('retry')">重试</button>
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  to: { type: String, default: '' },
  linkText: { type: String, default: '返回列表' },
  retryable: { type: Boolean, default: false }
})
defineEmits(['retry'])
</script>

<style scoped>
.detail-state {
  display: grid;
  place-items: center;
  gap: 10px;
  max-width: 520px;
  margin: clamp(48px, 12vh, 120px) auto;
  padding: 34px 24px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg, 18px);
  background: var(--surface);
  text-align: center;
}
.detail-state__mark {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand-strong);
  font: 700 20px/1 var(--font-mono, monospace);
}
.detail-state__title { margin: 4px 0 0; font-size: 20px; color: var(--ink); }
.detail-state__desc { margin: 0; color: var(--ink-3); font-size: 13px; line-height: 1.7; }
.detail-state__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 6px; }
</style>
