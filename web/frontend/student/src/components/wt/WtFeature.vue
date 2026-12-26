<script setup>
defineProps({
  image: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true }
})
</script>

<template>
  <header class="feature">
    <img :src="image" alt="" />
    <div class="copy">
      <h1>{{ title }}</h1>
      <p>{{ description }}</p>
      <div class="actions"><slot /></div>
    </div>
  </header>
</template>

<style scoped>
.feature {
  position: relative;
  isolation: isolate;
  container-type: inline-size;
  margin-bottom: 18px;
  border-radius: var(--r-lg);
  background: linear-gradient(105deg, var(--brand-soft), var(--surface) 65%);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
}
.feature img {
  position: absolute;
  inset: 0 0 0 auto;
  width: 55%;
  height: 100%;
  z-index: -1;
  object-fit: cover;
  object-position: center var(--image-focus, 48%);
  mask-image: linear-gradient(90deg, transparent, black 42%);
}
:global(html[data-theme="dark"] .feature img) { filter: brightness(.78); }
.copy { padding: 26px 34px; width: 57%; }
.copy h1 { font-size: 32px; line-height: 1.25; font-weight: 700; }
.copy p { margin: 8px 0 18px; font-size: var(--fs-sm); line-height: 1.65; color: var(--ink-2); text-wrap: balance; }
.actions { display: flex; flex-wrap: wrap; gap: 10px; }
.actions :deep(.btn) { min-height: var(--ui-touch); font-size: var(--fs-sm); border-radius: 11px; }
@container (max-width: 740px) {
  .copy { width: 80%; padding: 20px; }
  .copy h1 { font-size: 26px; }
  .copy p { font-size: 13px; margin: 6px 0 14px; max-width: 26ch; }
  .feature img { width: 50%; mask-image: linear-gradient(90deg, transparent, black 78%); }
  .actions { gap: 6px; }
  .actions :deep(.btn) { padding-inline: 11px; font-size: 13px; }
}
@container (max-width: 510px) {
  .copy { padding: 18px 16px; width: 100%; }
  .copy p { max-width: 66%; }
  .feature img { width: 49%; mask-image: linear-gradient(90deg, transparent, black 82%); }
  .actions :deep(.btn) { padding-inline: 9px; }
}
</style>
