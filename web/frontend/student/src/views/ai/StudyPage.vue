<template>
  <div class="study-page">
    <RouterLink class="study-back" :to="to">
      <svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" fill="none" aria-hidden="true"><path d="M17 10H3m6-6-6 6 6 6" /></svg>
      {{ back }}
    </RouterLink>
    <div v-if="title" class="title-row">
      <h1 class="campus-heading">{{ title }}</h1>
      <slot name="action" />
    </div>
    <div class="study-grid">
      <div class="body"><slot /></div>
      <aside v-if="$slots.aside" class="notes"><slot name="aside" /></aside>
    </div>
  </div>
</template>

<script setup>
defineProps({ to: String, back: String, title: String })
</script>

<style scoped>
.study-page { max-width: 1080px; margin-inline: auto; min-width: 0; }
.study-back { display: inline-flex; gap: 7px; align-items: center; color: var(--ink-3); font-size: var(--fs-sm); min-height: var(--ui-control); margin-bottom: 12px; }
.study-back:hover { color: var(--brand); }
.title-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 22px; }
.study-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 32%); gap: 22px; align-items: start; }
.body:only-child { grid-column: 1 / -1; }
.notes { display: grid; gap: 12px; min-width: 0; padding: 22px; border-radius: var(--r-lg); border: 1px solid var(--line); background: var(--surface); }
.notes :deep(h2) { font-size: var(--fs-h3); font-weight: 680; }
.notes :deep(p) { color: var(--ink-2); font-size: var(--fs-sm); line-height: 1.85; }
.body :deep(.el-card) { border-radius: var(--r-lg); box-shadow: none; }
.body :deep(.el-card__body) { padding: clamp(18px, 2.4vw, 30px); }
.body :deep(.el-form-item .el-form-item__label) { min-height: 0; line-height: 1.55; margin-bottom: 8px; height: auto; }
.body :deep(.el-input__wrapper), .body :deep(.el-select__wrapper), .body :deep(.el-textarea__inner) { background: var(--surface-2); }
.body :deep(.el-textarea__inner) { padding: 12px; }
.study-grid :deep(.el-button) { border-radius: var(--r-pill); min-height: var(--ui-control); }
@media(max-width: 800px) {
  .study-grid { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .notes { padding: 18px; }
  .study-back { margin-bottom: 6px; }
  .title-row { margin-bottom: 16px; }
}
</style>
