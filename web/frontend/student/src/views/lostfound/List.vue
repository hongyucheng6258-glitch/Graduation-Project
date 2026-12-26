<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <WtFeature image="/images/generated-lost-found.webp" title="失物招领"
    description="登记遗失或拾到的物品，匹配校园里的线索。">
    <button class="btn primary" type="button" @click="goPublish">＋ 登记信息</button>
  </WtFeature>

  <div class="lf-list">
    <div class="toolbar">
      <div class="chips">
        <button type="button" class="chip" :aria-pressed="type === undefined" @click="selectType(undefined)">全部</button>
        <button type="button" class="chip" :aria-pressed="type === 0" @click="selectType(0)">我要寻物</button>
        <button type="button" class="chip" :aria-pressed="type === 1" @click="selectType(1)">我拾到物品</button>
      </div>
      <el-input v-model="keyword" class="lost-search" placeholder="搜索物品或地点…" aria-label="搜索失物招领" clearable @keyup.enter="search" @clear="search">
        <template #append><el-button @click="search">搜索</el-button></template>
      </el-input>
    </div>

    <ul class="lost-results" v-loading="loading" aria-label="失物招领信息">
      <li v-for="lf in list" :key="lf.id">
        <RouterLink class="lost-row" :to="`/lostfound/detail/${lf.id}`">
          <img class="lost-thumb" :src="firstContentImage(lf, 'lost')" alt="" loading="lazy"
            @error="onImageError($event, 'lost')" />
          <div class="lost-summary">
            <strong>{{ lf.title }}</strong>
            <div class="card-footer">
              <span class="badge-tag" :class="lf.type === 0 ? 'tag-seeking' : 'tag-found'">{{ lf.type === 0 ? '寻物' : '拾到' }}</span>
              <span>{{ lf.location || '未知地点' }}</span>
              <span v-if="lf.happenTime || lf.createTime">{{ fromNow(lf.happenTime || lf.createTime) }}</span>
            </div>
          </div>
          <span class="lost-action">{{ lf.type === 0 ? '查看线索' : '查看认领' }} <span aria-hidden="true">›</span></span>
        </RouterLink>
      </li>
    </ul>
    <EmptyBox v-if="!loadError && !loading && !list.length" description="暂无信息" />
    <el-pagination v-model:current-page="pageNum" :total="total" :page-size="12"
                   layout="prev, pager, next" @current-change="load" />
  </div>
</template>

<script setup>
import { useListState } from '../../utils/list-state'
import { ref, watch } from 'vue'
import WtFeature from '../../components/wt/WtFeature.vue'
import { useRoute, useRouter } from 'vue-router'
import EmptyBox from '../../components/EmptyBox.vue'
import { listLostFound } from '../../api/lostfound'
import { useUserStore } from '../../store/user'
import { fromNow } from '../../utils/date'
import { firstContentImage, onImageError } from '../../utils/content-assets.mjs'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const type = ref(undefined)
const keyword = ref('')
const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
const restoredListState = useListState('lostfound', { pageNum, keyword, type })

function selectType(t) {
  type.value = t
  search()
}

function search() {
  pageNum.value = 1
  load()
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await listLostFound({ type: type.value, keyword: keyword.value || undefined, pageNum: pageNum.value, pageSize: 12 })
    list.value = res.list
    total.value = res.total
  } catch (error) {
    loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    loading.value = false
  }
}

function goPublish() {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  router.push('/lostfound/publish')
}

let initialSearchWatch = true
watch(
  () => route.query.q,
  (q) => {
    if (!initialSearchWatch || !restoredListState) {
      keyword.value = String(q || '')
      pageNum.value = 1
    }
    initialSearchWatch = false
    load()
  },
  { immediate: true }
)
</script>

<style scoped src="../../styles/collection.css"></style>
<style scoped>
.lf-list { min-width: 0; }
.lost-results {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
.lost-results:empty { display: none; }
.lost-results li:first-child { border-radius: var(--r-md) var(--r-md) 0 0; }
.lost-results li:last-child { border-radius: 0 0 var(--r-md) var(--r-md); }
.lost-results li:only-child { border-radius: var(--r-md); }
.lost-results li + li { border-top: 1px solid var(--line); }
.lost-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 14px 16px; border-radius: inherit; color: var(--ink); }
.lost-row:hover, .lost-row:focus-visible { background: var(--surface-2); }
.lost-row:focus-visible { outline-offset: -3px; }
.lost-thumb { width: 78px; height: 78px; border-radius: var(--r-md); object-fit: cover; background: var(--surface-2); }
:root[data-theme="dark"] .lost-thumb { filter: brightness(.88) contrast(1.04) saturate(.95); }
.lost-summary { min-width: 0; overflow-wrap: anywhere; }
.lost-summary strong { display: block; margin-bottom: 8px; font-size: var(--fs-body); line-height: 1.5; }
.lost-action { display: inline-flex; align-items: center; justify-content: flex-end; gap: 6px; font-size: var(--fs-xs); font-weight: 600; color: var(--brand-strong); white-space: nowrap; }
.lost-action span { font-size: 20px; line-height: 1; }
.badge-tag { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: var(--r-pill); font-size: var(--fs-xs); font-weight: 600; }
.tag-seeking { background: var(--brand-soft); color: var(--brand-strong); }
.tag-found { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
.card-footer { display: flex; gap: 6px 10px; flex-wrap: wrap; align-items: center; font-size: var(--fs-xs); line-height: 1.45; color: var(--ink-3); }
.lf-list :deep(.el-pagination) { margin-top: var(--s-4); flex-wrap: wrap; }
@media (max-width: 640px) {
  .lost-row { grid-template-columns: 68px minmax(0, 1fr); gap: 6px 10px; padding: 10px; }
  .lost-thumb { width: 68px; height: 68px; grid-row: 1 / span 2; }
  .lost-summary strong { margin-bottom: 5px; }
  .lost-action { grid-column: 2; justify-content: flex-end; }
}
</style>
