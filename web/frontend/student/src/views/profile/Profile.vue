<template>
  <WtPageHeader title="个人中心" subtitle="管理你的资料、发布和学习记录。" />

  <div class="profile">
    <section class="profile-banner" aria-label="个人资料">
      <el-avatar :size="76" :src="user?.avatar" class="banner-avatar">{{ user?.nickname?.charAt(0) }}</el-avatar>
      <div class="banner-info">
        <h2>{{ user?.nickname || '校园同学' }}</h2>
        <p class="banner-id">学号 {{ user?.studentNo || '未绑定' }} · {{ user?.phone ? '手机 ' + user?.phone : '未绑定手机' }}</p>
        <div class="banner-tags">
          <span v-if="user?.avatar" class="banner-tag tag-brand">已设头像</span>
          <span v-if="user?.phone" class="banner-tag tag-success">资料手机号已填写</span>
          <span v-if="user?.bio" class="banner-tag tag-info">已写简介</span>
        </div>
      </div>
      <div class="banner-stats" aria-label="个人数据概览">
        <div><b>{{ idleTotal }}</b><small>闲置发布</small></div>
        <div><b>{{ wrongStatsData.total ?? 0 }}</b><small>累计错题</small></div>
        <div><b>{{ conversationCount }}</b><small>私信会话</small></div>
      </div>
      <div class="banner-ops">
        <el-button @click="editVisible = true">编辑资料</el-button>
        <el-button v-if="smsEnabled" @click="phoneVisible = true">{{ verifiedPhone ? '更换登录手机号' : '验证登录手机号' }}</el-button>
        <el-button @click="pwdVisible = true">修改密码</el-button>
      </div>
    </section>

    <nav class="profile-grid" aria-label="个人中心快捷入口">
      <RouterLink v-for="entry in profileEntries" :key="entry.title" class="entry-tile" :to="entry.to" @click="scrollToManagement(entry.to.hash)">
        <span class="entry-icon"><el-icon><component :is="entry.icon" /></el-icon></span>
        <b>{{ entry.title }}</b>
        <small>{{ entry.description }}</small>
      </RouterLink>
    </nav>

    <section class="profile-recent" aria-labelledby="profile-recent-title">
      <h2 id="profile-recent-title">我的近期发布</h2>
      <p>你发布的活动、闲置与动态。</p>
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
          <ItemCard v-else :cover="item.image" :module="item.type === 'post' ? '' : item.type" :category="item.category"
            :title="item.title" :time="item.createTime">
            <template #badge><el-tag size="small">{{ contentLabels[item.type] }}</el-tag></template>
          </ItemCard>
        </RouterLink>
      </div>
      <EmptyBox v-else-if="!recentLoading" description="暂无近期发布" />
    </section>

    <el-card id="profile-management" class="profile-management">
      <h2 class="management-heading">我的记录</h2>
      <el-tabs v-model="tab">
        <el-tab-pane label="我的闲置" name="idle">
          <el-table class="profile-idle-table" aria-label="我的闲置记录" :scrollbar-tabindex="0" :data="myIdle" size="small">
            <el-table-column prop="title" label="标题" min-width="160" class-name="profile-long-cell" show-overflow-tooltip>
              <template #default="{ row }">
                <router-link :to="`/idle/detail/${row.id}`">{{ row.title }}</router-link>
              </template>
            </el-table-column>
            <el-table-column label="审核" width="90">
              <template #default="{ row }">
                <el-tag size="small" :type="['warning','success','danger'][row.auditStatus]">
                  {{ ['待审核','已通过','已驳回'][row.auditStatus] }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">{{ ['在架','已预约','已完成','已下架'][row.status] }}</template>
            </el-table-column>
            <el-table-column label="操作" width="170">
              <template #default="{ row }">
                <template v-if="row.status !== 3 && row.status !== 2">
                  <el-button size="small" link type="primary" @click="editIdle(row)">编辑</el-button>
                  <el-button v-if="row.status === 0" size="small" link type="danger" @click="offlineIdle(row)">下架</el-button>
                </template>
                <el-button v-if="row.status === 3" size="small" link type="success" @click="relistIdle(row)">重新上架</el-button>
                <span v-if="row.status === 2" style="color: var(--ink-3); font-size: 12px">已完成</span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="我的报名" name="signup">
          <el-button text type="primary" @click="$router.push('/activity/my-signup')">前往「我的活动」查看 ›</el-button>
        </el-tab-pane>
        <el-tab-pane label="错题本" name="wrong">
          <el-button text type="primary" @click="$router.push('/ai/wrong')">前往错题本 ›</el-button>
        </el-tab-pane>
        <el-tab-pane label="我的收藏" name="favorite">
          <div v-loading="favLoading" style="min-height: 80px">
            <el-table class="profile-favorite-table" aria-label="我的收藏记录" :scrollbar-tabindex="0" :data="myFavList" size="small" v-if="myFavList.length">
              <el-table-column label="类型" width="90">
                <template #default="{ row }">
                  <el-tag size="small">{{ { activity: '活动', idle: '闲置', lostfound: '失物', post: '动态' }[row.targetType] || row.targetType }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="title" label="标题" min-width="200" class-name="profile-long-cell" show-overflow-tooltip>
                <template #default="{ row }">
                  <RouterLink v-if="row.title !== '内容已删除'" :to="contentTarget(row.targetType, row.targetId)">{{ row.title }}</RouterLink>
                  <span v-else style="color: var(--ink-3)">{{ row.title }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="createTime" label="收藏时间" width="160">
                <template #default="{ row }">{{ (row.createTime || '').replace('T', ' ').slice(0, 16) }}</template>
              </el-table-column>
              <el-table-column label="操作" width="90">
                <template #default="{ row }">
                  <el-button size="small" link type="danger" @click="removeFav(row)">取消收藏</el-button>
                </template>
              </el-table-column>
            </el-table>
            <EmptyBox v-else-if="!favLoading" description="还没有收藏内容，去逛逛吧" />
          </div>
        </el-tab-pane>
        <el-tab-pane label="我的举报" name="report">
          <div v-loading="reportLoading" style="min-height: 80px">
            <el-table v-if="myReports.length" class="profile-report-table" aria-label="我的举报记录" :scrollbar-tabindex="0" :data="myReports" size="small">
              <el-table-column label="对象" min-width="150">
                <template #default="{ row }">{{ reportTargetText(row) }}</template>
              </el-table-column>
              <el-table-column prop="reason" label="举报说明" min-width="180" class-name="profile-long-cell" show-overflow-tooltip />
              <el-table-column label="状态" width="100">
                <template #default="{ row }">
                  <el-tag size="small" :type="row.status === 1 ? 'success' : 'warning'">{{ row.status === 1 ? '已处理' : '待处理' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="handleResult" label="处理结果" min-width="180" class-name="profile-long-cell" show-overflow-tooltip />
              <el-table-column prop="createTime" label="提交时间" width="160">
                <template #default="{ row }">{{ (row.createTime || '').replace('T', ' ').slice(0, 16) }}</template>
              </el-table-column>
            </el-table>
            <EmptyBox v-else-if="!reportLoading" description="还没有举报记录" />
          </div>
        </el-tab-pane>
      </el-tabs>
    </el-card>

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
import { fromNow } from '../../utils/date'
import { Calendar, Collection, Goods, Star } from '@element-plus/icons-vue'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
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
const contentLabels = { idle: '闲置', activity: '活动', post: '动态' }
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

function scrollToManagement(hash) {
  if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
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

<style scoped>
.profile { display: grid; gap: var(--s-4); min-width: 0; }
.profile-banner {
  display: grid; grid-template-columns: 76px minmax(0, 1fr) minmax(0, 320px); align-items: center; gap: var(--s-4);
  padding: 20px 24px; border: 1px solid var(--line); border-radius: var(--r-lg); color: var(--ink);
  background: linear-gradient(115deg, var(--campus-warm), var(--surface) 72%); box-shadow: var(--shadow-sm);
}
.banner-avatar { background: var(--brand-soft); color: var(--brand-strong); font-weight: 700; flex: none; border: 2px solid var(--surface); }
.banner-info { min-width: 0; overflow-wrap: anywhere; }
.banner-info h2 { margin: 0 0 6px; font-size: var(--fs-h2); font-weight: 700; line-height: 1.4; }
.banner-id { margin: 0 0 var(--s-2); color: var(--ink-3); font-size: var(--fs-sm); }
.banner-tags, .banner-ops { display: flex; align-items: center; gap: var(--s-2); flex-wrap: wrap; }
.banner-tag { padding: 4px 9px; border-radius: var(--r-pill); background: var(--surface-2); color: var(--ink-2); font-size: var(--fs-xs); font-weight: 600; }
.banner-tag.tag-brand { background: var(--brand-soft); color: var(--brand-strong); }
.banner-tag.tag-success { background: var(--success-soft); color: var(--success); }
.banner-tag.tag-info { background: var(--info-soft); color: var(--info-strong); }
.banner-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; text-align: center; padding: 12px 4px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); }
.banner-stats > div { min-width: 0; padding: 0 4px; border-inline-start: 1px solid var(--line); }
.banner-stats > div:first-child { border-inline-start: 0; }
.banner-stats b, .banner-stats small { display: block; overflow-wrap: anywhere; }
.banner-stats b { font-size: var(--fs-h2); color: var(--brand-strong); font-variant-numeric: tabular-nums; }
.banner-stats small { font-size: var(--fs-xs); color: var(--ink-3); }
.banner-ops { grid-column: 2 / -1; justify-content: flex-end; }
.banner-ops :deep(.el-button) { border-radius: var(--r-sm); min-height: var(--ui-touch, 44px); margin: 0; font-size: var(--fs-sm); color: var(--ink); }
.banner-ops :deep(.el-button:hover) { border-color: var(--brand-line); color: var(--brand-strong); background: var(--brand-soft); }

.profile-grid, .recent-grid { display: grid; gap: 12px; }
.profile-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.recent-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.entry-tile, .recent-link { color: inherit; text-decoration: none; border-radius: var(--r-md); min-width: 0; }
.entry-tile { display: flex; flex-direction: column; gap: 6px; padding: 16px 18px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-sm); overflow-wrap: anywhere; }
.entry-tile:hover { border-color: var(--brand-line); }
.entry-tile:focus-visible, .recent-link:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }
.entry-tile b { font-size: var(--fs-body); font-weight: 650; }
.entry-tile small, .profile-recent > p { color: var(--ink-3); font-size: var(--fs-xs); line-height: 1.55; }
.entry-icon { width: 40px; height: 40px; display: grid; place-items: center; color: var(--brand-strong); background: var(--brand-soft); border-radius: var(--r-sm); font-size: 20px; }
.entry-tile:nth-child(2) .entry-icon { color: var(--campus-leaf); background: var(--campus-leaf-soft); }
.entry-tile:nth-child(3) .entry-icon { color: var(--campus-clay); background: var(--campus-clay-soft); }
.profile-recent h2 { margin: 4px 0; font-size: var(--fs-h2); }
.profile-recent > p { margin: 0 0 12px; }
.recent-text-card {
  display: flex; flex-direction: column; gap: 9px; height: 100%; min-height: 150px; padding: 14px 16px 12px;
  border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); transition: border-color .2s, box-shadow .2s; overflow-wrap: anywhere;
}
.recent-link:hover .recent-text-card { border-color: var(--brand-line); box-shadow: var(--shadow-sm); }
.recent-text-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.recent-text-topic { color: var(--brand-strong); font-size: var(--fs-xs); font-weight: 600; }
.recent-text-title { color: var(--ink); font-size: var(--fs-body); line-height: 1.4; overflow-wrap: anywhere; }
.recent-text-body { margin: 0; color: var(--ink-2); font-size: var(--fs-sm); line-height: 1.65; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.recent-text-foot { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-top: auto; }
.recent-text-extra, .recent-text-time { color: var(--ink-3); font-size: var(--fs-xs); }
.recent-link :deep(.content-photo) { aspect-ratio: 16 / 9; max-height: 180px; }
.recent-link :deep(.desc:empty) { display: none; }
.recent-link :deep(.item-card) { height: 100%; border-radius: var(--r-md); border-color: var(--line); }

.profile-summary { min-width: 0; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); }
.summary-group { min-width: 0; padding: 16px 20px; }
.summary-group h2 { margin: 0 0 var(--s-3); color: var(--ink); font-size: var(--fs-h3); font-weight: 650; }
.summary-items { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.summary-item { display: grid; gap: 4px; min-width: 0; padding: 10px 12px; background: var(--surface-2); border-radius: var(--r-sm); overflow-wrap: anywhere; }
.summary-item span { color: var(--ink-3); font-size: var(--fs-xs); }
.summary-item b { color: var(--campus-leaf); font-size: var(--fs-h3); font-variant-numeric: tabular-nums; }

.profile-management { min-width: 0; border-radius: var(--r-lg); scroll-margin-top: 88px; }
.management-heading { margin: 8px 0 4px; font-size: var(--fs-h3); color: var(--ink); }
.profile-management :deep(.el-card__body) { min-width: 0; padding: 12px 20px 20px; }
.profile-management :deep(.el-tabs__nav-wrap) { max-width: 100%; }
.profile-management :deep(.el-tabs__item) { min-height: var(--ui-touch, 44px); color: var(--ink-2); font-size: var(--fs-sm); }
.profile-management :deep(.el-tabs__item.is-active) { color: var(--brand-strong); font-weight: 600; }
.profile-management :deep(.el-tabs__content) { min-width: 0; }
.profile-management :deep(.el-table) { max-width: 100%; border: 1px solid var(--line); border-radius: var(--r-sm); }
.profile-management :deep(.el-table__inner-wrapper) { min-width: 0; }
.profile-management :deep(.el-button) { min-height: var(--ui-touch, 44px); }
.profile-management :deep(.el-table .cell .el-button) { min-height: 36px; }
.profile-management :deep(.profile-long-cell .cell) { white-space: normal; overflow-wrap: anywhere; line-height: 1.55; }
.profile-management :deep(.el-table .cell a) { color: var(--brand-strong); font-weight: 550; }
:global(.profile-account-dialog .el-dialog__footer .el-button), :global(.profile-account-dialog .el-input__wrapper) { min-height: 44px; }
:global(.profile-account-dialog .el-dialog__footer) { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
:global(.profile-account-dialog .el-dialog__footer .el-button) { margin: 0; }
@media (max-width: 900px) {
  .profile-banner { grid-template-columns: 68px minmax(0, 1fr); padding: 18px 20px; }
  .banner-avatar { width: 68px !important; height: 68px !important; }
  .banner-stats, .banner-ops { grid-column: 1 / -1; }
  .banner-ops { justify-content: flex-start; }
}
@media (max-width: 640px) {
  .profile { gap: var(--s-3); }
  .profile-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .entry-tile { padding: 12px 14px; }
  .recent-grid { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .profile-banner { grid-template-columns: 56px minmax(0, 1fr); gap: 10px 12px; padding: 14px; }
  .banner-avatar { width: 56px !important; height: 56px !important; }
  .banner-info h2 { font-size: var(--fs-h3); }
  .banner-stats { padding: 8px 4px; }
  .banner-stats b { font-size: var(--fs-h3); }
  .banner-ops { grid-column: 1 / -1; }
  .banner-ops :deep(.el-button) { flex: 1 1 105px; }
  .summary-group { padding: 14px; }
  .summary-items { gap: 6px; }
  .summary-item { padding: 9px 8px; }
  .summary-item b { font-size: var(--fs-body); }
  .profile-management :deep(.el-card__body) { padding: 8px 12px 14px; }
  .profile-management :deep(.el-tabs__nav) { min-width: max-content; white-space: nowrap; }
  .profile-management :deep(.el-tabs__nav-scroll) { overflow-x: auto; scrollbar-width: none; }
  .profile-management :deep(.el-tabs__nav-wrap::after) { display: none; }
  .profile-management :deep(.el-table .cell .el-button) { min-height: var(--ui-touch, 44px); }
}
</style>
