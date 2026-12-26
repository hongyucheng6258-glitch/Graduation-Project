<template>
  <article class="record-card">
    <header>
      <div>
        <span class="record-id">记录 #{{ id }}</span>
        <h2>{{ title }}</h2>
      </div>
      <el-tag v-if="status" :type="tone" round>{{ status }}</el-tag>
    </header>
    <dl v-if="fields.length">
      <div v-for="[label, value] in fields" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value ?? '—' }}</dd>
      </div>
    </dl>
    <p v-if="description" class="record-description">{{ description }}</p>
    <div v-if="$slots.actions" class="record-actions"><slot name="actions" /></div>
  </article>
</template>

<script setup>
defineProps({
  id: { type: [String, Number], required: true },
  title: { type: String, required: true },
  status: { type: String, default: '' },
  tone: { type: String, default: 'info' },
  fields: { type: Array, default: () => [] },
  description: { type: String, default: '' }
})
</script>

<style scoped>
.record-card { min-width: 0; width: 100%; max-width: 860px; padding: clamp(14px, 2vw, 24px); border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface); color: var(--ink); overflow-wrap: anywhere; box-shadow: var(--shadow-sm); }
header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; }
header > div { min-width: 0; }
h2 { margin: 4px 0 0; font-size: var(--fs-h3); line-height: 1.4; }
.record-id { color: var(--brand-strong); font-size: var(--fs-xs); font-weight: 600; font-variant-numeric: tabular-nums; }
header :deep(.el-tag) { min-height: 28px; font-size: var(--fs-xs); }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 8px; margin: 16px 0 0; }
dl > div { min-width: 0; padding: 10px 12px; border-radius: var(--r-sm); background: var(--surface-2); border: 1px solid var(--line); }
dt { color: var(--ink-3); font-size: var(--fs-xs); }
dd { margin: 4px 0 0; color: var(--ink); font-size: var(--fs-sm); line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.record-description { margin: 14px 0 0; white-space: pre-wrap; color: var(--ink-2); font-size: var(--fs-sm); line-height: 1.8; }
.record-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 12px; margin-top: 16px; border-top: 1px solid var(--line); }
.record-actions :deep(.el-button) { min-height: var(--control-compact-size); margin: 0; }
@media (max-width: 640px) {
  dl { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  dl > div { padding: 9px; }
  .record-actions :deep(.el-button) { min-height: var(--control-hit-size); }
}
@media (max-width: 359px) {
  dl { grid-template-columns: minmax(0, 1fr); }
}
</style>
