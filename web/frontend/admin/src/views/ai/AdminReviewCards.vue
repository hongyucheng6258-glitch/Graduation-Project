<template>
  <section v-if="cards.length" aria-label="审核确认与回执">
    <AssistantCard v-for="card in cards" :key="card.id" wide>
      <article>
        <header>
          <strong>{{ card.title }}</strong>
          <span class="review-state" :class="{ applied: card.state === 'APPLIED' }">
            {{ card.state === 'APPLIED' ? '已执行' : card.state === 'EXPIRED' ? '已过期' : '待确认' }}
          </span>
        </header>
        <p class="decision">审核决定 · {{ card.decision === 'PASS' ? '通过' : '驳回' }}</p>
        <p v-if="showRecordLink" class="muted">
          <RouterLink :to="{ path: `/audit/${card.kind === 'activity' ? 'activity' : 'idle'}`, query: { record: card.itemId } }">
            查看{{ card.kind === 'activity' ? '活动' : '闲置' }} #{{ card.itemId }} 的审核记录
          </RouterLink>
        </p>
        <p v-if="card.excerpt">内容节选　{{ card.excerpt }}</p>
        <p v-if="card.reason">审核理由　{{ card.reason }}</p>
        <p v-if="card.state === 'APPLIED'" role="status">审核已提交，发布者已收到通知。</p>
        <p v-else-if="card.state === 'EXPIRED'" class="muted">确认卡已过期，请重新准备。</p>
        <template v-else>
          <p class="muted">{{ confirmationText(card) }}</p>
          <footer>
            <el-button :type="card.decision === 'PASS' ? 'primary' : 'danger'" :disabled="busy"
              @click="$emit('confirm', card)">确认执行审核</el-button>
          </footer>
        </template>
      </article>
    </AssistantCard>
  </section>
</template>

<script setup>
import AssistantCard from '../../../../shared/assistant/AssistantCard.vue'

defineProps({ cards: { type: Array, required: true }, busy: Boolean, showRecordLink: Boolean })
defineEmits(['confirm'])

function confirmationText(card) {
  if (card.decision === 'REJECT') return '确认后驳回理由会发给发布者。'
  return card.kind === 'activity'
    ? '确认后活动通过审核，并通知发布者。'
    : '确认后将按物品在架状态展示，并通知发布者。'
}
</script>

<style scoped>
header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
header strong { color: var(--ink); font-size: var(--fs-body); overflow-wrap: anywhere; }
article { min-width: 0; overflow-wrap: anywhere; }
p { margin: 8px 0; font-size: var(--fs-sm); line-height: 1.65; }
.muted { color: var(--ink-3); font-size: var(--fs-xs); }
.muted a { display: inline-flex; align-items: center; min-height: var(--control-hit-size); color: var(--brand-strong); font-size: var(--fs-sm); }
.decision { padding: 10px 12px; border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); font-size: var(--fs-sm); font-weight: 650; }
.review-state { padding: 3px 10px; border-radius: var(--r-pill); background: var(--surface-2); color: var(--ink-2); font-size: var(--fs-xs); }
.review-state.applied { background: var(--success-soft); color: var(--success); }
footer { display: flex; justify-content: flex-end; padding-top: 12px; margin-top: 12px; border-top: 1px solid var(--line); }
footer :deep(.el-button) { min-height: var(--control-hit-size); }
@media(max-width:640px) { footer :deep(.el-button) { width: 100%; } }
</style>
