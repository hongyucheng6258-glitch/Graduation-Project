<template>
  <header class="study-header">
    <h1 class="campus-heading">{{ title }}</h1>
    <nav aria-label="学习互助频道">
      <RouterLink v-for="[to, label] in channels" :key="to" :to="to">{{ label }}</RouterLink>
    </nav>
    <div v-if="$slots.default" class="study-actions"><slot /></div>
  </header>
</template>

<script setup>
defineProps({ title: { type: String, required: true } })
const channels = [
  ['/partner', '找搭子'], ['/qa', '问答'], ['/ai/chat', 'AI 答疑'],
  ['/ai/code', '代码纠错'], ['/ai/wrong', '错题本']
]
</script>

<style scoped>
.study-header, .study-header nav, .study-actions { display: flex; align-items: center; }
.study-header { flex-wrap: wrap; margin-bottom: 22px; gap: 12px clamp(22px, 3.5vw, 48px); }
.study-header nav { gap: clamp(18px, 2vw, 30px); color: var(--ink-3); font-size: var(--fs-body); }
.study-header nav a { color: var(--ink-3); position: relative; display: inline-grid; place-items: center; min-height: 42px; white-space: nowrap; }
.study-header nav a:hover, .study-header nav a[aria-current] { color: var(--brand); }
.study-header nav a[aria-current] { font-weight: 700; }
.study-header nav a[aria-current]::after {
  content: ''; position: absolute; width: 28px; bottom: 1px; height: 5px; background: currentColor;
  clip-path: polygon(0% 70%, 24% 18%, 77% 0%, 92% 22%, 87% 40%, 100% 68%, 56% 61%, 10% 100%);
}
.study-actions { gap: 12px; margin-left: auto; }
.study-actions :deep(.btn) { padding-inline: 16px; border-radius: var(--r-pill); min-height: 40px; font-size: var(--fs-sm); }
@media(max-width: 900px) {
  .study-header { gap: 7px 14px; margin-bottom: 14px; }
  .study-header nav { order: 3; width: 100%; gap: 8px; justify-content: space-between; font-size: 14px; }
  .study-actions { gap: 8px; }
  .study-actions :deep(.btn) { padding-inline: 11px; font-size: 13px; }
}
@media(max-width: 480px) {
  .study-header nav { font-size: 13px; gap: 5px; }
  .study-actions :deep(.btn:not(.primary)) { color: var(--ink-2); background: transparent; border: 0; padding: 0; }
}
</style>
