<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="channel-layout">
    <section class="lf-list collection" aria-label="失物招领">
      <header class="collection-head">
        <h1 class="campus-heading">失物招领</h1>
        <div class="collection-actions">
          <RouterLink class="btn" to="/campus-3d?layer=lost">失物地图</RouterLink>
          <button type="button" class="btn primary" @click="goPublish"><el-icon aria-hidden="true"><Plus /></el-icon>登记信息</button>
        </div>
      </header>
      <div class="toolbar">
        <div class="chips" role="group" aria-label="信息类型">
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
              <div class="summary-title">
                <span class="badge-tag" :class="lf.type === 0 ? 'tag-seeking' : 'tag-found'">{{ lf.type === 0 ? '寻物' : '拾到' }}</span>
                <strong>{{ lf.title }}</strong>
              </div>
              <div class="card-footer">
                <span><el-icon aria-hidden="true"><Location /></el-icon>{{ lf.location || '未知地点' }}</span>
                <span v-if="lf.happenTime || lf.createTime"><el-icon aria-hidden="true"><Clock /></el-icon>{{ fromNow(lf.happenTime || lf.createTime) }}</span>
              </div>
            </div>
            <span class="lost-action">{{ lf.type === 0 ? '查看线索' : '查看认领' }} <span aria-hidden="true">›</span></span>
          </RouterLink>
        </li>
      </ul>
      <EmptyBox v-if="!loadError && !loading && !list.length" description="暂无信息" />
      <el-pagination v-model:current-page="pageNum" :total="total" :page-size="12"
                     layout="prev, pager, next" :pager-count="5" @current-change="load" />
    </section>
    <div class="channel-agenda"><CampusAgenda /></div>
    <div class="channel-rail"><CampusRail /></div>
  </div>
</template>

<script setup>
import { useListState } from '../../utils/list-state'
import { ref, watch } from 'vue'
import CampusAgenda from '../../components/CampusAgenda.vue'
import CampusRail from '../../components/CampusRail.vue'
import { Plus, Location, Clock } from '@element-plus/icons-vue'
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
.lost-results { padding-inline: clamp(14px, 2vw, 24px); background: var(--surface); border-radius: var(--r-lg); border: 1px solid var(--line); }
.lost-results:empty { display: none; }
.lost-results li + li { border-top: 1px dashed var(--line-strong); }
.lost-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 18px; padding: 18px 0; }
.lost-row:is(:hover,:focus-visible) strong { color: var(--brand); }
.lost-thumb { width: 96px; height: 82px; border-radius: 13px; object-fit: cover; background: var(--surface-2); }
:root[data-theme="dark"] .lost-thumb { filter: brightness(.88) contrast(1.04) saturate(.95); }
.lost-summary { min-width: 0; overflow-wrap: anywhere; }
.summary-title { display: flex; align-items: baseline; gap: 9px; }
.summary-title strong { font-size: 17px; line-height: 1.5; }
.lost-action { display: flex; align-items: center; gap: 6px; font-size: var(--fs-sm); font-weight: 600; color: var(--brand); white-space: nowrap; }
.lost-action span { font-size: 20px; line-height: 1; }
.badge-tag { padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.tag-seeking { background: var(--campus-clay-soft); color: var(--campus-clay); }
.tag-found { background: var(--brand-soft); color: var(--brand-strong); }
.card-footer { display: flex; gap: 5px 18px; flex-wrap: wrap; align-items: center; margin-top: 9px; font-size: var(--fs-xs); color: var(--ink-3); }
.card-footer span { display: inline-flex; align-items: center; gap: 5px; }
.card-footer .el-icon { flex: none; }
@container (max-width: 620px) {
  .lost-row { grid-template-columns: 76px minmax(0, 1fr); gap: 4px 12px; padding: 14px 0; }
  .lost-thumb { width: 76px; height: 76px; grid-row: 1 / span 2; }
  .summary-title { display: block; }
  .badge-tag { margin-right: 5px; vertical-align: 1px; }
  .summary-title strong { font-size: 15px; }
  .card-footer { margin-top: 6px; gap: 3px 10px; font-size: 12px; }
  .lost-action { grid-column: 2; justify-content: flex-end; font-size: 12px; }
}
</style>
