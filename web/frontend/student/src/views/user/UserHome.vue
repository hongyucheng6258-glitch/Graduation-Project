<template>
  <WtPageHeader title="他人主页" subtitle="了解 TA 的发布与评价，放心交流" eyebrow="我的" />

  <div class="user-home" v-loading="loading">
    <WtDetailState v-if="state" :title="state.title" :description="state.description" :retryable="state.retryable" to="/social" link-text="去动态广场看看" @retry="loadProfile" />
    <div v-else-if="profile">
      <!-- 信息卡 -->
      <div class="home-banner">
        <el-avatar :size="88" :src="profile.avatar" class="banner-avatar">{{ profile.nickname?.charAt(0) }}</el-avatar>
        <div class="banner-info">
          <h3>
            {{ profile.nickname }}
            <el-tag v-if="isSelf" size="small" type="success" effect="dark">这是我</el-tag>
          </h3>
          <p class="banner-sub">
            {{ profile.grade || '同学' }}
            <template v-if="profile.gender === 1"> · 男</template>
            <template v-else-if="profile.gender === 2"> · 女</template>
            <span v-if="profile.bio"> · 已写简介</span>
            <span v-if="profile.avgScore"> · 评分 ⭐ {{ profile.avgScore }}</span>
          </p>
          <p class="banner-bio" v-if="profile.bio">{{ profile.bio }}</p>
          <p class="banner-time">加入于 {{ fmtTime(profile.createTime) }}</p>
        </div>
        <div class="banner-ops">
          <el-button v-if="!isSelf && relationship === 'none'" :loading="requestingFriend" @click="addFriend">加好友</el-button>
          <el-button v-else-if="!isSelf && relationship === 'incoming'" @click="router.push('/friends?tab=requests')">处理好友申请</el-button>
          <span v-else-if="!isSelf && relationship === 'outgoing'">已发送好友申请</span>
          <span v-else-if="!isSelf && relationship === 'friend'">已是好友</span>
          <el-button v-if="!isSelf" type="primary" plain @click="sendMsg">💬 发私信</el-button>
          <el-button v-if="!isSelf" type="danger" plain @click="reportVisible = true">举报</el-button>
          <el-button v-else @click="$router.push('/profile')">编辑我的资料 ›</el-button>
        </div>

        <!-- 举报弹窗 -->
        <el-dialog class="user-report-dialog" v-model="reportVisible" title="举报该用户" width="min(440px, calc(100vw - 32px))">
          <el-form label-width="80px">
            <el-form-item label="举报类型" required>
              <el-select v-model="reportForm.reasonType" placeholder="请选择举报类型" style="width:100%">
                <el-option label="言语辱骂/攻击" value="abuse" />
                <el-option label="发布违规内容" value="illegal" />
                <el-option label="骚扰/冒充" value="harass" />
                <el-option label="其他" value="other" />
              </el-select>
            </el-form-item>
            <el-form-item label="补充说明">
              <el-input v-model="reportForm.reason" type="textarea" :rows="3" maxlength="200" placeholder="选填，最多200字" />
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button @click="reportVisible = false">取消</el-button>
            <el-button type="danger" :loading="reporting" @click="doReport">提交举报</el-button>
          </template>
        </el-dialog>
      </div>

      <!-- 统计条 -->
      <div class="stat-row">
        <div class="stat-item"><b>{{ profile.idleCount }}</b><span>发布闲置</span></div>
        <div class="stat-item"><b>{{ profile.postCount }}</b><span>动态</span></div>
        <div class="stat-item"><b>{{ profile.reviewCount }}</b><span>收到评价</span></div>
        <div class="stat-item"><b>{{ profile.avgScore ?? '—' }}</b><span>平均分 ★</span></div>
      </div>

      <!-- Tabs -->
      <el-card class="tab-card" shadow="never">
        <el-tabs v-model="tab">
          <el-tab-pane label="TA 的闲置" name="idle">
            <ContentList :items="idles" type="idle" @open="goDetail" />
          </el-tab-pane>
          <el-tab-pane label="TA 的动态" name="post">
            <ContentList :items="posts" type="post" @open="goDetail" />
          </el-tab-pane>
          <el-tab-pane label="TA 的评价" name="review">
            <div v-if="reviews.length" class="review-list">
              <div v-for="r in reviews" :key="r.id" class="review-item">
                <el-avatar :size="32" :src="r.fromAvatar" @click="goUser(r.fromUserId)" style="cursor:pointer">
                  {{ r.fromNickname?.charAt(0) }}
                </el-avatar>
                <div class="review-main">
                  <div class="review-head">
                    <span class="review-name" @click="goUser(r.fromUserId)" style="cursor:pointer">{{ r.fromNickname }}</span>
                    <span class="stars">{{ '★'.repeat(r.score) }}<i>{{ '★'.repeat(5 - r.score) }}</i></span>
                    <span class="review-item-title">于「{{ r.itemTitle || '闲置互换' }}」</span>
                  </div>
                  <div class="review-content">{{ r.content }}</div>
                  <div class="review-time">{{ fmtTime(r.createTime) }}</div>
                </div>
              </div>
            </div>
            <EmptyBox v-else description="还没有收到评价" />
          </el-tab-pane>
          <el-tab-pane label="更多发布" name="more">
            <ContentList :items="more" type="more" @open="goDetail" />
          </el-tab-pane>
        </el-tabs>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import EmptyBox from '../../components/EmptyBox.vue'
import WtDetailState from '../../components/wt/WtDetailState.vue'
import { detailState } from '../../utils/detailState.mjs'
import { useUserStore } from '../../store/user'
import { userProfile, userIdles, userPosts, userActivities, userLostfounds, userReviews } from '../../api/user'
import { submitReport as apiSubmitReport } from '../../api/report'
import { startChat } from '../../utils/startChat'
import { friendStatus, requestFriend } from '../../api/friends'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const uid = computed(() => Number(route.params.id))
const isSelf = computed(() => Number(userStore.userInfo?.id) === uid.value)

const relationship = ref(null)
const requestingFriend = ref(false)
watch([uid, isSelf], async ([id, self], _, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  relationship.value = null
  if (self || !userStore.isLoggedIn) return
  try {
    const result = await friendStatus(id)
    if (active) relationship.value = result.status
  } catch (error) {
    if (active) ElMessage.error(error.message || '好友状态加载失败')
  }
}, { immediate: true })

async function addFriend() {
  const id = uid.value
  requestingFriend.value = true
  try {
    const result = await requestFriend(id)
    if (uid.value === id) relationship.value = result.status
    if (result.status === 'outgoing') ElMessage.success('好友申请已发送')
  } catch (error) {
    ElMessage.error(error.message || '好友申请发送失败')
  } finally {
    requestingFriend.value = false
  }
}

const loading = ref(false)
const profile = ref(null)
const reportVisible = ref(false)
const reporting = ref(false)
const reportForm = reactive({ reasonType: '', reason: '' })
const tab = ref('idle')
const idles = ref([])
const posts = ref([])
const reviews = ref([])
const more = ref([])
const state = ref(null)
let profileVersion = 0
let tabVersion = 0

async function loadProfile() {
  const version = ++profileVersion
  const id = uid.value
  loading.value = true
  state.value = null
  profile.value = null
  try {
    const result = await userProfile(id, { silent: true })
    if (version !== profileVersion) return
    profile.value = result
    await loadTab(tab.value)
  } catch (error) {
    if (version === profileVersion) {
      state.value = detailState(error, '用户不存在', 'TA 可能已注销账号，或者链接不完整。')
    }
  } finally {
    if (version === profileVersion) loading.value = false
  }
}

const tabs = {
  idle: [idles, userIdles],
  post: [posts, userPosts],
  review: [reviews, userReviews],
  more: [more, async id => (await Promise.all([userActivities(id), userLostfounds(id)])).flat()]
}

async function loadTab(name) {
  const version = ++tabVersion
  const [items, fetch] = tabs[name]
  try {
    const result = await fetch(uid.value)
    if (version === tabVersion) items.value = result
  } catch (error) {
    if (version === tabVersion) ElMessage.error(error.message || '加载失败')
  }
}

watch(tab, name => { if (profile.value) loadTab(name) })
watch(uid, () => {
  tabVersion++
  tab.value = 'idle'
  reportVisible.value = false
  for (const [items] of Object.values(tabs)) items.value = []
  loadProfile()
}, { immediate: true })

function goDetail(item) {
  const map = {
    idle: `/idle/detail/${item.id}`,
    post: `/social`,
    activity: `/activity/detail/${item.id}`,
    lostfound: `/lostfound/detail/${item.id}`
  }
  router.push(map[item.type] || '/')
}

function goUser(id) {
  if (Number(id) === Number(userStore.userInfo?.id)) router.push('/profile')
  else router.push(`/user/${id}`)
}

async function sendMsg() {
  try {
    await startChat(router, userStore, uid.value, { type: 'profile', id: uid.value, title: profile.value?.nickname })
  } catch (e) {
    ElMessage.error(e.message || '发起私信失败')
  }
}

async function doReport() {
  if (!reportForm.reasonType) {
    ElMessage.warning('请选择举报类型')
    return
  }
  reporting.value = true
  try {
    await apiSubmitReport({
      targetType: 'user',
      targetId: uid.value,
      reasonType: reportForm.reasonType,
      reason: reportForm.reason
    })
    ElMessage.success('举报已提交，管理员将尽快处理')
    reportVisible.value = false
    reportForm.reasonType = ''
    reportForm.reason = ''
  } catch (e) {
    ElMessage.error(e.message || '提交失败')
  } finally {
    reporting.value = false
  }
}

function fmtTime(t) {
  return (t || '').replace('T', ' ').slice(0, 16)
}
</script>

<script>
import { h } from 'vue'

/** 统一内容列表（闲置/动态/更多） */
const ContentList = {
  name: 'ContentList',
  props: { items: { type: Array, default: () => [] }, type: { type: String, default: 'idle' } },
  emits: ['open'],
  setup(props, { emit }) {
    const open = (item) => emit('open', item)
    const extra = (item) => {
      if (props.type === 'idle') return item.extra
      if (props.type === 'more') return item.extra
      return item.extra
    }
    return () => {
      if (!props.items || !props.items.length) {
        return h('div', { style: 'padding:24px 0;text-align:center;color:#8a9b92;font-size:14px' }, '暂无内容')
      }
      return h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
        props.items.map((item) => h('div', {
          class: 'uc-item',
          onClick: () => open(item),
          style: 'display:flex;align-items:center;gap:12px;background:#fafcfb;border:1px solid #e8f0ea;border-radius:10px;padding:10px 12px;cursor:pointer;'
        }, [
          item.image
            ? h('img', { src: item.image, style: 'width:56px;height:56px;border-radius:8px;object-fit:contain;background:var(--surface-2);flex:none;' })
            : h('div', { style: 'width:56px;height:56px;border-radius:8px;background:#eef4f0;flex:none;display:flex;align-items:center;justify-content:center;color:#9db5a9;font-size:22px;' },
              props.type === 'post' ? '📝' : props.type === 'more' ? '🗂' : '🛍'),
          h('div', { style: 'flex:1;min-width:0;' }, [
            h('div', { style: 'font-size:14px;color:#1f2d27;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' }, item.title || '(无标题)'),
            h('div', { style: 'font-size:12px;color:#7a8b82;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' },
              [item.statusText ? item.statusText + ' · ' : '', item.extra || ''].join('')),
            h('div', { style: 'font-size:12px;color:#9db5a9;margin-top:2px;' }, (item.createTime || '').replace('T', ' ').slice(0, 16))
          ]),
          h('span', { style: 'color:var(--brand-strong);font-size:14px;flex:none;' }, '›')
        ]))
      )
    }
  }
}

export default {
  components: { ContentList }
}
</script>

<style scoped>
.user-home { max-width: 980px; margin: 0 auto; min-width: 0; }
.home-banner {
  display: grid; grid-template-columns: 88px minmax(0, 1fr); align-items: center; gap: 14px 20px;
  background: linear-gradient(115deg, var(--campus-warm), var(--surface) 75%); border: 1px solid var(--line);
  border-radius: var(--r-lg); color: var(--ink); padding: 22px 24px; box-shadow: var(--shadow-sm);
}
.banner-avatar { border: 3px solid var(--surface); background: var(--brand-soft); color: var(--brand-strong); flex: none; font-weight: 650; }
.banner-info { min-width: 0; overflow-wrap: anywhere; }
.banner-info h3 { margin: 0 0 6px; font-size: var(--fs-h2); line-height: 1.45; color: var(--ink); }
.banner-info h3 .el-tag { vertical-align: middle; }
.banner-sub { margin: 0 0 4px; font-size: var(--fs-sm); color: var(--campus-leaf); font-weight: 550; }
.banner-bio { margin: 6px 0; font-size: var(--fs-body); color: var(--ink-2); line-height: 1.7; white-space: pre-wrap; }
.banner-time { margin: 0; font-size: var(--fs-xs); color: var(--ink-3); }
.banner-ops { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.banner-ops > span { display: inline-flex; align-items: center; min-height: var(--ui-touch, 44px); padding: 5px 10px; border-radius: var(--r-sm); background: var(--campus-leaf-soft); color: var(--campus-leaf); font-weight: 550; font-size: var(--fs-sm); }
.banner-ops :deep(.el-button) { min-height: var(--ui-touch, 44px); margin: 0; font-size: var(--fs-sm); border-radius: var(--r-sm); }

.stat-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 14px 0; }
.stat-item { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); padding: 14px 10px; text-align: center; min-width: 0; overflow-wrap: anywhere; }
.stat-item b { display: block; font-size: var(--fs-h2); color: var(--brand-strong); font-variant-numeric: tabular-nums; line-height: 1.3; }
.stat-item span { display: block; margin-top: 5px; font-size: var(--fs-xs); color: var(--ink-3); }
.tab-card { min-width: 0; border-radius: var(--r-md); border-color: var(--line); }
.tab-card :deep(.el-card__body) { min-width: 0; }
.tab-card :deep(.el-tabs__item) { min-height: var(--ui-touch, 44px); font-size: var(--fs-sm); }
.tab-card :deep(.el-tabs__item.is-active) { color: var(--brand-strong); font-weight: 650; }
.tab-card :deep(.el-tabs__content) { min-width: 0; }
/* The existing ContentList render function is unchanged. Its inline presentation colors
   and ellipsis are overridden in this page only so light and dark use the same tokens. */
.tab-card :deep(.uc-item) { background: var(--surface-2) !important; border-color: var(--line) !important; border-radius: var(--r-sm) !important; min-height: 76px; }
.tab-card :deep(.uc-item:hover) { border-color: var(--brand-line) !important; }
.tab-card :deep(.uc-item > div:first-child) { background: var(--campus-leaf-soft) !important; color: var(--campus-leaf) !important; }
.tab-card :deep(.uc-item > :nth-child(2)) { overflow-wrap: anywhere; }
.tab-card :deep(.uc-item > :nth-child(2) > div) { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; }
.tab-card :deep(.uc-item > :nth-child(2) > div:first-child) { color: var(--ink) !important; font-size: var(--fs-body) !important; }
.tab-card :deep(.uc-item > :nth-child(2) > div:nth-child(2)), .tab-card :deep(.uc-item > :nth-child(2) > div:nth-child(3)) { color: var(--ink-3) !important; font-size: var(--fs-xs) !important; }
.tab-card :deep(.el-tab-pane > div:only-child:not(:has(.uc-item))) { color: var(--ink-3) !important; }
.review-list { display: flex; flex-direction: column; gap: 12px; }
.review-item { display: flex; gap: 12px; background: var(--surface-2); border: 1px solid var(--line); border-radius: var(--r-sm); padding: 14px; overflow-wrap: anywhere; }
.review-item .el-avatar { flex: none; background: var(--brand-soft); color: var(--brand-strong); }
.review-main { flex: 1; min-width: 0; }
.review-head { display: flex; align-items: center; gap: 6px 10px; flex-wrap: wrap; }
.review-name { font-weight: 650; color: var(--brand-strong); font-size: var(--fs-sm); }
.stars { color: var(--gold-strong); font-size: var(--fs-sm); letter-spacing: 1px; }
.stars i { color: var(--line-strong); font-style: normal; }
.review-item-title { color: var(--ink-3); font-size: var(--fs-xs); }
.review-content { margin-top: 7px; font-size: var(--fs-body); color: var(--ink-2); line-height: 1.65; white-space: pre-wrap; }
.review-time { margin-top: 5px; font-size: var(--fs-xs); color: var(--ink-3); }
:global(.user-report-dialog .el-dialog__footer) { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
:global(.user-report-dialog .el-dialog__footer .el-button) { margin: 0; min-height: 44px; }
:global(.user-report-dialog .el-select__wrapper) { min-height: 44px; }
@media (max-width: 600px) {
  .home-banner { grid-template-columns: 56px minmax(0, 1fr); align-items: start; gap: 10px 12px; padding: 14px; }
  .banner-avatar { width: 56px !important; height: 56px !important; }
  .banner-info h3 { font-size: var(--fs-h3); }
  .banner-ops { grid-column: 1 / -1; }
  .banner-ops :deep(.el-button) { flex: 1 1 100px; }
  .banner-ops > span { flex: 1 1 100%; min-height: 32px; }
  .stat-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 12px 0; }
  .stat-item { padding: 10px; }
  .stat-item b { font-size: var(--fs-h3); }
  .tab-card :deep(.el-card__body) { padding: 10px 12px 12px; }
  .review-item { gap: 9px; padding: 12px; }
}
</style>
