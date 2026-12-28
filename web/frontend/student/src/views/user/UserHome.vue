<template>
  <div class="user-home" v-loading="loading">
    <WtDetailState v-if="state" :title="state.title" :description="state.description" :retryable="state.retryable" to="/social" link-text="去动态广场看看" @retry="loadProfile" />
    <div v-else-if="profile" class="member-layout">
      <section class="home-banner member-card" aria-label="同学资料">
        <div class="member-cover" aria-hidden="true"></div>
        <div class="member-info">
          <el-avatar :size="82" :src="campusAvatar(profile.avatar, profile.nickname)" class="banner-avatar">{{ profile.nickname?.charAt(0) }}</el-avatar>
          <div class="banner-info">
            <h2>{{ profile.nickname || '校园同学' }} <el-tag v-if="isSelf" size="small" type="success">这是我</el-tag></h2>
            <p class="banner-sub">
              {{ profile.grade || '同学' }}
              <template v-if="profile.gender === 1"> · 男</template>
              <template v-else-if="profile.gender === 2"> · 女</template>
            </p>
            <p v-if="profile.createTime" class="banner-time">加入于 {{ fmtTime(profile.createTime) }}</p>
          </div>
          <p class="banner-bio" v-if="profile.bio">{{ profile.bio }}</p>
        </div>
        <div class="stat-row member-stats">
          <div><b>{{ profile.idleCount }}</b><small>发布闲置</small></div>
          <div><b>{{ profile.postCount }}</b><small>动态</small></div>
          <div><b>{{ profile.reviewCount }}</b><small>收到评价</small></div>
          <div><b>{{ profile.avgScore ?? '—' }}</b><small>平均分</small></div>
        </div>
        <div class="banner-ops">
          <el-button v-if="!isSelf && relationship === 'none'" :loading="requestingFriend" @click="addFriend">加好友</el-button>
          <el-button v-else-if="!isSelf && relationship === 'incoming'" @click="router.push('/friends?tab=requests')">处理好友申请</el-button>
          <span v-else-if="!isSelf && relationship === 'outgoing'">已发送好友申请</span>
          <span v-else-if="!isSelf && relationship === 'friend'">已是好友</span>
          <el-button v-if="!isSelf" type="primary" :icon="ChatRound" @click="sendMsg">发私信</el-button>
          <el-button v-if="!isSelf" text @click="reportVisible = true">举报</el-button>
          <el-button v-else type="primary" @click="$router.push('/profile')">编辑我的资料</el-button>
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
      </section>

      <section class="member-content">
        <h1 class="campus-heading">{{ isSelf ? '我的主页' : '同学主页' }}</h1>
        <el-card class="tab-card" shadow="never">
          <el-tabs v-model="tab">
            <el-tab-pane label="TA 的闲置" name="idle">
              <ContentList :items="idles" @open="goDetail" />
            </el-tab-pane>
            <el-tab-pane label="TA 的动态" name="post">
              <ContentList :items="posts" @open="goDetail" />
            </el-tab-pane>
            <el-tab-pane label="TA 的评价" name="review">
              <div v-if="reviews.length" class="review-list">
                <div v-for="r in reviews" :key="r.id" class="review-item">
                  <button class="review-person" type="button" :aria-label="'查看' + (r.fromNickname || '同学') + '的主页'" @click="goUser(r.fromUserId)">
                    <el-avatar :size="36" :src="campusAvatar(r.fromAvatar, r.fromNickname)">{{ r.fromNickname?.charAt(0) }}</el-avatar>
                  </button>
                  <div class="review-main">
                    <div class="review-head">
                      <button type="button" class="review-person review-name" @click="goUser(r.fromUserId)">{{ r.fromNickname }}</button>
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
              <ContentList :items="more" @open="goDetail" />
            </el-tab-pane>
          </el-tabs>
        </el-card>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChatRound } from '@element-plus/icons-vue'
import ContentList from './ContentList.vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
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
    post: { path: '/social', query: { post: item.id } },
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

<style scoped src="./member.css"></style>
<style scoped>
.user-home { min-width: 0; }
.stat-row { grid-template-columns: repeat(4, minmax(0,1fr)); }
.stat-row small { font-size: 12px; }
.banner-ops > span { color: var(--brand); font-size: var(--fs-xs); }
.tab-card { min-width: 0; border-radius: var(--r-lg); border-color: var(--line); }
.tab-card :deep(.el-card__body) { min-width: 0; padding: 10px 24px; }
.tab-card :deep(.el-tabs__item) { min-height: 50px; font-size: var(--fs-body); }
.tab-card :deep(.el-tabs__header) { margin-bottom: 0; }
.tab-card :deep(.el-tabs__item.is-active) { color: var(--brand); font-weight: 650; }
.tab-card :deep(.el-tabs__content) { min-width: 0; }
.review-item { display: flex; align-items: flex-start; gap: 12px; padding: 18px 0; overflow-wrap: anywhere; }
.review-item + .review-item { border-top: 1px solid var(--line); }
.review-person { border: 0; padding: 0; cursor: pointer; line-height: 1; background: transparent; }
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
  .tab-card :deep(.el-card__body) { padding: 6px 13px; }
  .tab-card :deep(.el-tabs__item) { font-size: var(--fs-sm); padding-inline: 10px; }
  .review-item { gap: 9px; padding: 12px 0; }
}
</style>
