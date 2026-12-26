<template>
  <WtPageHeader title="我的提问" subtitle="管理你发起的互助问题" eyebrow="校园服务" />

  <div class="qa-list">
    <div class="q-list" v-loading="loading">
      <div v-for="q in list" :key="q.id" class="q-card" @click="$router.push(`/qa/detail/${q.id}`)">
        <div class="q-card__top">
          <span class="cat">{{ q.category }}</span>
          <b class="title">{{ q.title }}</b>
          <span v-if="q.status === 1" class="solved">{{ QA_STATUS[1] }}</span>
          <span v-else class="pending">{{ q.answerCount ? QA_PENDING_ADOPT : QA_STATUS[0] }}</span>
        </div>
        <div class="meta">
          <span>💬 {{ q.answerCount }} 回答</span>
          <span>👁 {{ viewUnit(q.viewCount) }}</span>
          <span>🕐 {{ formatTime(q.createTime) }}</span>
        </div>
      </div>
    </div>
    <EmptyBox v-if="!loading && !list.length" description="还没有提问，去问第一个吧" />
    <el-pagination
      v-model:current-page="pageNum"
      :total="total"
      :page-size="12"
      layout="prev, pager, next"
      @current-change="load"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import EmptyBox from '../../components/EmptyBox.vue'
import { myQuestion } from '../../api/qa'
import { QA_STATUS, QA_PENDING_ADOPT, viewUnit } from '../../constants/copy'
import { formatTime } from '../../utils/date'

const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await myQuestion({ pageNum: pageNum.value, pageSize: 12 })
    list.value = res.list
    total.value = res.total
  } finally {
    loading.value = false
  }
}

load()
</script>

<style scoped>
.qa-list { max-width: 860px; margin: 0 auto; min-width: 0; }
.q-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
.q-card {
  padding: 16px 18px; border: 1px solid var(--line); border-radius: var(--r-md);
  background: var(--surface); box-shadow: var(--shadow-sm); cursor: pointer; transition: border-color .18s;
}
.q-card:hover { border-color: var(--brand-line); }
.q-card__top { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; }
.cat, .solved, .pending { padding: 3px 10px; border-radius: var(--r-pill); font-size: var(--fs-xs); font-weight: 600; }
.cat { background: var(--brand-soft); color: var(--brand-strong); }
.title { flex: 1 1 12ch; min-width: 0; color: var(--ink); font-size: var(--fs-body); line-height: 1.45; overflow-wrap: anywhere; }
.solved { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
.pending { background: var(--campus-clay-soft); color: var(--campus-clay); }
.meta { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 10px; font-size: var(--fs-xs); color: var(--ink-3); }
@media (max-width: 640px) {
  .q-card { padding: 14px; }
  .title { flex-basis: 100%; order: -1; }
}
</style>
