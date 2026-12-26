<script setup>
// 统一页头：每个功能页顶部一致的标题区（eyebrow 小标签 + 标题 + 副文案 + 右侧操作区）
// 用法：<WtPageHeader title="闲置物品" subtitle="校园内的二手好物流转" eyebrow="校园服务">
//         <WtButton type="primary">发布</WtButton>
//       </WtPageHeader>
defineProps({
  title:    { type: String, required: true },
  subtitle: { type: String, default: '' },
  eyebrow:  { type: String, default: '' }, // 标题上方的小标签，如「校园服务」
})
</script>

<template>
  <header class="wt-page-header">
    <div class="wt-ph-text">
      <span v-if="eyebrow" class="wt-ph-eyebrow">{{ eyebrow }}</span>
      <h1 class="wt-ph-title">{{ title }}</h1>
      <p v-if="subtitle" class="wt-ph-sub">{{ subtitle }}</p>
    </div>
    <div class="wt-ph-actions">
      <slot />
    </div>
  </header>
</template>

<style scoped>
.wt-page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-bottom: var(--s-4); margin-bottom: var(--s-4); border-bottom: 1px solid var(--line); min-width: 0; }
.wt-ph-text { min-width: 0; }
.wt-ph-eyebrow { display: inline-block; font-size: var(--fs-xs); font-weight: 650; letter-spacing: .08em; text-transform: uppercase; color: var(--brand-strong); margin-bottom: 4px; }
.wt-ph-title { font-family: var(--font-display); font-size: var(--fs-h1); font-weight: 650; color: var(--ink); margin: 0; line-height: 1.25; overflow-wrap: anywhere; }
.wt-ph-sub { margin: 6px 0 0; color: var(--ink-3); font-size: var(--fs-sm); line-height: 1.65; overflow-wrap: anywhere; }
.wt-ph-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.wt-ph-actions:empty { display: none; }
.wt-ph-actions :deep(.el-button) { min-height: var(--control-compact-size); margin-left: 0; }
@media (max-width: 640px) {
  .wt-page-header { flex-direction: column; align-items: flex-start; gap: 10px; padding-bottom: 12px; }
  .wt-ph-title { font-size: clamp(24px, 6.5vw, 28px); }
  .wt-ph-actions { width: 100%; }
  .wt-ph-actions :deep(.el-button) { min-height: var(--control-hit-size); }
}
</style>
