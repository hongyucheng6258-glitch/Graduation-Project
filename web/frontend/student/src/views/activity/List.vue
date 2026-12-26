<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="activity-page">
    <WtFeature image="/images/generated-activity-campus.webp" title="校园活动"
      description="发现喜欢的活动，和同学一起出发。">
      <button type="button" class="btn primary" @click="goPublish">＋ 发布活动</button>
      <RouterLink class="btn" to="/activity/my-signup">我的报名</RouterLink>
    </WtFeature>

    <!-- 工具栏 -->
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
    <div v-if="!loadError && (loading || list.length)" class="grid photo-feed activity-grid" v-loading="loading">
      <RouterLink
        v-for="a in list"
        :key="a.id"
        class="event-card photo-feed__link"
        :to="{ name: 'ActivityDetail', params: { id: a.id } }"
      >
        <div class="content-photo event-cover">
          <img v-if="firstContentImage(a)" :src="firstContentImage(a)" alt="" class="content-photo__image" loading="lazy"
            @error="onImageError($event, 'activity')" />
          <WtEventArt v-else :item="a" aria-hidden="true" />
          <span class="event-status content-photo__badge" :class="{ open: statusText(a) === '报名中' }">
            {{ statusText(a) }}
          </span>
        </div>
        <div class="item-body">
          <h3 :title="a.title">{{ a.title }}</h3>
          <div class="event-details">
            <div class="item-meta event-date">
              <el-icon aria-hidden="true"><Calendar /></el-icon>
              <time v-if="a.startTime" :datetime="a.startTime">{{ formatEventTime(a.startTime) }}</time>
              <span v-else>时间待定</span>
            </div>
            <div class="item-meta">
              <el-icon aria-hidden="true"><Location /></el-icon>
              <span :title="a.location">{{ a.location || '地点待定' }}</span>
            </div>
          </div>
          <footer class="event-footer">
            <div class="event-tags">
              <span class="event-category" :title="a.category">{{ a.category || '校园活动' }}</span>
              <span class="event-count"><strong>{{ a.memberCount || 0 }}{{ a.maxMembers ? ' / ' + a.maxMembers : '' }}</strong> 人报名</span>
            </div>
            <p v-if="a.signupDeadline" class="deadline">
              <span>截止</span>
              <time :datetime="a.signupDeadline">{{ formatEventTime(a.signupDeadline, false) }}</time>
            </p>
          </footer>
        </div>
      </RouterLink>
    </div>
    <EmptyBox v-if="!loadError && !loading && !list.length" :description="scope === 'past' ? '还没有往期活动' : (keyword || category ? '没有找到符合条件的活动' : '还没有进行中的活动')">
      <button v-if="scope === 'current'" type="button" class="btn" @click="switchScope('past')">查看往期活动</button>
    </EmptyBox>
    <el-pagination
      v-model:current-page="pageNum"
      :total="total"
      :page-size="12"
      layout="prev, pager, next"
      hide-on-single-page
      @current-change="load"
      class="page-bar"
    />
    <!-- AI 智能推荐（保留现有功能） -->
    <div class="rec-block">
      <div class="rec-head">
        <b>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/></svg>
          AI 智能推荐
        </b>
        <span>基于你的报名偏好，为你挑选最合适的活动</span>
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
  </div>
</template>

<script setup>
import WtFeature from '../../components/wt/WtFeature.vue'
import { useListState } from '../../utils/list-state'
import { ref, watch } from 'vue'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { useRoute, useRouter } from 'vue-router'
import { Calendar, Location } from '@element-plus/icons-vue'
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
const scope = ref('current')
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
let loadSequence = 0
const restoredListState = useListState('activity', { pageNum, keyword, category, scope })
const recList = ref([])
const recLoading = ref(false)

/** AI 智能推荐 */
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

async function load() {
  const sequence = ++loadSequence
  loading.value = true
  loadError.value = ''
  try {
    const res = await listActivity({ keyword: keyword.value || undefined, category: category.value || undefined, scope: scope.value, pageNum: pageNum.value, pageSize: 12 })
    if (sequence !== loadSequence) return
    list.value = res.list
    total.value = res.total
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
.activity-page { min-width: 0; container-type: inline-size; }
.scope-tabs { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 3px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); }
.scope-tab {
  min-height: var(--ui-control, 40px); padding: 5px 14px; border: 0; border-radius: var(--r-xs);
  background: transparent; color: var(--ink-3); font: inherit; font-size: var(--fs-sm); cursor: pointer;
  transition: background .2s, color .2s;
}
.scope-tab:hover { color: var(--ink); }
.scope-tab.active { background: var(--surface); color: var(--brand-strong); font-weight: 650; box-shadow: var(--shadow-sm); }
.result-heading { display: flex; gap: var(--s-3); justify-content: space-between; align-items: center; margin: 18px 0 var(--s-3); }
.result-heading span { color: var(--ink-3); font-size: var(--fs-xs); }
.activity-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s-4); }
.activity-grid .event-cover { aspect-ratio: 16 / 9; border-radius: 0; }
.event-card {
  display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--line); border-radius: var(--r-md);
  background: var(--surface); box-shadow: var(--shadow-sm); transition: border-color .18s, box-shadow .18s;
}
.event-card:hover { border-color: var(--brand-line); box-shadow: var(--shadow-md); }
.item-body { display: flex; flex: 1; flex-direction: column; gap: 9px; min-width: 0; padding: 14px 16px; }
.item-body h3 {
  overflow-wrap: anywhere; margin: 0; color: var(--ink); font-size: var(--fs-h3); font-weight: 650; line-height: 1.4;
}
.event-card:hover h3 { color: var(--brand-strong); }
.event-details { display: grid; gap: 5px; }
.item-meta { display: flex; align-items: flex-start; gap: 7px; min-width: 0; color: var(--ink-2); font-size: var(--fs-xs); line-height: 1.5; }
.item-meta .el-icon { flex: none; color: var(--ink-3); font-size: 15px; margin-top: 3px; }
.item-meta :is(span, time) { min-width: 0; overflow-wrap: anywhere; }
.event-date { color: var(--campus-leaf, var(--brand-strong)); font-weight: 600; }
.event-date .el-icon { color: inherit; }
.event-status { padding: 4px 10px; border-radius: var(--r-pill); color: var(--ink-2); background: var(--surface); font-size: var(--fs-xs); font-weight: 650; }
.event-status.open { background: var(--success-soft); color: var(--success); }
.event-footer { margin-top: auto; padding-top: 9px; border-top: 1px solid var(--line); }
.event-tags { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 5px 8px; }
.event-category { min-width: 0; padding: 2px 8px; border-radius: var(--r-pill); background: var(--campus-warm, var(--surface-2)); color: var(--ink-2); font-size: var(--fs-xs); overflow-wrap: anywhere; }
.event-count, .deadline { color: var(--ink-3); font-size: var(--fs-xs); font-variant-numeric: tabular-nums; }
.event-count strong { color: var(--ink); }
.deadline { display: flex; flex-wrap: wrap; gap: 2px 5px; margin: 6px 0 0; line-height: 1.45; }
.event-cover :deep(.event-art) { position: absolute; inset: 0; width: 100%; height: 100%; aspect-ratio: auto; }
.event-cover :deep(.event-art-copy) { display: none; }
.event-cover :deep(.event-graphic) { inset: 50% auto auto 50%; width: 72%; height: 72%; translate: -50% -50%; }
:root[data-theme="dark"] .event-cover > img { filter: brightness(.88) contrast(1.04) saturate(.95); }
.page-bar { justify-content: center; margin-top: 13px; }

.rec-block { margin: 22px 0; padding: var(--s-4); border: 1px solid var(--brand-line); border-radius: var(--r-md); background: linear-gradient(115deg, var(--campus-leaf-soft, var(--surface-2)), var(--surface) 74%); }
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

@container (max-width: 900px) {
  .activity-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rec-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 640px) {
  .scope-tab { min-height: var(--ui-touch, 44px); }
  .result-heading { margin-top: 14px; }
  .activity-grid { gap: var(--s-3); }
  .item-body { gap: 8px; padding: 12px; }
  .item-body h3 { font-size: 16px; }
  .rec-grid { grid-template-columns: minmax(0, 1fr); }
  .rec-head .el-button { margin-inline-start: 0; }
}
@container (max-width: 480px) {
  .activity-grid { grid-template-columns: minmax(0, 1fr); }
  .event-card { display: grid; grid-template-columns: minmax(0, 36%) minmax(0, 1fr); }
  .activity-grid .event-cover { aspect-ratio: auto; min-height: 144px; align-self: stretch; }
  .event-status { top: 7px; left: 7px; padding: 3px 7px; }
  .item-body { padding: 11px 12px; }
}
@container (max-width: 300px) {
  .event-card { display: flex; }
  .activity-grid .event-cover { aspect-ratio: 16 / 9; min-height: 0; }
}
</style>
