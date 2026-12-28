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
      <h1 class="wt-ph-title">{{ title }}<span class="wt-rays" aria-hidden="true"></span></h1>
      <p v-if="subtitle" class="wt-ph-sub">{{ subtitle }}</p>
    </div>
    <div class="wt-ph-actions">
      <slot />
    </div>
  </header>
</template>

<style scoped>
.wt-page-header { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin:3px 0 22px; }
.wt-ph-text { min-width:0; }
.wt-ph-eyebrow { color:var(--brand); font-size:12px; font-weight:600; }
.wt-ph-title { font-size:var(--fs-h1); font-weight:680; line-height:1.35; letter-spacing:-.6px; overflow-wrap:anywhere; }
.wt-ph-sub { margin-top:6px; color:var(--ink-3); font-size:14px; line-height:1.6; }
.wt-ph-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.wt-ph-actions:empty { display:none; }
.wt-ph-actions :deep(.el-button) { min-height:var(--control-compact-size); margin-left:0; }
@media(max-width:680px) {
  .wt-page-header { margin-bottom:15px; }
  .wt-ph-sub { font-size:13px; }
  .wt-ph-actions { gap:6px; }
}
</style>
