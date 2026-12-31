<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="notice-list">
    <header class="notice-heading">
      <h1 class="campus-heading">校园公告{{ keyword ? " · "+keyword : "" }}</h1>
      <span v-if="total">共 {{ total }} 条</span>
    </header>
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
        <img v-if="n.cover" class="notice-cover" :src="n.cover" alt="" loading="lazy" @error="$event.target.hidden = true" />
        <div class="notice-main">
          <h2 class="n-title">{{ n.title }}</h2>
          <div v-if="n.publishTime" class="n-meta">发布于 {{ formatDate(n.publishTime) }}</div>
        </div>
        <el-icon class="n-view" aria-hidden="true"><ArrowRight /></el-icon>
      </RouterLink>
      <EmptyBox v-if="!loadError && !loading && !list.length" description="暂无公告" />
      <el-pagination v-if="total > 10" :pager-count="5"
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
import { useVisibleRefresh } from '../../utils/publication.mjs'
import { useRoute } from 'vue-router'
const route = useRoute()
const keyword = computed(() => String(route.query.q || ''))
import { useListState } from '../../utils/list-state'
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowRight } from '@element-plus/icons-vue'
import { listNotice } from '../../api/notice'
import { formatDate } from '../../utils/date'
import EmptyBox from '../../components/EmptyBox.vue'

const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
useListState('notice', { pageNum })

let version = 0
async function load(background = false) {
  const request = ++version
  if (background !== true) loading.value = true
  loadError.value = ''
  try {
    const res = await listNotice({ keyword: keyword.value || undefined, pageNum: pageNum.value, pageSize: 10 }, { silent: background === true })
    if (request !== version) return
    list.value = res.list
    total.value = res.total
  } catch (error) {
    if (request !== version || background === true) return
    loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    if (request === version) loading.value = false
  }
}

onMounted(load)
watch(keyword, () => { pageNum.value = 1; load() })
useVisibleRefresh(() => !loading.value && !loadError.value && load(true))
</script>

<style scoped>
.notice-list { min-width: 0; max-width: 980px; margin-inline: auto; }
.notice-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 22px; }
.notice-heading span { color: var(--ink-3); font-size: var(--fs-sm); }
.list-page { padding: 4px 24px; min-width: 0; background: var(--surface); border-radius: var(--r-lg); border: 1px solid var(--line); }
.notice-card { display: flex; align-items: center; gap: 24px; padding-block: 20px; min-height: 92px; }
.notice-card + .notice-card { border-top: 1px solid var(--line); }
.notice-card:hover :is(.n-title,.n-view) { color: var(--brand); }
.notice-card:hover .n-view { transform: translateX(3px); }
.n-date {
  flex: none; display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 64px;
  border-right: 1px dashed var(--line-strong); padding-right: 20px;
  color: var(--brand); font-size: var(--fs-xs); line-height: 1.2;
}
.n-date strong { font: 650 26px/1.2 var(--font-display); font-variant-numeric: tabular-nums; }
.notice-cover { flex: none; width: 104px; height: 72px; border-radius: 12px; object-fit: cover; }
.notice-cover[hidden] { display: none; }
.notice-main { flex: 1; min-width: 0; }
.n-title { font-size: 17px; font-weight: 650; line-height: 1.55; margin: 0 0 6px; overflow-wrap: anywhere; }
.n-meta { font-size: var(--fs-xs); color: var(--ink-3); }
.n-view { flex: none; font-size: 17px; color: var(--ink-3); transition: transform .18s; }
.list-page :deep(.el-pagination) { justify-content: center; flex-wrap: wrap; margin-bottom: 16px; }
.list-page :deep(.btn-prev), .list-page :deep(.btn-next), .list-page :deep(.el-pager li) { min-width: min(9vw, var(--ui-touch)); min-height: var(--ui-touch); }
@media (max-width: 640px) {
  .notice-heading { margin-bottom: 16px; }
  .list-page { padding: 0 13px; }
  .notice-card { gap: 12px; padding-block: 16px; }
  .n-date { display: none; }
  .notice-cover { width: 68px; height: 60px; border-radius: 9px; }
  .n-title { font-size: var(--fs-body); margin-bottom: 4px; }
  .n-view { font-size: 14px; }
}
</style>
