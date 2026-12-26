<template>
  <button v-if="conversation?.contextType" class="context" @click="openContext">
    <span class="kind">{{ labels[conversation.contextType] || '校园内容' }}</span>
    <strong>{{ conversation.contextTitle || '查看关联内容' }}</strong>
    <span>打开详情 →</span>
  </button>
</template>

<script setup>
import { useRouter } from 'vue-router'
const props = defineProps({ conversation: Object })
const router = useRouter()
const labels = { idle: '闲置物品', lostfound: '失物招领', activity: '校园活动', post: '校园动态', profile: '用户主页' }
const paths = { idle: '/idle/detail/', lostfound: '/lostfound/detail/', activity: '/activity/detail/', profile: '/user/' }
function openContext() {
  const prefix = paths[props.conversation.contextType]
  if (prefix && props.conversation.contextId) router.push(prefix + props.conversation.contextId)
  else if (props.conversation.contextType === 'post') router.push({ path: '/social', query: { post: props.conversation.contextId } })
}
</script>

<style scoped>
.context { flex: none; width: 100%; min-width: 0; min-height: 58px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 16px; border: 0; border-bottom: 1px solid var(--line); background: var(--brand-soft); color: var(--ink-2); text-align: left; cursor: pointer; font-size: var(--fs-sm); }
.context strong { color: var(--ink); min-width: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.context span:last-child { color: var(--brand-strong); white-space: nowrap; font-weight: 600; }
.kind { padding: 5px 9px; border-radius: var(--r-pill); background: var(--surface); color: var(--brand-strong); font-size: var(--fs-xs); white-space: nowrap; }
.context:hover { background: color-mix(in srgb, var(--brand-soft) 80%, var(--surface-3)); }
@media (max-width: 480px) {
  .context { padding: 8px 10px; gap: 4px 8px; grid-template-columns: minmax(0, 1fr) auto; }
  .kind { justify-self: start; grid-column: 1; }
  .context strong { grid-column: 1 / -1; grid-row: 2; }
  .context span:last-child { grid-column: 2; grid-row: 1; }
}
</style>
