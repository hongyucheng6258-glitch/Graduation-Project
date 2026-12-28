<template>
  <div class="profile member-layout">
    <aside class="profile-sidebar">
      <section class="profile-banner member-card" aria-label="个人资料">
        <div class="member-cover" aria-hidden="true"></div>
        <div class="member-info">
          <el-avatar :size="82" :src="campusAvatar(user?.avatar, user?.nickname)" class="banner-avatar">{{ user?.nickname?.charAt(0) }}</el-avatar>
          <div class="banner-info">
            <h2>{{ user?.nickname || '校园同学' }}</h2>
            <p class="banner-sub">
              <span>学号 {{ user?.studentNo || '未绑定' }}</span>
              <span>{{ user?.phone ? '手机 ' + user?.phone : '未绑定手机' }}</span>
            </p>
          </div>
          <p v-if="user?.bio" class="banner-bio">{{ user.bio }}</p>
        </div>
        <div class="banner-stats member-stats" aria-label="个人数据概览">
          <div><b>{{ idleTotal }}</b><small>闲置发布</small></div>
          <div><b>{{ wrongStatsData.total ?? 0 }}</b><small>累计错题</small></div>
          <div><b>{{ conversationCount }}</b><small>私信会话</small></div>
        </div>
        <div class="banner-ops">
          <el-button type="primary" @click="editVisible = true">编辑资料</el-button>
          <el-button @click="pwdVisible = true">修改密码</el-button>
          <el-button v-if="smsEnabled" @click="phoneVisible = true">{{ verifiedPhone ? '更换登录手机号' : '验证登录手机号' }}</el-button>
        </div>
      </section>

      <nav class="profile-grid" aria-label="个人中心快捷入口">
        <RouterLink v-for="entry in profileEntries" :key="entry.title" class="entry-tile" :to="entry.to" @click="scrollToManagement(entry.to)">
          <el-icon><component :is="entry.icon" /></el-icon>
          <b>{{ entry.title }}</b>
          <small>{{ entry.description }}</small>
          <el-icon class="entry-arrow"><ArrowRight /></el-icon>
        </RouterLink>
      </nav>
    </aside>

    <div class="member-content">
      <h1 class="campus-heading">个人中心</h1>
      <section class="profile-recent" aria-labelledby="profile-recent-title">
        <h2 id="profile-recent-title">我的近期发布</h2>
        <div v-if="recent.length" class="recent-grid">
          <RouterLink v-for="item in recent" :key="`${item.type}-${item.id}`" class="recent-link" :to="contentTarget(item.type, item.id)">
            <!-- 无图动态：纯文字卡（浅色底 + 两行正文 + 话题标签），不再用灰底占位图 -->
            <article v-if="!item.image" class="recent-text-card">
              <div class="recent-text-head">
                <el-tag size="small">{{ contentLabels[item.type] }}</el-tag>
                <span v-if="item.category" class="recent-text-topic"># {{ item.category }}</span>
              </div>
              <b class="recent-text-title">{{ item.title || '（无标题）' }}</b>
              <p v-if="item.content || item.description" class="recent-text-body">{{ item.content || item.description }}</p>
              <div class="recent-text-foot">
                <span v-if="item.extra" class="recent-text-extra">{{ item.extra }}</span>
                <time class="recent-text-time">{{ fromNow(item.createTime) }}</time>
              </div>
            </article>
            <ItemCard v-else feed :cover="item.image" :module="item.type === 'post' ? '' : item.type" :category="item.category"
              :title="item.title" :time="item.createTime">
              <template #badge><span class="kind">{{ contentLabels[item.type] }}</span></template>
            </ItemCard>
          </RouterLink>
        </div>
        <EmptyBox v-else-if="!recentLoading" description="暂无近期发布" />
      </section>

      <section id="profile-management" class="profile-management">
        <h2 class="management-heading">我的记录</h2>
        <el-tabs v-model="tab">
          <el-tab-pane label="我的闲置" name="idle">
            <ul v-if="myIdle.length" class="profile-idle-table" aria-label="我的闲置记录">
              <li v-for="row in myIdle" :key="row.id" class="record">
                <div class="record-info">
                  <RouterLink :to="'/idle/detail/' + row.id">{{ row.title }}</RouterLink>
                  <div class="record-meta">
                    <el-tag size="small" :type="['warning','success','danger'][row.auditStatus]">{{ ['待审核','已通过','已驳回'][row.auditStatus] }}</el-tag>
                    <span>{{ ['在架','已预约','已完成','已下架'][row.status] }}</span>
                  </div>
                </div>
                <div class="record-ops">
                  <template v-if="row.status !== 3 && row.status !== 2">
                    <el-button round @click="editIdle(row)">编辑</el-button>
                    <el-button v-if="row.status === 0" text type="danger" @click="offlineIdle(row)">下架</el-button>
                  </template>
                  <el-button v-if="row.status === 3" round type="primary" plain @click="relistIdle(row)">重新上架</el-button>
                </div>
              </li>
            </ul>
            <EmptyBox v-else-if="!recentLoading" description="还没有发布闲置">
              <RouterLink class="btn primary" to="/idle/publish">发布闲置</RouterLink>
            </EmptyBox>
          </el-tab-pane>
          <el-tab-pane label="我的报名" name="signup">
            <RouterLink to="/activity/my-signup" class="record-jump">
              <el-icon><Calendar /></el-icon>我的活动与日程<el-icon><ArrowRight /></el-icon>
            </RouterLink>
          </el-tab-pane>
          <el-tab-pane label="错题本" name="wrong">
            <RouterLink to="/ai/wrong" class="record-jump">
              <el-icon><Collection /></el-icon>前往错题本<el-icon><ArrowRight /></el-icon>
            </RouterLink>
          </el-tab-pane>
          <el-tab-pane label="我的收藏" name="favorite">
            <div v-loading="favLoading" class="record-list">
              <ul v-if="myFavList.length" class="profile-favorite-table" aria-label="我的收藏记录">
                <li v-for="row in myFavList" :key="row.targetType + '-' + row.targetId" class="record">
                  <div class="record-info">
                    <RouterLink v-if="row.title !== '内容已删除'" :to="contentTarget(row.targetType, row.targetId)">{{ row.title }}</RouterLink>
                    <span v-else>{{ row.title }}</span>
                    <div class="record-meta">
                      <el-tag size="small">{{ contentLabels[row.targetType] || row.targetType }}</el-tag>
                      <time :datetime="row.createTime">{{ formatTime(row.createTime) }} 收藏</time>
                    </div>
                  </div>
                  <el-button round @click="removeFav(row)">取消收藏</el-button>
                </li>
              </ul>
              <EmptyBox v-else-if="!favLoading" description="还没有收藏内容，去逛逛吧" />
            </div>
          </el-tab-pane>
          <el-tab-pane label="我的举报" name="report">
            <div v-loading="reportLoading" class="record-list">
              <ul v-if="myReports.length" class="profile-report-table" aria-label="我的举报记录">
                <li v-for="row in myReports" :key="row.id" class="record">
                  <div class="record-info">
                    <strong>{{ reportTargetText(row) }}</strong>
                    <p v-if="row.reason">举报说明：{{ row.reason }}</p>
                    <p v-if="row.handleResult">处理结果：{{ row.handleResult }}</p>
                    <div class="record-meta">
                      <el-tag size="small" :type="row.status === 1 ? 'success' : 'warning'">{{ row.status === 1 ? '已处理' : '待处理' }}</el-tag>
                      <time :datetime="row.createTime">{{ formatTime(row.createTime) }} 提交</time>
                    </div>
                  </div>
                </li>
              </ul>
              <EmptyBox v-else-if="!reportLoading" description="还没有举报记录" />
            </div>
          </el-tab-pane>
        </el-tabs>
      </section>
    </div>

    <!-- 编辑资料弹窗 -->
    <el-dialog class="profile-account-dialog" v-model="editVisible" title="编辑资料" width="min(440px, calc(100vw - 32px))">
      <el-form :model="editForm" label-width="70px">
        <el-form-item label="昵称"><el-input v-model="editForm.nickname" maxlength="32" /></el-form-item>
        <el-form-item label="头像">
          <UploadImg v-model="avatarList" :max="1" />
        </el-form-item>
        <el-form-item label="性别">
          <el-radio-group v-model="editForm.gender">
            <el-radio :value="0">保密</el-radio>
            <el-radio :value="1">男</el-radio>
            <el-radio :value="2">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="手机号"><el-input v-model="editForm.phone" maxlength="11" /></el-form-item>
        <el-form-item label="简介"><el-input v-model="editForm.bio" type="textarea" :rows="2" maxlength="255" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveProfile">保存</el-button>
      </template>
    </el-dialog>

    <!-- 修改密码弹窗 -->
    <el-dialog class="profile-account-dialog" v-model="phoneVisible" title="验证登录手机号" destroy-on-close width="min(440px, calc(100vw - 32px))">
      <PhoneAccountForm purpose="bind" :initial-phone="verifiedPhone || user?.phone" @done="finishBinding" />
    </el-dialog>
    <el-dialog class="profile-account-dialog" v-model="pwdVisible" title="修改密码" width="min(440px, calc(100vw - 32px))">
      <el-form :model="pwdForm" label-width="80px">
        <el-form-item label="原密码"><el-input v-model="pwdForm.oldPassword" type="password" show-password /></el-form-item>
        <el-form-item label="新密码"><el-input v-model="pwdForm.newPassword" type="password" show-password /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="savePassword">确认修改</el-button>
      </template>
    </el-dialog>

    <!-- 学习进度：仅在有数据时单独展示；全 0 时折叠进上方用户卡统计区，不占整块 -->
    <section v-if="hasStudyProgress" class="profile-summary" aria-label="学习进度">
      <div class="summary-group">
        <h2>学习进度</h2>
        <div class="summary-items">
          <div class="summary-item"><span>待复习</span><b>{{ wrongStatsData.pending ?? 0 }}</b></div>
          <div class="summary-item"><span>已掌握</span><b>{{ wrongStatsData.mastered ?? 0 }}</b></div>
          <div class="summary-item"><span>本周复习</span><b>{{ wrongStatsData.weekReviewCount ?? 0 }}</b></div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import PhoneAccountForm from '../login/PhoneAccountForm.vue'
import { phoneOptions, phoneBinding } from '../../api/accountRecovery'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { fromNow, formatTime } from '../../utils/date'
import { Calendar, Collection, Goods, Star, ArrowRight } from '@element-plus/icons-vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import UploadImg from '../../components/UploadImg.vue'
import { useUserStore } from '../../store/user'
import * as userApi from '../../api/user'
import { myIdle as fetchMyIdle, offlineIdle as apiOfflineIdle, relistIdle as apiRelistIdle } from '../../api/idle'
import { useRouter, useRoute } from 'vue-router'
import { wrongStats } from '../../api/wrong'
import { listConversations } from '../../api/chat'
import { myFavorites, unfavorite } from '../../api/favorite'
import { myReports as fetchMyReports } from '../../api/report'
import EmptyBox from '../../components/EmptyBox.vue'
import ItemCard from '../../components/ItemCard.vue'
import { loadOwnerPictures } from '../../utils/ownerPictures'
import { firstContentImage } from '../../utils/content-assets.mjs'
import { messageTarget } from '../../utils/message-navigation.mjs'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const user = computed(() => userStore.userInfo)
// 消息中心跳转审核结果时通过 ?tab=idle 定位到"我的闲置"标签
const profileTabs = ['idle', 'signup', 'wrong', 'favorite', 'report']
const tab = ref('idle')
const profileEntries = [
  { title: '我的闲置', description: '管理已发布的物品', to: { query: { tab: 'idle' }, hash: '#profile-management' }, icon: Goods },
  { title: '我的报名', description: '活动与日程', to: '/activity/my-signup', icon: Calendar },
  { title: '我的错题', description: '复习与薄弱点', to: '/ai/wrong', icon: Collection },
  { title: '我的收藏', description: '查看收藏内容', to: { query: { tab: 'favorite' }, hash: '#profile-management' }, icon: Star },
]
const contentLabels = { idle: '闲置', activity: '活动', post: '动态', lostfound: '失物' }
const myIdle = ref([])
const idleTotal = ref(0)
const myRecentActivities = ref([])
const myRecentPosts = ref([])
const recentLoading = ref(true)
const recent = computed(() => [
  ...myIdle.value.slice(0, 3).map(item => ({
    ...item, type: 'idle', image: firstContentImage(item, 'idle', item.category),
  })),
  ...myRecentActivities.value,
  ...myRecentPosts.value,
].sort((a, b) => String(b.createTime || '').localeCompare(String(a.createTime || ''))).slice(0, 3))
const wrongStatsData = ref({ total: 0, pending: 0, mastered: 0, weekReviewCount: 0 })
const hasStudyProgress = computed(() =>
  ['pending', 'mastered', 'weekReviewCount'].some(k => Number(wrongStatsData.value[k] || 0) > 0))
const conversationCount = ref(0)
const editVisible = ref(false)
const pwdVisible = ref(false)
const phoneVisible = ref(false)
const smsEnabled = ref(false)
const verifiedPhone = ref('')
onMounted(async () => {
  try {
    smsEnabled.value = (await phoneOptions()).enabled
    if (smsEnabled.value) verifiedPhone.value = (await phoneBinding()).phone
  } catch { /* 密码功能仍可使用 */ }
})
function finishBinding(binding) {
  verifiedPhone.value = binding.phone
  phoneVisible.value = false
  ElMessage.success('登录手机号已验证')
}
const saving = ref(false)
const editForm = reactive({ nickname: '', gender: 0, phone: '', bio: '' })
const avatarList = ref([])
const pwdForm = reactive({ oldPassword: '', newPassword: '' })
const myFavList = ref([])
const favLoading = ref(false)
const myReports = ref([])
const reportLoading = ref(false)

watch(tab, (v) => {
  if (v === 'favorite') loadFavorites()
  if (v === 'report') loadReports()
})
watch(() => route.query.tab, value => {
  const selected = profileTabs.includes(value) ? value : 'idle'
  if (selected !== tab.value) tab.value = selected
}, { immediate: true })

function scrollToManagement(to) {
  if (!to.hash) return
  tab.value = to.query.tab
  document.getElementById(to.hash.slice(1))?.scrollIntoView({ block: 'start' })
}

function contentTarget(type, id) {
  return messageTarget({ bizType: type, bizId: id }) || '/profile'
}

async function loadFavorites() {
  favLoading.value = true
  try {
    const res = await myFavorites({ pageNum: 1, pageSize: 50 })
    myFavList.value = res.list
  } finally {
    favLoading.value = false
  }
}

async function removeFav(row) {
  await unfavorite(row.targetType, row.targetId)
  ElMessage.success('已取消收藏')
  loadFavorites()
}

async function loadReports() {
  reportLoading.value = true
  try {
    const res = await fetchMyReports({ pageNum: 1, pageSize: 50 })
    myReports.value = res.list || []
  } finally {
    reportLoading.value = false
  }
}

function reportTargetText(row) {
  const labels = { post: '动态', idle: '闲置', activity: '活动', lostfound: '失物', user: '用户', comment: '评论' }
  return `${labels[row.targetType] || row.targetType || '内容'} #${row.targetId ?? '-'}`
}

onMounted(async () => {
  try {
    await userStore.refresh()
  } catch {
    recentLoading.value = false
    return
  }
  Object.assign(editForm, {
    nickname: user.value?.nickname,
    gender: user.value?.gender ?? 0,
    phone: user.value?.phone,
    bio: user.value?.bio
  })
  avatarList.value = user.value?.avatar ? [user.value.avatar] : []
  const [idle, activities, posts] = await Promise.allSettled([
    loadMyIdle(),
    userApi.userActivities(user.value.id),
    userApi.userPosts(user.value.id),
  ])
  if (idle.status === 'rejected') ElMessage.error(idle.reason?.message || '闲置列表加载失败')
  if (activities.status === 'fulfilled') myRecentActivities.value = activities.value.slice(0, 3)
  if (posts.status === 'fulfilled') myRecentPosts.value = posts.value.slice(0, 3)
  recentLoading.value = false
  try {
    wrongStatsData.value = await wrongStats()
  } catch { /* 未登录等场景静默 */ }
  try {
    const convs = await listConversations()
    conversationCount.value = Array.isArray(convs) ? convs.length : (convs?.list?.length || 0)
  } catch { /* 静默 */ }
})

async function loadMyIdle() {
  const res = await fetchMyIdle({ pageNum: 1, pageSize: 50 })
  myIdle.value = res.list
  myIdle.value.slice(0, 3).forEach(item => loadOwnerPictures(item, 1))
  idleTotal.value = res.total ?? myIdle.value.length
}

async function offlineIdle(row) {
  await apiOfflineIdle(row.id)
  ElMessage.success('已下架')
  loadMyIdle()
}

function editIdle(row) {
  router.push(`/idle/publish?id=${row.id}`)
}

async function relistIdle(row) {
  await apiRelistIdle(row.id)
  ElMessage.success('已重新上架')
  loadMyIdle()
}

async function saveProfile() {
  saving.value = true
  try {
    await userApi.updateProfile({ ...editForm, avatar: avatarList.value[0] || '' })
    await userStore.refresh()
    ElMessage.success('保存成功')
    editVisible.value = false
  } finally {
    saving.value = false
  }
}

async function savePassword() {
  if (!pwdForm.oldPassword || !pwdForm.newPassword) {
    ElMessage.warning('请填写完整')
    return
  }
  saving.value = true
  try {
    await userApi.updatePassword(pwdForm)
    ElMessage.success('密码已修改')
    pwdVisible.value = false
    pwdForm.oldPassword = ''
    pwdForm.newPassword = ''
  } finally {
    saving.value = false
  }
}
</script>

<style scoped src="../user/member.css"></style>
<style scoped>
.profile-sidebar { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
.profile-grid, .profile-management, .profile-summary {
  min-width: 0;
  border-radius: var(--r-lg);
  border: 1px solid var(--line);
  background: var(--surface);
}
.profile-grid { display: grid; padding: 2px 18px; }
.entry-tile {
  display: flex; align-items: center; gap: 10px;
  min-width: 0; padding: 16px 0;
  color: var(--ink); font-size: var(--fs-sm);
}
.entry-tile + .entry-tile { border-top: 1px solid var(--line); }
.entry-tile > .el-icon:first-child { color: var(--brand); font-size: 19px; }
.entry-tile small, .entry-arrow { font-size: var(--fs-xs); color: var(--ink-3); }
.entry-tile small { margin-left: auto; }
.entry-tile:hover, .entry-tile:hover .entry-arrow { color: var(--brand); }
.profile-recent h2, .management-heading { font-size: var(--fs-h3); }
.profile-recent h2 { margin-bottom: 14px; }
.recent-grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 18px; }
.recent-link { min-width: 0; color: inherit; border-radius: var(--r-md); }
.kind { background: var(--surface); border-radius: var(--r-pill); color: var(--ink); font-size: var(--fs-xs); padding: 4px 10px; }
.recent-text-card {
  display: flex; flex-direction: column; gap: 10px;
  min-height: 150px; height: 100%; padding: 16px;
  overflow-wrap: anywhere; border-radius: var(--r-md); background: var(--campus-leaf-soft);
}
.recent-link:nth-child(even) .recent-text-card { background: var(--campus-clay-soft); }
.recent-text-head, .recent-text-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: var(--fs-xs); }
.recent-text-topic { color: var(--brand-strong); }
.recent-text-title, .recent-text-body { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.recent-text-body { color: var(--ink-2); font-size: var(--fs-sm); line-height: 1.65; -webkit-line-clamp: 3; }
.recent-text-foot { color: var(--ink-3); margin-top: auto; justify-content: space-between; }
.recent-link:hover .recent-text-title { color: var(--brand); }
.profile-summary { grid-column: 2; }
.summary-group { min-width: 0; padding: 18px 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 18px; }
.summary-group h2 { font-size: var(--fs-h3); }
.summary-items { display: grid; flex: 1 1 260px; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; }
.summary-item { min-width: 0; text-align: center; border-left: 1px solid var(--line); overflow-wrap: anywhere; }
.summary-item span { font-size: var(--fs-xs); color: var(--ink-3); }
.summary-item b { display: block; font-size: var(--fs-h3); color: var(--brand); }
.profile-management { margin-top: 25px; padding: 20px 24px 10px; scroll-margin-top: 16px; }
.management-heading { margin-bottom: 4px; }
.profile-management :deep(.el-tabs__item) { min-height: 46px; font-size: var(--fs-body); }
.profile-management :deep(.el-tabs__header) { margin-bottom: 3px; }
.profile-management :deep(.el-tabs__item.is-active) { color: var(--brand); font-weight: 650; }
.profile-management :deep(.el-tabs__content) { min-width: 0; }
.record-list { min-height: 90px; }
.record { display: flex; gap: 14px; align-items: center; justify-content: space-between; padding: 16px 0; }
.record + .record { border-top: 1px solid var(--line); }
.record-info { min-width: 0; overflow-wrap: anywhere; }
.record-info > a, .record-info > strong { display: block; font-weight: 620; color: var(--ink); }
.record-info > a:hover { color: var(--brand); }
.record-info p { font-size: var(--fs-sm); margin-top: 5px; color: var(--ink-2); }
.record-meta { display: flex; gap: 10px; margin-top: 7px; flex-wrap: wrap; align-items: center; color: var(--ink-3); font-size: var(--fs-xs); }
.record-ops { display: flex; gap: 5px; }
.record :deep(.el-button) { margin: 0; min-height: var(--ui-control); }
.record-jump { display: flex; align-items: center; gap: 12px; padding: 18px 0; font-weight: 600; color: var(--brand); }
.record-jump > :last-child { margin-left: auto; }
:global(.profile-account-dialog .el-dialog__footer .el-button), :global(.profile-account-dialog .el-input__wrapper) { min-height: 44px; }
:global(.profile-account-dialog .el-dialog__footer) { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
:global(.profile-account-dialog .el-dialog__footer .el-button) { margin: 0; }
@media (max-width: 960px) {
  .profile-grid { grid-template-columns: repeat(4,minmax(0,1fr)); padding: 0 10px; }
  .entry-tile { justify-content: center; }
  .entry-tile + .entry-tile { border-top: 0; }
  .entry-tile small, .entry-tile .entry-arrow { display: none; }
  .profile-sidebar { gap: 12px; }
  .profile-summary { grid-column: 1; }
}
@media (max-width: 640px) {
  .entry-tile { flex-direction: column; gap: 6px; font-size: var(--fs-xs); }
  .recent-grid { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .profile-management { padding: 14px; }
  .profile-management :deep(.el-tabs__item) { padding-inline: 12px; font-size: var(--fs-sm); }
  .record { flex-wrap: wrap; gap: 8px; }
  .record > .el-button, .record-ops { margin-left: auto; }
  .record :deep(.el-button) { min-height: var(--ui-touch); }
  .summary-group { padding: 14px; }
  .summary-item:first-child { border: none; }
}
</style>
