<template>
  <div class="portal">
    <WtHero :items="features" :loading="loadingActivities" :archive="archive" />
    <CampusAgenda @loaded="suggestions = $event" />
    <section class="feed" aria-label="校园新鲜事">
      <header class="feed-head">
        <h2 class="campus-heading">校园新鲜事</h2>
        <div class="feed-tabs" role="group" aria-label="内容排序">
          <button v-for="name in ['推荐','最新','好友']" :key="name" type="button"
            :aria-pressed="tab === name" @click="switchTab(name)">{{ name }}</button>
        </div>
        <el-dropdown trigger="click" @command="setChannel">
          <button class="channel" :class="{ filtered: channel }" type="button" aria-label="筛选内容">
            <CampusIcon name="filter" :size="17" /><span>{{ channel || '筛选' }}</span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item v-for="name in ['',...Object.keys(types)]" :key="name"
                :command="name || '全部'" :disabled="name === channel">{{ name || '全部' }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </header>
      <div v-if="channel" class="subnav" role="group" aria-label="首页活动筛选">
        <b>{{ channel }}</b>
        <template v-if="channel === '校园活动'">
          <button v-for="filter in filters" :key="filter.label" type="button" :aria-pressed="activeFilter === filter"
            @click="activeFilter = filter">{{ filter.label }}</button>
        </template>
        <button type="button" class="text-btn" @click="setChannel('全部')">清除筛选</button>
      </div>
      <div v-if="activityError || aggregateError || feedError" class="load-error" role="alert">
        <button v-if="activityError" class="text-btn" @click="loadActivities">活动加载失败，重试</button>
        <button v-if="aggregateError" class="text-btn" @click="loadAggregate">重新加载闲置与失物</button>
        <button v-if="feedError" class="text-btn" @click="loadPosts">重新加载动态</button>
      </div>
      <div v-if="tabError" class="load-error">加载失败 <button class="text-btn" @click="switchTab(tab)">重试</button></div>
      <div v-else-if="tabBusy || (!visible.length && (loadingActivities || aggregateLoading || feedLoading))"
        class="grid" aria-busy="true" aria-label="加载校园内容">
        <div v-for="n in 3" :key="n" class="pic skeleton-block"></div>
      </div>
      <div class="grid" v-else-if="visible.length">
        <article v-for="{ type, item, title, link, label, image, author, caption } in visible" :key="type + item.id" class="story">
          <RouterLink :to="link" class="story-main" :title="title">
            <div class="pic">
              <img v-if="image && !failed.has(image)" :src="image" alt="" loading="lazy" @error="failed.add(image)" />
              <WtEventArt v-else-if="type === 'activity'" :item="item" aria-hidden="true" />
              <div v-else class="no-photo"><CampusIcon :name="types[label].icon" :size="40" /><span>{{ item.category || label }}</span></div>
              <span class="tag">{{ type === 'lost' ? (item.type === 0 ? '寻物启事' : '失物招领') : label }}</span>
            </div>
            <h3>{{ title }}</h3>
            <p v-if="caption" class="caption">{{ caption }}</p>
          </RouterLink>
          <div class="byline">
            <RouterLink v-if="author && item.userId" class="author" :to="'/user/' + item.userId">
              <WtAvatar :size="24" :name="author" :src="item.avatar || item.publisherAvatar" /><span>{{ author }}</span>
            </RouterLink>
            <RouterLink v-else :to="link" class="summary">
              <CampusIcon :name="types[label].icon" :size="16" />
              <span>{{ type === 'idle' ? idleStatuses[item.status] || '查看闲置' : type === 'lost' ? (item.type === 0 ? '我有线索' : '申请认领') : (item.category || label) }}</span>
            </RouterLink>
            <span v-if="type === 'activity' && item.memberCount != null" class="members">{{ item.memberCount }} 人同行</span>
            <button v-if="type === 'activity'" type="button" class="react save-button" :aria-label="'收藏 ' + item.title"
              :aria-pressed="!!saved[item.id]" :disabled="saving.has(item.id)" @click="toggleFavorite(item)">
              <CampusIcon name="bookmark" :filled="saved[item.id]" />
              <span>{{ saved[item.id] ? '已收藏' : '收藏' }}</span>
            </button>
            <button v-else-if="type === 'post'" type="button" class="react like" :aria-label="item.liked ? '取消点赞' : '点赞'"
              :aria-pressed="!!item.liked" :disabled="liking.has(item.id)" @click="toggleLike(item)">
              <CampusIcon name="heart" :filled="!!item.liked" />{{ item.likeCount || 0 }}
            </button>
            <RouterLink v-else :to="link" class="more-link" :aria-label="'查看' + title"><CampusIcon name="arrow" /></RouterLink>
          </div>
        </article>
      </div>
      <EmptyBox v-else-if="!activityError && !aggregateError && !feedError" :description="tab === '好友' ? '最近的动态中还没有好友发布的内容' : '暂时没有相关内容'">
        <RouterLink v-if="tab === '好友'" class="text-btn" to="/friends">查看好友</RouterLink>
        <button v-else-if="channel" class="text-btn" @click="setChannel('全部')">查看全部</button>
      </EmptyBox>
      <div v-if="tab === '好友'" class="feed-end">
        <el-pagination v-if="friendTotal > 8" :current-page="friendPage" :total="friendTotal" :page-size="8"
          :pager-count="5" layout="prev,pager,next" @current-change="page => switchTab('好友',page)" />
        <RouterLink class="text-btn" to="/friends">管理好友</RouterLink>
      </div>
      <div v-else class="feed-end">
        <RouterLink v-if="channel" class="btn" :to="channel === '校园活动' ? activityPath : types[channel].to">全部{{ channel }} <CampusIcon name="arrow" /></RouterLink>
        <RouterLink v-else class="btn" to="/social">更多校园动态 <CampusIcon name="arrow" /></RouterLink>
        <RouterLink v-if="!channel || channel === '校园活动'" class="text-btn" to="/activity/publish">发起新活动</RouterLink>
      </div>
    </section>
    <CampusRail>
      <section class="guide" id="ai-section">
        <header><h2>校园向导</h2><RouterLink to="/ai/chat">进入助手 <CampusIcon name="next" :size="15" /></RouterLink></header>
        <form @submit.prevent="ask">
          <input ref="questionInput" v-model.trim="question" maxlength="2000" placeholder="想了解什么？" aria-label="向 AI 学习助手提问" />
          <button type="submit" aria-label="发送问题" :disabled="!question"><CampusIcon name="arrow" /></button>
        </form>
        <div class="prompts"><button v-for="prompt in prompts" :key="prompt" type="button" @click="usePrompt(prompt)">{{ prompt }}</button></div>
        <RouterLink class="review" to="/ai/wrong"><CampusIcon name="book" />{{ wrongCount > 0 ? wrongCount + ' 道错题待复习' : '查看错题本' }}</RouterLink>
      </section>
    </CampusRail>
    <nav class="shortcuts" aria-label="校园服务快捷入口">
      <RouterLink v-for="item in entries" :key="item.to" :to="item.to"><CampusIcon :name="item.icon" />{{ item.title }}</RouterLink>
    </nav>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { listActivity } from '../../api/activity'
import { favorite, favoriteStatus, unfavorite } from '../../api/favorite'
import { homeAggregate } from '../../api/notice'
import { listPost, likePost, unlikePost } from '../../api/post'
import { listIdle } from '../../api/idle'
import request from '../../api/request'
import { wrongStats } from '../../api/wrong'
import { homeActivities } from './homeActivities.mjs'
import WtHero from '../../components/wt/WtHero.vue'
import WtAvatar from '../../components/wt/WtAvatar.vue'
import WtEventArt from '../../components/wt/WtEventArt.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import CampusRail from '../../components/CampusRail.vue'
import CampusAgenda from '../../components/CampusAgenda.vue'
import EmptyBox from '../../components/EmptyBox.vue'
import { useUserStore } from '../../store/user'
import { firstContentImage } from '../../utils/content-assets.mjs'
import { formatTime } from '../../utils/date'

const entries = [
  { title: '校园活动', to: '/activity', icon: 'calendar' },
  { title: '闲置互换', to: '/idle', icon: 'swap' },
  { title: '失物招领', to: '/lostfound', icon: 'search' },
  { title: '学习搭子', to: '/partner', icon: 'book' },
  { title: '互助问答', to: '/qa', icon: 'chat' },
  { title: 'AI 学习', to: '/ai/chat', icon: 'compass' }
]
const types = {
  校园动态: { type: 'post', to: '/social', icon: 'chat' },
  闲置互换: { type: 'idle', to: '/idle', icon: 'swap' },
  校园活动: { type: 'activity', to: '/activity', icon: 'calendar' },
  失物招领: { type: 'lost', to: '/lostfound', icon: 'search' }
}
const router = useRouter()
const userStore = useUserStore()
const filters = [
  { label: '全部', categories: [] },
  { label: '文化艺术', categories: ['文艺娱乐', '文化艺术'] },
  { label: '体育运动', categories: ['体育运动'] },
  { label: '学习交流', categories: ['学习交流'] }
]
const idleStatuses = ['可预约', '交接中', '已完成', '已下架']
const activeFilter = shallowRef(filters[0])
const activities = ref([])
const suggestions = ref([])
const features = ref([])
const archive = ref(false)
const activityPath = computed(() => archive.value ? '/activity?scope=past' : '/activity')
const idleItems = ref([])
const lostItems = ref([])
const wrongCount = ref(null)
const loadingActivities = ref(true)
const activityError = ref(false)
const aggregateLoading = ref(true)
const aggregateError = ref(false)
const saved = reactive({})
const saving = reactive(new Set())
const liking = reactive(new Set())
const failed = reactive(new Set())
const posts = ref([])
const feedLoading = ref(true)
const feedError = ref(false)
const channel = ref('')
const tab = ref('推荐')
const tabBusy = ref(false)
const tabError = ref(false)
const friendPosts = ref([])
const friendPage = ref(1)
const friendTotal = ref(0)
const latestIdle = ref(null)
const prompts = ['推荐本周活动', '查找学习搭子']
const question = ref('')
const questionInput = ref(null)
let activityRequest = 0
let tabRequest = 0

function makeStory(label, item) {
  const { type, to } = types[label]
  const title = type === 'post' ? item.content?.trim() || '图片动态' : item.title
  const link = type === 'post' ? { path: '/social', query: { post: item.id } } : to + '/detail/' + item.id
  const date = formatTime(type === 'lost' ? item.happenTime || item.createTime : item.startTime).slice(5, 16)
  let caption = ''
  if (type === 'idle') caption = item.expectItem ? '想换 · ' + item.expectItem : item.category
  if (type === 'lost') caption = [date, item.location].filter(Boolean).join(' · ')
  if (type === 'activity') caption = [item.recommendation || (archive.value ? '已结束' : item.displayStatusText), date, item.location].filter(Boolean).join(' · ')
  return { label, type, item, title, link, image: firstContentImage(item), author: item.nickname || item.publisherNickname, caption }
}
const visible = computed(() => {
  const rows = {
    校园动态: posts.value, 闲置互换: tab.value === '最新' && latestIdle.value ? latestIdle.value : idleItems.value,
    校园活动: loadingActivities.value || activityError.value ? [] : activities.value,
    失物招领: lostItems.value
  }
  if (tab.value === '好友') {
    return friendPosts.value.map(item => makeStory('校园动态', item))
  }
  if (tab.value === '推荐' && !channel.value && suggestions.value.length && userStore.isLoggedIn) {
    const picks = suggestions.value.slice(0, 2).map(pick => ({
      ...rows.校园活动.find(item => item.id === pick.activityId), ...pick, id: pick.activityId,
      recommendation: pick.affinity ? '你关注过同类活动' : '与你的日程错开'
    }))
    rows.校园活动 = [...picks, ...rows.校园活动.filter(item => !picks.some(p => p.id === item.id))]
  }
  const keys = channel.value ? [channel.value] : Object.keys(rows)
  const stories = []
  const total = Math.max(...keys.map(key => rows[key].length))
  for (let i = 0; i < total; i++) {
    for (const key of keys) if (rows[key][i]) stories.push(makeStory(key, rows[key][i]))
  }
  if (tab.value === '最新') stories.sort((a,b) => String(b.item.createTime || '').localeCompare(String(a.item.createTime || '')))
  return stories
})
function setChannel(name) {
  channel.value = name === '全部' ? '' : name
  if (name !== '校园活动') activeFilter.value = filters[0]
  if (tab.value === '好友') switchTab('推荐')
}
async function switchTab(name, page = 1) {
  if (name === '好友' && !userStore.isLoggedIn) return login()
  const version = ++tabRequest
  tab.value = name
  if (name === '好友') {
    channel.value = ''
    activeFilter.value = filters[0]
  }
  tabError.value = false
  tabBusy.value = true
  try {
    if (name === '好友') {
      const result = await request.get('/post/friends', { params: { pageNum: page, pageSize: 8 } })
      if (version !== tabRequest) return
      friendPage.value = page
      friendTotal.value = result.total
      friendPosts.value = result.list || []
    } else if (name === '最新' && !latestIdle.value) {
      // Compact aggregate items intentionally omit createTime.
      latestIdle.value = (await listIdle({ pageNum: 1, pageSize: 3 })).list || []
    }
  } catch {
    if (version === tabRequest) tabError.value = true
  } finally {
    if (version === tabRequest) tabBusy.value = false
  }
}
async function loadPosts() {
  feedLoading.value = true
  feedError.value = false
  try {
    posts.value = (await listPost({ pageNum: 1, pageSize: 4 })).list || []
  } catch {
    feedError.value = true
  } finally {
    feedLoading.value = false
  }
}
function login() {
  router.push({ path: '/login', query: { redirect: '/' } })
}
async function toggleLike(item) {
  if (!userStore.isLoggedIn) return login()
  if (liking.has(item.id)) return
  liking.add(item.id)
  try {
    await (item.liked ? unlikePost : likePost)(item.id)
    item.likeCount = Math.max(0, Number(item.likeCount || 0) + (item.liked ? -1 : 1))
    item.liked = !item.liked
  } catch {
    // The shared request client already displays the failure.
  } finally {
    liking.delete(item.id)
  }
}

async function loadAggregate() {
  aggregateLoading.value = true
  aggregateError.value = false
  try {
    const data = await homeAggregate({ compact: true })
    idleItems.value = (data.idleItems || []).slice(0, 3)
    lostItems.value = (data.lostFounds || []).slice(0, 2)
  } catch {
    aggregateError.value = true
  } finally {
    aggregateLoading.value = false
  }
}

async function loadActivities() {
  const requestId = ++activityRequest
  loadingActivities.value = true
  activityError.value = false
  try {
    const categories = activeFilter.value.categories
    const result = await homeActivities(listActivity, {
      categories, scope: archive.value && categories.length ? 'past' : 'current', includeFavorites: userStore.isLoggedIn
    })
    if (requestId !== activityRequest) return
    archive.value = result.scope === 'past'
    activities.value = result.items
    if (!categories.length) features.value = result.items
    if (userStore.isLoggedIn) {
      for (const { id, favorited } of activities.value) {
        if (typeof favorited === 'boolean' && !saving.has(id)) saved[id] = favorited
      }
    }
  } catch {
    if (requestId === activityRequest) activityError.value = true
  } finally {
    if (requestId === activityRequest) loadingActivities.value = false
  }
}

async function toggleFavorite(item) {
  if (!userStore.isLoggedIn) {
    router.push({ path: '/login', query: { redirect: '/' } })
    return
  }
  if (saving.has(item.id)) return
  saving.add(item.id)
  try {
    const current = saved[item.id] ?? await favoriteStatus('activity', item.id)
    await (current ? unfavorite : favorite)('activity', item.id)
    saved[item.id] = !current
  } catch {
    // 请求层显示失败原因，保持原收藏状态。
  } finally {
    saving.delete(item.id)
  }
}

function usePrompt(prompt) {
  question.value = prompt
  questionInput.value?.focus()
}

function ask() {
  if (question.value) router.push({ path: '/ai/chat', query: { q: question.value, mode: 'guide' } })
}

watch(activeFilter, loadActivities, { immediate: true })
onMounted(async () => {
  loadAggregate()
  loadPosts()
  if (userStore.isLoggedIn) {
    try {
      const stats = await wrongStats()
      wrongCount.value = stats.todayPending ?? 0
    } catch {
      // 保留错题本入口。
    }
  }
})
</script>

<style scoped>
.portal {
  display: grid; align-items: start; grid-template-columns: minmax(0, 1fr) 28%;
  gap: 28px 26px;
}
.portal .campus-agenda,.portal .campus-hero { align-self: stretch; }
.feed,.story,.story-main { min-width: 0; }
.feed-head,.feed-tabs,.channel,.subnav,.byline,.author,.summary,.react,.feed-end,.guide header,.guide a,.guide form,.prompts,.shortcuts a {
  display: flex; align-items: center;
}
.feed-head { gap: 22px; min-height: 42px; margin-bottom: 18px; }
.campus-heading { font-size: 25px; white-space: nowrap; }
.feed-tabs { gap: 26px; }
.feed button,.guide button { border: 0; background: transparent; color: var(--ink-3); cursor: pointer; font-size: 14px; }
.feed-tabs button { position: relative; height: 40px; font-size: 15px; font-weight: 530; }
.feed button:hover,.feed button[aria-pressed=true],.feed .filtered,.story-main:hover h3,.author:hover,.summary:hover,.guide button:hover,.guide a:hover,.shortcuts a:hover {
  color: var(--brand);
}
.feed-tabs [aria-pressed=true] { font-weight: 680; }
.feed-tabs [aria-pressed=true]::after { content: ''; position: absolute; width: 28px; left: 50%; transform: translateX(-50%) rotate(-2deg); height: 6px; bottom: 0; clip-path: var(--campus-scribble); background: var(--brand); }
.feed-head .el-dropdown { margin-left: auto; }
.channel { gap: 7px; min-height: 38px; }
.subnav { gap: 12px; flex-wrap: wrap; margin-bottom: 16px; font-size: 14px; }
.subnav button { min-height: 32px; }
.subnav .text-btn { margin-left: auto; }
.subnav [aria-pressed=true] { background: var(--brand-soft); padding: 0 10px; border-radius: 18px; }
.grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 28px 19px; }
.story { display: flex; flex-direction: column; justify-content: space-between; }
.story-main { display: block; color: var(--ink); flex: 1; }
.pic { position: relative; display: block; aspect-ratio: 1.47; overflow: hidden; background: var(--surface-3); border-radius: 14px; }
.pic img { width: 100%; height: 100%; object-fit: cover; transition: transform .35s; }
.story-main:hover .pic img { transform: scale(1.045); }
.no-photo { display: grid; align-content: center; justify-items: center; gap: 8px; height: 100%; background: var(--brand-soft); color: var(--brand); }
.tag { position: absolute; top: 12px; left: 12px; background: color-mix(in srgb,var(--surface) 94%, transparent); border-radius: 6px; padding: 4px 9px; font-size: 12px; font-weight: 600; line-height: 17px; }
.story h3 { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; margin-top: 12px; line-height: 1.48; font-size: 17px; font-weight: 630; text-wrap: pretty; overflow-wrap: anywhere; letter-spacing: -.18px; }
.caption,.author span,.summary span { display: block; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.caption { color: var(--ink-3); margin-top: 4px; font-size: 13px; }
.byline { margin-top: 8px; gap: 6px; justify-content: space-between; }
.author,.summary,.react,.more-link { color: var(--ink-3); font-size: 13px; min-height: 32px; gap: 6px; min-width: 0; }
.more-link { display: grid; place-items: center; width: 32px; }
.members { flex: none; margin-left: auto; font-size: 12px; color: var(--ink-3); }
.react { padding: 4px 2px; flex: none; font-variant-numeric: tabular-nums; }
.react span { font-size: 13px; }
.feed button.like:hover,.feed button.like[aria-pressed=true] { color: #d44c38; }
.feed-end { flex-wrap: wrap; gap: 22px; justify-content: center; margin: 32px 0 0; }
.feed-end .btn { border-radius: 25px; padding: 0 20px; min-height: 42px; color: var(--brand); background: var(--brand-soft); border-color: transparent; }
.guide { min-width: 0; padding: clamp(17px,1.85vw,27px); border: 1px solid var(--line); background: var(--surface); border-radius: 19px; }
.guide header { justify-content: space-between; margin-bottom: 14px; }
.guide h2 { font-size: clamp(18px,1.5vw,20px); }
.guide header a { font-size: 13px; color: var(--ink-3); gap: 4px; }
.guide form { gap: 8px; padding: 6px 6px 6px 14px; background: var(--surface-2); border-radius: 26px; }
.guide input { color: var(--ink); background: transparent; font: inherit; font-size: 14px; border: none; flex: 1; min-width: 0; }
.guide form button { border-radius: 50%; width: 32px; height: 32px; display: grid; place-items: center; color: var(--brand-ink); background: var(--brand); }
.guide form button:disabled { opacity: .55; cursor: default; }
.prompts { flex-wrap: wrap; gap: 6px 12px; padding: 12px 0 16px; }
.prompts button { font-size: 13px; }
.review { padding-top: 14px; border-top: 1px dashed var(--line-strong); font-size: 14px; gap: 6px; }
.shortcuts { grid-column: 1/-1; display: grid; grid-template-columns: repeat(6,1fr); align-items: center; padding-top: 20px; border-top: 1px solid var(--line); }
.shortcuts a { min-height: 44px; color: var(--ink-2); justify-content: center; gap: 9px; font-size: 14px; }
.shortcuts svg { color: var(--brand); }
@media(max-width:1190px) {
  .portal { grid-template-columns: minmax(0,1fr) 30%; gap: 22px 20px; }
  .grid { gap: 24px 15px; }
  .story h3 { font-size: 16px; }
  .feed-head { margin-bottom: 14px; gap: 18px; }
  .campus-heading { font-size: 22px; }
  .feed-tabs { gap: 18px; }
}
@media(max-width:1060px) {
  .grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .campus-hero { aspect-ratio: auto; min-height: 246px; }
}
@media(max-width:940px){
  .portal { grid-template-columns: minmax(0,1fr); gap: 18px; }
  .campus-hero { aspect-ratio: 2.64; min-height: 0; }
  .grid { grid-template-columns: repeat(3,minmax(0,1fr)); }
  .shortcuts { grid-template-columns: repeat(3,1fr); }
}
@media(max-width:700px) {
  .portal { gap: 16px; }
  .campus-hero { aspect-ratio: auto; }
  .feed-head { gap: 14px; margin-bottom: 13px; }
  .campus-heading { font-size: 20px; }
  .feed-tabs { gap: 16px; }
  .feed-tabs button { height: 37px; font-size: 14px; }
  .channel span,.save-button span { display: none; }
  .channel { min-width: 28px; justify-content: end; }
  .grid { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 20px 13px; }
  .pic { aspect-ratio: 1.2; border-radius: 12px; }
  .tag { top: 7px; left: 7px; font-size: 11px; padding: 2px 6px; }
  .story h3 { font-size: 15px; margin-top: 9px; }
  .byline { margin-top: 5px; }
  .byline .react { font-size: 12px; min-width: 30px; justify-content: end; }
  .author,.summary,.caption { font-size: 12px; }
  .shortcuts a { font-size: 13px; gap: 5px; }
}
@media(max-width:520px), (min-width:941px) and (max-width:1120px) {
  .byline:has(.members) { flex-wrap: wrap; }
  .byline:has(.members) .author { width: 100%; }
  .members { margin-left: 0; }
}
@media(max-width:360px) {
  .feed-head { gap: 9px; }
  .campus-heading { font-size: 18px; }
  .feed-tabs { gap: 11px; }
  .story h3 { font-size: 14px; }
}
</style>
