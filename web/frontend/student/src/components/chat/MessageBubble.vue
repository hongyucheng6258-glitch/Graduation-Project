<template>
  <div class="row" :class="{ mine }">
    <el-avatar :size="36" :src="campusAvatar(sender?.avatar, sender?.nickname)">{{ sender?.nickname?.charAt(0) || '同' }}</el-avatar>
    <div class="wrap">
      <p v-if="group && !mine" class="sender">{{ sender?.nickname || '校园同学' }}</p>
      <div class="bubble" :class="message.messageType">
        <el-image v-if="message.messageType === 'image'" :src="message.content" fit="contain" :preview-src-list="[message.content]" preview-teleported />
        <span v-else>{{ message.content }}</span>
      </div>
      <div v-if="mine && (message.sendState === 'sending' || message.sendState === 'failed' || !group)" class="meta">
        <span v-if="message.sendState === 'sending'">发送中</span>
        <button v-else-if="message.sendState === 'failed'" :title="message.error" @click="$emit('retry', message)">发送失败，点击重试</button>
        <span v-else>{{ message.readTime ? '已读' : '已送达' }}</span>
      </div>
      <button v-if="!mine && message.id" class="report" type="button" @click="$emit('report', message)">举报</button>
    </div>
  </div>
</template>

<script setup>
import { campusAvatar } from '../../utils/campusAvatar.mjs'
defineProps({
  message: { type: Object, required: true },
  mine: Boolean,
  sender: Object,
  group: Boolean
})
defineEmits(['retry', 'report'])
</script>

<style scoped>
.row { display: flex; gap: 10px; align-items: flex-start; margin: 12px 0; min-width: 0; }
.row > .el-avatar { flex: none; background: var(--campus-leaf-soft); color: var(--campus-leaf); border-radius: 50%; }
.row.mine { flex-direction: row-reverse; }
.row.mine > .el-avatar { color: var(--brand-strong); background: var(--brand-soft); }
.wrap { display: flex; flex-direction: column; align-items: flex-start; max-width: min(78%, 620px); min-width: 0; }
.mine .wrap { align-items: flex-end; }
.sender { margin: 0 0 4px; color: var(--ink-3); font-size: var(--fs-xs); overflow-wrap: anywhere; }
.bubble { position: relative; max-width: 100%; min-width: 0; padding: 11px 16px; border: 1px solid var(--line); border-radius: 4px var(--r-md) var(--r-md) var(--r-md); background: var(--surface); color: var(--ink); line-height: 1.7; font-size: var(--fs-body); white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
.mine .bubble.text { background: var(--brand); color: var(--brand-ink); border-color: var(--brand); border-radius: var(--r-md) 4px var(--r-md) var(--r-md); }
.bubble.image { width: fit-content; max-width: min(100%, 360px); padding: 0; overflow: hidden; border-radius: var(--r-md); }
.bubble.image :deep(.el-image) { display: block; max-width: 100%; border-radius: var(--r-md); cursor: zoom-in; }
.bubble.image :deep(.el-image__inner) { display: block; max-width: 100%; width: auto; height: auto; max-height: 360px; object-fit: contain; }
.meta { margin-top: 4px; font-size: var(--fs-xs); color: var(--ink-3); }
.meta button { min-height: var(--ui-touch); border: 0; padding: 0 8px; border-radius: var(--r-sm); color: var(--error); background: var(--error-soft); cursor: pointer; }
.report { display: block; min-height: 32px; min-width: var(--ui-touch); padding: 0 6px; border: 0; border-radius: var(--r-sm); background: none; color: var(--ink-3); font-size: var(--fs-xs); cursor: pointer; }
@media (pointer: coarse) { .report { min-height: var(--ui-touch); } }
.report:hover { color: var(--error); background: var(--error-soft); }
@media (max-width: 480px) {
  .row { gap: 7px; }
  .wrap { max-width: min(calc(100% - 43px), 620px); }
  .bubble { padding: 9px 11px; font-size: var(--fs-sm); }
  .bubble.image { padding: 0; }
}
</style>
