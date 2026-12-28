<template>
  <ol v-if="items.length" class="idle-guide-results" aria-label="闲置查询结果">
    <li v-for="(item, index) in items" :key="item.itemId" class="idle-guide-card">
      <div class="idle-guide-heading">
        <span v-if="numbered" class="idle-guide-index">{{ index + 1 }}</span>
        <strong>{{ item.title }}</strong>
        <span class="idle-guide-status">{{ statusOf(item.status) }}</span>
      </div>
      <p v-if="item.category || item.expectItem" class="idle-guide-meta">
        <span v-if="item.category">{{ item.category }}</span>
        <span v-if="item.expectItem">想换：{{ item.expectItem }}</span>
      </p>
      <p v-if="item.description" class="idle-guide-description">{{ item.description }}</p>
      <div v-if="item.status !== null" class="idle-guide-actions">
        <RouterLink :to="{ name: 'IdleDetail', params: { id: item.itemId } }">查看详情</RouterLink>
        <button v-if="item.publisherId && !item.owned && item.status === 0" type="button"
          :disabled="contacting === item.itemId" @click="$emit('contact', item)">
          {{ contacting === item.itemId ? '正在打开…' : '联系发布者' }}
        </button>
      </div>
    </li>
  </ol>
</template>

<script setup>
defineProps({ items: { type: Array, required: true }, contacting: { type: Number, default: null }, numbered: Boolean })
defineEmits(['contact'])

function statusOf(status) {
  if (status === null) return '暂不可见'
  return ['在架', '已预约', '已完成', '已下架'][status] || '状态待确认'
}
</script>

<style scoped>
.idle-guide-results {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 14px;
  list-style: none;
  padding: 0;
  margin: 0 0 14px clamp(12px, 5vw, 42px);
}
.idle-guide-card {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md, 10px);
  background: var(--surface, #fff);
  overflow-wrap: anywhere;
}
.idle-guide-heading { display: flex; align-items: center; gap: 8px; font-size: 15px; }
.idle-guide-heading strong { min-width: 0; }
.idle-guide-index { background: var(--brand-soft); color: var(--brand-strong); border-radius: 50%; flex: none; width: 24px; line-height: 24px; text-align: center; font-variant-numeric: tabular-nums; }
.idle-guide-status { margin-left: auto; color: var(--ink-2); font-size: 12px; white-space: nowrap; }
.idle-guide-meta, .idle-guide-description { margin: 6px 0 0; color: var(--ink-2); font-size: 13px; }
.idle-guide-meta, .idle-guide-actions { display: flex; flex-wrap: wrap; gap: 6px 12px; }
.idle-guide-description { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.idle-guide-actions { margin-top: 14px; padding-top: 10px; border-top: 1px dashed var(--line-strong); align-items: center; }
.idle-guide-actions a, .idle-guide-actions button {
  padding: 4px 0; border: 0; background: transparent; color: var(--brand-strong); font: inherit;
  font-size: 13px; font-weight: 600; min-height: 36px; cursor: pointer;
}
.idle-guide-actions a { background: var(--brand-soft); padding: 6px 14px; border-radius: 20px; }
.idle-guide-actions button:disabled { opacity: .65; cursor: wait; }
</style>
