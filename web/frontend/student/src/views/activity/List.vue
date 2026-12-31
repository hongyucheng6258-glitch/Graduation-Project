<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="channel-layout">
    <section class="activity-page collection" aria-label="校园活动">
      <header class="collection-head">
        <h1 class="campus-heading">校园活动</h1>
        <div class="collection-actions">
          <RouterLink class="btn" to="/campus-3d?layer=activity">活动地图</RouterLink>
          <RouterLink class="btn" to="/activity/my-signup">我的报名</RouterLink>
          <button type="button" class="btn primary" @click="goPublish"><el-icon aria-hidden="true"><Plus /></el-icon>发布活动</button>
        </div>
      </header>
      <div class="toolbar">
        <div class="chips" role="group" aria-label="活动分类">
          <button type="button" class="chip" :class="{ active: !category }" :aria-pressed="!category" @click="selectCategory('')">全部</button>
          <button v-for="c in categories" :key="c" type="button" class="chip" :class="{ active: category === c }"
            :aria-pressed="category === c" @click="selectCategory(c)">{{ c }}</button>
        </div>
        <el-input v-model="keyword" class="activity-search" placeholder="搜索活动…" aria-label="搜索活动" clearable @keyup.enter="search" @clear="search">
          <template #append><el-button @click="search">搜索</el-button></template>
        </el-input>
      </div>
      <div class="result-heading">
        <div class="scope-tabs" role="tablist" aria-label="活动范围">
          <button type="button" role="tab" class="scope-tab" :class="{ active: scope === 'current' }" :aria-selected="scope === 'current'" @click="switchScope('current')">进行中</button>
          <button type="button" role="tab" class="scope-tab" :class="{ active: scope === 'past' }" :aria-selected="scope === 'past'" @click="switchScope('past')">往期回顾</button>
        </div>
        <span v-if="!loading && !loadError" role="status">{{ total }} 场活动</span>
      </div>
      <EmptyBox v-if="!loadError && !loading && !list.length"
        :class="{ 'archive-note': archive.length }"
        :description="scope === 'past' ? '还没有往期活动' : (keyword || category ? '没有找到符合条件的活动' : '还没有进行中的活动')">
        <button v-if="scope === 'current'" type="button" class="btn" @click="switchScope('past')">查看往期活动</button>
      </EmptyBox>
      <h2 v-if="archive.length" class="archive-header">往期回顾</h2>
      <div v-if="!loadError && (loading || list.length || archive.length)" class="grid photo-feed activity-grid" v-loading="loading">
        <RouterLink
          v-for="a in (archive.length ? archive : list)"
          :key="a.id"
          class="event-card photo-feed__link"
          :to="{ name: 'ActivityDetail', params: { id: a.id } }"
        >
          <div class="content-photo event-cover">
            <img v-if="firstContentImage(a)" :src="firstContentImage(a)" alt="" class="content-photo__image" loading="lazy"
              @error="onImageError($event, 'activity')" />
            <WtEventArt v-else :item="a" aria-hidden="true" />
            <span v-if="a.category" class="event-category">{{ a.category }}</span>
            <span class="event-status content-photo__badge" :class="{ open: statusText(a) === '报名中' }">
              {{ statusText(a) }}
            </span>
          </div>
          <div class="item-body">
            <h3 :title="a.title">{{ a.title }}</h3>
            <div class="item-meta">
              <el-icon aria-hidden="true"><Calendar /></el-icon>
              <time v-if="a.startTime" :datetime="a.startTime">{{ formatEventTime(a.startTime) }}</time>
              <span v-else>时间待定</span>
            </div>
            <div class="item-meta">
              <el-icon aria-hidden="true"><Location /></el-icon>
              <span :title="a.location">{{ a.location || '地点待定' }}</span>
            </div>
            <div v-if="a.signupDeadline && scope === 'current' && !archive.length" class="item-meta deadline">
              <time :datetime="a.signupDeadline">{{ formatEventTime(a.signupDeadline, false) }} 截止</time>
            </div>
            <footer class="byline">
              <img :src="campusAvatar(a.publisherAvatar, a.publisherNickname)" alt="" loading="lazy" />
              <span :title="a.publisherNickname">{{ a.publisherNickname || '校园同学' }}</span>
              <span class="headcount">{{ a.memberCount || 0 }}{{ a.maxMembers ? ' / ' + a.maxMembers : '' }} 人报名</span>
            </footer>
          </div>
        </RouterLink>
      </div>
      <el-pagination
        v-model:current-page="pageNum"
        :total="total"
        :page-size="12"
        layout="prev, pager, next" :pager-count="5"
        hide-on-single-page
        @current-change="load"
        class="page-bar"
      />
      <!-- AI 活动推荐（保留现有功能） -->
      <div class="rec-block">
        <div class="rec-head">
          <b>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/></svg>
            AI 活动推荐
          </b>
          <span>根据你的报名记录，看看还可以参加什么。</span>
          <el-button size="small" type="primary" plain :loading="recLoading" @click="loadRecommend">
            {{ recList.length ? '重新推荐' : '给我推荐' }}
          </el-button>
        </div>
        <div v-if="recList.length" class="rec-grid">
          <RouterLink v-for="r in recList" :key="r.id" class="rec-card" :to="`/activity/detail/${r.id}`">
            <div class="rec-card__top">
              <b>{{ r.title }}</b>
              <span class="rec-cat">{{ r.category }}</span>
            </div>
            <p class="rec-reason">{{ r.reason }}</p>
            <div class="rec-meta">
              <time v-if="r.startTime" :datetime="r.startTime">{{ formatEventTime(r.startTime) }}</time>
              <span>{{ r.location || '地点待定' }}</span>
              <span>{{ r.memberCount }} 人已报名</span>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>
    <div class="channel-agenda"><CampusAgenda /></div>
    <div class="channel-rail"><CampusRail /></div>
  </div>
</template>

<script setup>
import CampusAgenda from '../../components/CampusAgenda.vue'
import CampusRail from '../../components/CampusRail.vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { useListState } from '../../utils/list-state'
import { scheduleTransition } from '../../../../shared/activity-time.mjs'
import { ref, watch } from 'vue'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { useRoute, useRouter } from 'vue-router'
import { Calendar, Location, Plus } from '@element-plus/icons-vue'
import EmptyBox from '../../components/EmptyBox.vue'
import WtEventArt from '../../components/wt/WtEventArt.vue'
import { firstContentImage, onImageError } from '../../utils/content-assets.mjs'
import { listActivity, recommendActivity } from '../../api/activity'
import { useUserStore } from '../../store/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const categories = ['学习交流', '体育运动', '文艺娱乐', '志愿服务', '竞赛组队', '其他']
const keyword = ref('')
const category = ref('')
const list = ref([])
const archive = ref([])
const scope = ref('current')
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
let loadSequence = 0
const restoredListState = useListState('activity', { pageNum, keyword, category, scope })
const recList = ref([])
const recLoading = ref(false)

/** AI 活动推荐 */
async function loadRecommend() {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  recLoading.value = true
  try {
    const res = await recommendActivity()
    recList.value = Array.isArray(res) ? res : (res.list || [])
    if (!recList.value.length) ElMessage.info('暂时没有合适的推荐，稍后再来试试')
  } catch (e) {
    ElMessage.error(e.message || '推荐失败，请稍后重试')
  } finally {
    recLoading.value = false
  }
}

const STATUS_TEXT = ['报名中', '已满', '已结束', '已下架']
function statusText(a) {
  return a.displayStatusText || STATUS_TEXT[a.status] || '报名中'
}

function formatEventTime(value, withWeekday = true) {
  return dayjs(value).locale('zh-cn').format(withWeekday ? 'M月D日 ddd · HH:mm' : 'M月D日 HH:mm')
}

function selectCategory(c) {
  category.value = c
  search()
}

function search() {
  pageNum.value = 1
  load()
}

/** 进行中 / 往期回顾切换 */
function switchScope(next) {
  if (scope.value === next) return
  router.replace({ query: {
    ...route.query,
    scope: next === 'past' ? 'past' : undefined,
    q: keyword.value || undefined
  } })
}

watch(list, (items, _, cleanup) => {
  cleanup(scheduleTransition(items, load))
})

async function load() {
  const sequence = ++loadSequence
  archive.value = []
  loading.value = true
  loadError.value = ''
  try {
    const res = await listActivity({ keyword: keyword.value || undefined, category: category.value || undefined, scope: scope.value, pageNum: pageNum.value, pageSize: 12 })
    if (sequence !== loadSequence) return
    list.value = res.list
    total.value = res.total
    // Preserve the current scope and its explicit empty state. Only add an
    // archive preview when the unfiltered first page has no open events.
    if (scope.value === 'current' && !keyword.value && !category.value && pageNum.value === 1 && !res.total && !res.list.length) {
      const past = await listActivity({ scope: 'past', pageNum: 1, pageSize: 3 }).catch(() => null)
      if (sequence === loadSequence) archive.value = past?.list?.slice(0, 3) || []
    }
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

function goPublish() {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  router.push('/activity/publish')
}

let initialSearchWatch = true
watch(
  [() => route.query.q, () => route.query.scope],
  ([q, requestedScope]) => {
    if (!initialSearchWatch || !restoredListState) {
      scope.value = requestedScope === 'past' ? 'past' : 'current'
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
.scope-tabs, .result-heading { display: flex; align-items: center; }
.scope-tabs { gap: 3px; background: var(--surface-2); border-radius: var(--r-pill); padding: 3px; }
.scope-tab {
  min-height: 35px; padding: 5px 16px;
  border: none; border-radius: var(--r-pill); background: transparent;
  color: var(--ink-3); font-size: var(--fs-sm); cursor: pointer;
}
.scope-tab:hover { color: var(--brand); }
.scope-tab.active { background: var(--surface); color: var(--brand); font-weight: 650; box-shadow: var(--shadow-sm); }
.result-heading { justify-content: space-between; gap: 10px; margin-bottom: 20px; }
.result-heading span { color: var(--ink-3); font-size: var(--fs-xs); }
.collection :deep(.archive-note) {
  display: flex; flex-wrap: wrap; justify-content: center; align-items: center;
  padding: 16px; border: none; background: var(--brand-soft); color: var(--brand-strong);
}
.archive-note :deep(svg) { width: 64px; }
.archive-header { font-size: 19px; margin: 24px 0 15px; }
.event-card { display: flex; flex-direction: column; border-radius: 14px; }
.event-cover { aspect-ratio: 1.47; border-radius: 14px; }
.event-cover > img { transition: transform .36s; }
.event-card:hover .event-cover > img { transform: scale(1.045); }
.event-cover :deep(.event-art) { position: absolute; inset: 0; width: 100%; height: 100%; aspect-ratio: auto; }
.event-status, .event-category { font-size: 12px; font-weight: 600; border-radius: 6px; padding: 3px 8px; }
.event-status { background: #ffffffef; color: #1b2822; }
.event-status.open { color: #075738; }
.event-category {
  position: absolute; bottom: 9px; right: 9px; background: #13291da6; color: white;
  max-width: calc(100% - 18px); text-overflow: ellipsis; white-space: nowrap; overflow: hidden;
}
.item-body { display: flex; flex: 1; flex-direction: column; gap: 5px; min-width: 0; padding-top: 12px; }
.item-body h3 { font-size: 17px; line-height: 1.45; font-weight: 650; overflow-wrap: anywhere; text-wrap: balance; }
.item-meta { display: flex; align-items: baseline; gap: 6px; font-size: 13px; color: var(--ink-3); overflow-wrap: anywhere; }
.item-meta .el-icon { flex: none; align-self: start; margin-top: 3px; font-size: 15px; }
.deadline { color: var(--campus-clay); }
.byline { margin-top: auto; padding-top: 6px; }
.headcount { font-variant-numeric: tabular-nums; }
.rec-block { margin-top: 30px; padding: 18px 22px; border-radius: var(--r-md); background: var(--campus-warm); }
.rec-head { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; }
.rec-head b { display: inline-flex; align-items: center; gap: 6px; color: var(--brand-strong); font-size: var(--fs-body); }
.rec-head b svg { width: 16px; height: 16px; }
.rec-head span { font-size: var(--fs-xs); color: var(--ink-2); }
.rec-head .el-button { margin-inline-start: auto; min-height: var(--ui-touch, 44px); }
.rec-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s-3); margin-top: var(--s-3); }
.rec-card { display: block; min-width: 0; padding: var(--s-3); border: 1px solid var(--line); border-radius: var(--r-sm); color: var(--ink); background: var(--surface); text-decoration: none; overflow-wrap: anywhere; }
.rec-card:hover { border-color: var(--brand-line); box-shadow: var(--shadow-sm); }
.rec-card:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }
.rec-card__top, .rec-meta { display: flex; flex-wrap: wrap; gap: 5px 8px; align-items: center; }
.rec-card__top b { font-size: var(--fs-sm); }
.rec-cat, .rec-meta { color: var(--ink-3); font-size: var(--fs-xs); }
.rec-reason { margin: 6px 0; font-size: var(--fs-sm); color: var(--ink-2); line-height: 1.6; }

@container (max-width: 740px) {
  .rec-grid { grid-template-columns: minmax(0, 1fr); }
  .rec-head .el-button { margin-inline-start: 0; }
}
@container (max-width: 510px) {
  .scope-tab { min-height: 38px; padding: 5px 13px; font-size: 13px; }
  .event-status, .event-category { font-size: 11px; padding: 2px 6px; }
  .event-status { top: 7px; left: 7px; }
  .event-category { right: 7px; bottom: 7px; }
  .event-cover { aspect-ratio: 1.2; border-radius: 12px; }
  .item-body { padding-top: 9px; }
  .item-body h3 { font-size: 15px; }
  .item-meta { font-size: 12px; gap: 3px; }
  .item-meta .el-icon { font-size: 13px; }
  .headcount { font-size: 11px; }
  .collection :deep(.archive-note) { gap: 7px; font-size: 13px; padding: 12px 6px; }
  .archive-note :deep(svg) { width: 48px; }
  .archive-note .btn { padding: 0 9px; }
  .rec-block { padding: 15px; }
}
@container (max-width: 355px) {
  .byline { flex-wrap: wrap; }
  .byline > .headcount { width: 100%; }
  .archive-note :deep(svg) { display: none; }
}
</style>
