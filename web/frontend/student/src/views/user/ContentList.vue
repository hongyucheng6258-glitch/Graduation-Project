<template>
  <div v-if="items.length" class="member-work">
    <button v-for="item in items" :key="item.type + '-' + item.id" type="button" class="uc-item" @click="$emit('open', item)">
      <img v-if="item.image" :src="item.image" alt="" loading="lazy" />
      <span v-else class="symbol"><el-icon><component :is="icons[item.type] || Document" /></el-icon></span>
      <span class="content">
        <strong>{{ item.title || '（无标题）' }}</strong>
        <span v-if="item.extra || item.statusText">{{ [item.statusText, item.extra].filter(Boolean).join(' · ') }}</span>
        <time v-if="item.createTime" :datetime="item.createTime">{{ formatTime(item.createTime) }}</time>
      </span>
      <el-icon><ArrowRight /></el-icon>
    </button>
  </div>
  <EmptyBox v-else description="暂无内容" />
</template>

<script setup>
import { ArrowRight, Document, ShoppingBag, ChatRound, Location, Calendar } from '@element-plus/icons-vue'
import { formatTime } from '../../utils/date'
import EmptyBox from '../../components/EmptyBox.vue'

defineProps({ items: { type: Array, default: () => [] } })
defineEmits(['open'])
const icons = { idle: ShoppingBag, post: ChatRound, lostfound: Location, activity: Calendar }
</script>

<style scoped>
.uc-item {
  display: flex; width: 100%; align-items: center; gap: 16px; text-align: left; border: 0;
  padding: 16px 0; background: transparent; color: var(--ink-3); cursor: pointer; font: inherit;
}
.uc-item + .uc-item { border-top: 1px solid var(--line); }
.uc-item:focus-visible { outline-offset: -2px; }
.uc-item > img, .symbol { width: 98px; height: 76px; border-radius: 12px; object-fit: cover; flex: none; }
.symbol { background: var(--brand-soft); color: var(--brand); font-size: 24px; display: grid; place-items: center; }
.content { flex: 1; display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere; font-size: var(--fs-xs); }
.content strong { font-size: var(--fs-body); line-height: 1.55; color: var(--ink); }
.uc-item:hover strong { color: var(--brand); }
@media (max-width: 600px) {
  .uc-item { gap: 10px; }
  .uc-item > img, .symbol { width: 64px; height: 60px; }
  .content strong { font-size: var(--fs-sm); }
  .content { font-size: 12px; }
}
</style>
