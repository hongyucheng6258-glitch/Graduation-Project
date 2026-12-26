<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="notice-list">
    <WtPageHeader title="校园公告" subtitle="查看校园通知与活动公示。" />
    <div v-loading="loading" class="list-page">
      <RouterLink
        v-for="n in list"
        :key="n.id"
        class="notice-card"
        :to="`/notice/detail/${n.id}`"
      >
        <time v-if="n.publishTime" class="n-date" :datetime="n.publishTime">
          <strong>{{ formatDate(n.publishTime).slice(8, 10) }}</strong>
          <span>{{ Number(formatDate(n.publishTime).slice(5, 7)) }} 月</span>
        </time>
        <div class="notice-main">
          <h2 class="n-title">{{ n.title }}</h2>
          <div v-if="n.publishTime" class="n-meta">发布于 {{ formatDate(n.publishTime) }}</div>
        </div>
        <span class="n-view" aria-hidden="true">→</span>
      </RouterLink>
      <EmptyBox v-if="!loadError && !loading && !list.length" description="暂无公告" />
      <el-pagination
        v-model:current-page="pageNum"
        :total="total"
        :page-size="10"
        layout="prev, pager, next"
        style="margin-top: 16px"
        @current-change="load"
      />
    </div>
  </div>
</template>

<script setup>
import { useListState } from '../../utils/list-state'
import { onMounted, ref } from 'vue'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import { listNotice } from '../../api/notice'
import { formatDate } from '../../utils/date'
import EmptyBox from '../../components/EmptyBox.vue'

const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
useListState('notice', { pageNum })

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await listNotice({ pageNum: pageNum.value, pageSize: 10 })
    list.value = res.list
    total.value = res.total
  } catch (error) {
    loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.notice-list { min-width: 0; max-width: 900px; margin-inline: auto; }
.list-page { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.notice-card {
  display: flex; gap: 16px; align-items: center;
  min-height: 94px; padding: 14px 18px;
  border: 1px solid var(--line); border-radius: var(--r-md);
  background: var(--surface); box-shadow: var(--shadow-sm);
  color: var(--ink); text-decoration: none;
  transition: border-color .18s, background-color .18s;
}
.notice-card:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }
.notice-card:hover { border-color: var(--brand-line); }
.notice-card:hover .n-title { color: var(--brand-strong); }
.notice-card:hover .n-view { background: var(--brand-soft); }
.n-date {
  flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 3px; width: 62px; min-height: 62px; padding: 8px;
  border-radius: var(--r-sm); color: var(--campus-leaf); background: var(--campus-leaf-soft);
  font-size: var(--fs-xs); line-height: 1.2;
}
.n-date strong { font-size: 25px; font-weight: 650; font-variant-numeric: tabular-nums; }
.notice-main { flex: 1; min-width: 0; }
.n-title { font-weight: 650; font-size: 17px; line-height: 1.5; margin: 0 0 6px; overflow-wrap: anywhere; color: var(--ink); }
.n-meta { font-size: var(--fs-xs); color: var(--ink-3); }
.n-view {
  display: inline-grid; place-items: center; flex: none;
  width: 40px; height: 40px; border-radius: var(--r-pill);
  font-size: var(--fs-h3); color: var(--brand-strong); background: var(--surface-2);
}
.list-page :deep(.el-pagination) { justify-content: center; flex-wrap: wrap; }
.list-page :deep(.btn-prev), .list-page :deep(.btn-next), .list-page :deep(.el-pager li) { min-width: var(--ui-touch); min-height: var(--ui-touch); }
@media (max-width: 640px) {
  .notice-card { min-height: 86px; padding: 12px; gap: 10px; }
  .n-date { width: 48px; min-height: 54px; padding: 6px; }
  .n-date strong { font-size: 22px; }
  .n-title { font-size: var(--fs-body); margin-bottom: 4px; }
  .n-view { width: 34px; height: 34px; }
}
</style>
