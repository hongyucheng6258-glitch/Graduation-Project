<template>
  <div class="q-list" :aria-busy="loading" v-loading="loading">
    <RouterLink v-for="q in list" :key="q.id" class="q-card" :to="'/qa/detail/' + q.id">
      <div class="q-card__body">
        <div class="q-card__top">
          <span v-if="q.category" class="cat">{{ q.category }}</span>
          <span v-if="q.status === 1" class="solved"><el-icon><CircleCheck /></el-icon> {{ QA_STATUS[1] }}</span>
          <span v-else class="pending">{{ q.answerCount ? QA_PENDING_ADOPT : QA_STATUS[0] }}</span>
        </div>
        <h2 class="title">{{ q.title }}</h2>
        <p v-if="q.content" class="content">{{ q.content }}</p>
        <div class="meta">
          <span v-if="!mine && q.publisherNickname" class="author">
            <el-avatar :size="24" :src="campusAvatar(q.publisherAvatar, q.publisherNickname)">{{ q.publisherNickname.charAt(0) }}</el-avatar>
            {{ q.publisherNickname }}
          </span>
          <span v-if="q.createTime">{{ mine ? formatTime(q.createTime) : fromNow(q.createTime) }}</span>
          <span v-if="q.viewCount != null">{{ viewUnit(q.viewCount) }}</span>
        </div>
      </div>
      <span class="answer-count" :class="{ accepted: q.status === 1 }"><b>{{ q.answerCount ?? 0 }}</b><small>回答</small></span>
    </RouterLink>
  </div>
</template>

<script setup>
import { CircleCheck } from '@element-plus/icons-vue'
import { fromNow, formatTime } from '../../utils/date'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { QA_STATUS, QA_PENDING_ADOPT, viewUnit } from '../../constants/copy'

defineProps({ list: Array, loading: Boolean, mine: Boolean })
</script>

<style scoped>
.q-list { min-width: 0; overflow: hidden; margin-bottom: 18px; }
.q-list[aria-busy="true"] { min-height: 112px; }
.q-list:has(.q-card) { border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface); }
.q-card { display: flex; align-items: center; gap: 25px; padding: 22px clamp(18px, 2.6vw, 32px); }
.q-card + .q-card { border-top: 1px solid var(--line); }
.q-card:hover, .q-card:focus-visible { background: color-mix(in srgb, var(--brand-soft) 26%, var(--surface)); outline-offset: -3px; }
.q-card__body { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.q-card__top, .solved, .author, .meta { display: flex; align-items: center; gap: 6px; }
.q-card__top, .meta { flex-wrap: wrap; font-size: var(--fs-xs); gap: 7px 14px; }
.cat { display: inline-block; padding: 2px 9px; border-radius: 6px; background: var(--surface-2); color: var(--ink-2); font-weight: 550; }
.pending { color: var(--campus-clay); }
.solved { color: var(--brand); font-weight: 600; }
.solved svg { stroke: currentColor; stroke-width: 28; }
.title { margin-top: 9px; font-size: 19px; font-weight: 675; line-height: 1.45; text-wrap: pretty; }
.q-card:hover .title { color: var(--brand); }
.content { display: -webkit-box; margin-top: 5px; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: var(--fs-sm); line-height: 1.7; color: var(--ink-2); }
.meta { margin-top: 13px; color: var(--ink-3); }
.author { color: var(--ink-2); }
.author :deep(.el-avatar) { flex: none; }
.answer-count {
  display: grid; justify-items: center; gap: 1px; position: relative; padding: 9px;
  min-width: 64px; border-radius: 15px 15px 15px 3px; color: var(--ink-2); background: var(--surface-2);
}
.answer-count b { font: 650 22px/1.25 var(--font-sans); }
.answer-count small { font-size: var(--fs-xs); }
.accepted { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
@media(max-width: 640px) {
  .q-card { position: relative; display: block; padding: 17px 15px; }
  .q-card__top { padding-right: 80px; }
  .answer-count { position: absolute; right: 14px; top: 16px; display: flex; gap: 4px; padding: 2px 8px; align-items: center; min-width: 0; border-radius: 8px 8px 8px 2px; }
  .answer-count b { font-size: 14px; }
  .title { font-size: 17px; }
  .meta { gap: 6px 10px; font-size: 12px; }
}
</style>
