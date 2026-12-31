<template>
  <div class="event-page campus-detail" v-loading="loading">
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/activity" link-text="返回活动列表" @retry="load" />
    <template v-if="act">
      <nav class="detail-breadcrumb" aria-label="面包屑">
        <RouterLink to="/activity">校园活动</RouterLink>
        <CampusIcon name="next" :size="14" />
        <span aria-current="page">活动详情</span>
      </nav>

      <div class="event-detail-layout detail-sheet">
        <div class="detail-cover gallery">
          <el-image v-if="detailImages.length" :src="detailImages[0]" fit="contain" class="detail-cover-img"
            :alt="act.title" :preview-src-list="detailImages" preview-teleported />
          <WtEventArt v-else :item="act" large aria-hidden="true" />
          <span v-if="detailImages.length" class="gallery-label">{{ detailImages.length > 1 ? `共 ${detailImages.length} 张` : '查看原图' }}</span>
        </div>
        <article class="event-overview info">
          <div class="event-host publisher">
            <WtAvatar :size="42" :src="act.publisherAvatar" :name="act.publisherNickname" />
            <span class="host-identity">
              <b>{{ act.publisherNickname || '校园同学' }}</b>
              <small>活动发起方</small>
            </span>
            <button type="button" class="profile-link" @click="goUser(act.userId)">查看主页</button>
          </div>
          <div class="event-detail-heading">
            <div class="head-tags">
              <span class="tag" :class="statusTagCls(act.displayStatus)">{{ statusText }}</span>
              <span v-if="act.category" class="tag tag-category">{{ act.category }}</span>
            </div>
            <h1>{{ act.title }}</h1>
            <p v-if="act.subtitle" class="subtitle">{{ act.subtitle }}</p>
          </div>
          <dl class="event-facts facts">
            <div class="event-fact">
              <dt><CampusIcon name="calendar" />活动时间</dt>
              <dd>
                <time v-if="act.startTime" :datetime="act.startTime">{{ eventTime(act.startTime) }}</time>
                <span v-else>时间待定</span>
                <span v-if="act.endTime" class="event-end">至 <time :datetime="act.endTime">{{ endTime }}</time></span>
              </dd>
            </div>
            <div class="event-fact">
              <dt><CampusIcon name="pin" />活动地点</dt>
              <dd>{{ act.location || '地点待定' }} <PlaceLink :location="act.location" /></dd>
            </div>
          </dl>
          <section class="event-description">
            <h2>活动介绍</h2>
            <p class="desc">{{ act.description?.trim() || '发起方暂未填写活动介绍。' }}</p>
          </section>

          <aside class="event-registration" aria-labelledby="registration-title">
            <div class="event-ticket">
              <div class="ticket-row">
                <h2 id="registration-title" class="campus-heading">{{ act.isOwner ? '活动管理' : '报名参与' }}</h2>
                <div class="registration-count">
                  <span>已通过报名</span>
                  <span><strong>{{ act.memberCount || 0 }}</strong><template v-if="act.maxMembers"> / {{ act.maxMembers }}</template> 人</span>
                </div>
              </div>
              <div v-if="act.maxMembers" class="progress" aria-hidden="true">
                <i :style="{ width: capacityPercent + '%' }"></i>
              </div>
              <div class="ticket-row ticket-meta" v-if="ticketHint || act.signupDeadline">
                <span v-if="ticketHint" class="ticket-hint">{{ ticketHint }}</span>
                <div v-if="act.signupDeadline" class="registration-deadline">
                  报名截止 <time :datetime="act.signupDeadline">{{ eventTime(act.signupDeadline) }}</time>
                </div>
              </div>
            </div>
            <!-- 报名操作区（保留全部原有逻辑） -->
            <div class="stack">
              <!-- 发布者视角：名单管理 + 签到二维码 -->
              <template v-if="act.isOwner">
                <button type="button" class="btn primary" @click="loadMembers()">报名名单管理</button>
                <button type="button" class="btn" @click="showQrcode">签到二维码</button>
              </template>
              <!-- 参与者视角 -->
              <template v-else>
                <button
                  v-if="act.mySignupStatus == null && !waitlistPriority"
                  type="button"
                  class="btn primary"
                  :disabled="!act.canSignup"
                  @click="signupVisible = true"
                >
                  {{ act.canSignup ? '立即报名' : (act.signupDisabledReason || '不可报名') }}
                </button>
                <span v-else-if="act.mySignupStatus === 0" class="ticket-tag warning">报名待审批</span>
                <span v-else-if="act.mySignupStatus === 1" class="ticket-tag success">
                  已通过报名{{ act.signedIn ? '（已签到）' : act.signinOpen ? '（可在活动现场签到）' : '（签到未开放）' }}
                </span>
                <span v-else-if="act.mySignupStatus != null" class="ticket-tag error">报名未通过</span>
                <button v-if="act.mySignupStatus === 1 && !act.signedIn && act.signinOpen" type="button" class="btn primary"
                  @click="signinCode = ''; signinVisible = true">活动签到</button>
                <ActivityWaitlist v-if="userStore.isLoggedIn" :activity-id="id" :signup-status="act.mySignupStatus" :occupied-seats="act.occupiedSeats"
                  @changed="load" @priority="waitlistPriority = $event" />
                <button
                  v-if="act.mySignupStatus === 0 || act.mySignupStatus === 1"
                  type="button"
                  class="btn"
                  :loading="canceling"
                  :disabled="canceling || act.signedIn"
                  @click="doCancelSignup"
                >
                  {{ act.signedIn ? '已签到不可取消' : '取消报名' }}
                </button>
                <button type="button" class="btn" @click="contactPublisher">
                  <CampusIcon name="chat" />联系发布者
                </button>
              </template>
            </div>
          </aside>
          <div class="detail-actions">
            <button type="button" class="text-btn" :class="{ favorited }" :aria-pressed="favorited" @click="toggleFavorite">
              <CampusIcon name="bookmark" :filled="favorited" />{{ favorited ? '已收藏' : '收藏' }}
            </button>
            <button type="button" class="text-btn" @click="reportVisible = true">举报此内容</button>
          </div>
        </article>
      </div>

      <!-- ===== 保留全部弹窗 ===== -->
      <!-- 报名弹窗 -->
      <el-dialog class="activity-detail-dialog" v-model="signupVisible" title="报名活动" width="min(440px, calc(100vw - 24px))">
        <SignupConflictNotice v-if="signupVisible && userStore.isLoggedIn" :activity-id="id"
          @checking="checkingConflicts = $event" />
        <el-input v-model="remark" type="textarea" :rows="3"
                  aria-label="报名说明或组队信息（可选）" placeholder="报名说明/组队信息（如：计科2201张三，求组队）" maxlength="255" />
        <template #footer>
          <el-button @click="signupVisible = false">取消</el-button>
          <el-button type="primary" :loading="signing" :disabled="checkingConflicts" @click="doSignup">确认报名</el-button>
        </template>
      </el-dialog>

      <!-- 名单管理弹窗（发布者） -->
      <el-dialog class="activity-detail-dialog" v-model="membersVisible" title="报名名单" width="min(640px, calc(100vw - 24px))">
        <el-table :data="members" size="small">
          <el-table-column prop="nickname" label="昵称" width="100" />
          <el-table-column prop="studentNo" label="学号" width="110" />
          <el-table-column prop="remark" label="报名说明" min-width="160" show-overflow-tooltip />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag size="small" :type="['warning','success','danger'][row.status]">
                {{ ['待审批','已通过','已拒绝'][row.status] }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="签到" width="70">
            <template #default="{ row }">
              <el-tag v-if="row.signedIn" size="small" type="success">已签</el-tag>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="130">
            <template #default="{ row }">
              <template v-if="row.status === 0">
                <el-button size="small" type="success" link @click="approve(row, true)">通过</el-button>
                <el-button size="small" type="danger" link @click="approve(row, false)">拒绝</el-button>
              </template>
            </template>
          </el-table-column>
        </el-table>
        <div v-if="membersTotal > membersPageSize" class="members-pager">
          <el-pagination
            layout="prev, pager, next"
            :pager-count="5"
            :total="membersTotal"
            :page-size="membersPageSize"
            :current-page="membersPage"
            background
            small
            @current-change="onMembersPageChange"
            hide-on-single-page
          />
        </div>
      </el-dialog>

      <!-- 签到二维码弹窗 -->
      <el-dialog class="activity-detail-dialog" v-model="qrVisible" title="活动签到" width="min(420px, calc(100vw - 24px))">
        <el-alert type="success" :closable="false" title="参与者可扫码，或复制签到内容到活动详情页提交。" />
        <div class="qr-code-wrap">
          <img v-if="qrImage" :src="qrImage" class="qr-code" alt="活动签到二维码" />
        </div>
        <div class="qr-content">{{ qrContent }}</div>
        <p class="qr-tip">如扫码不便，可复制上方签到内容手动录入。</p>
      </el-dialog>

      <el-dialog class="activity-detail-dialog" v-model="signinVisible" title="提交活动签到" width="min(420px, calc(100vw - 24px))">
        <form @submit.prevent="submitSignin">
          <SigninScanner v-if="signinVisible" :activity-id="id" @read="signinCode = $event" />
          <label for="activity-signin-code">签到内容</label>
          <el-input id="activity-signin-code" v-model.trim="signinCode" placeholder="粘贴发布者提供的签到内容" />
          <el-button type="primary" native-type="submit" :loading="submittingSignin" style="margin-top: 12px">确认签到</el-button>
        </form>
      </el-dialog>

      <!-- 举报弹窗 -->
      <el-dialog class="activity-detail-dialog" v-model="reportVisible" title="举报该活动" width="min(440px, calc(100vw - 24px))">
        <el-select v-model="reportReasonType" aria-label="举报原因类型" style="width: 100%; margin-bottom: 10px">
          <el-option label="虚假/欺诈信息" value="欺诈" />
          <el-option label="违规内容" value="违规" />
          <el-option label="广告骚扰" value="广告" />
          <el-option label="其他" value="其他" />
        </el-select>
        <el-input v-model="reportReason" type="textarea" :rows="3" maxlength="500" aria-label="举报补充说明（可选）" placeholder="补充说明（可空）" />
        <template #footer>
          <el-button @click="reportVisible = false">取消</el-button>
          <el-button type="primary" @click="doReport">提交举报</el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>

<script setup>
import PlaceLink from '../../components/PlaceLink.vue'
import SigninScanner from './components/SigninScanner.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import WtAvatar from '../../components/wt/WtAvatar.vue'
import { scheduleTransition } from '../../../../shared/activity-time.mjs'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import QRCode from 'qrcode'
import dayjs from 'dayjs'
import WtEventArt from '../../components/wt/WtEventArt.vue'
import WtDetailState from '../../components/wt/WtDetailState.vue'
import { detailState } from '../../utils/detailState.mjs'
import SignupConflictNotice from './components/SignupConflictNotice.vue'
import ActivityWaitlist from './components/ActivityWaitlist.vue'
import { useRoute, useRouter } from 'vue-router'
import { activityDetail, signupActivity, cancelActivitySignup, activityMembers, handleMember, signinQrcode, signinActivity } from '../../api/activity'
import { submitReport } from '../../api/report'
import { favoriteStatus, favorite, unfavorite } from '../../api/favorite'
import { loadOwnerPictures } from '../../utils/ownerPictures'
import { normalizeImages } from '../../utils/image'
import { normalizeSigninQrContent, parseSigninQrContent } from '../../utils/signinQr.mjs'
import { useUserStore } from '../../store/user'
import { startChat } from '../../utils/startChat'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const id = Number(route.params.id)
const act = ref(null)
const detailImages = computed(() => normalizeImages(act.value))
const loading = ref(false)
const loadError = ref('')
const state = reactive({ missing: true, title: '', description: '', retryable: false })
const signupVisible = ref(false)
const remark = ref('')
const signing = ref(false)
const checkingConflicts = ref(false)
const waitlistPriority = ref(false)
const canceling = ref(false)
const membersVisible = ref(false)
const members = ref([])
const membersTotal = ref(0)
const membersPage = ref(1)
const membersPageSize = 10
const qrVisible = ref(false)
const signinVisible = ref(false)
const signinCode = ref('')
const submittingSignin = ref(false)
const qrContent = ref('')
const qrImage = ref('')
const reportVisible = ref(false)
const reportReasonType = ref('违规')
const reportReason = ref('')
const favorited = ref(false)

const STATUS_TEXT = ['报名中', '已满', '已结束', '已下架']
const statusText = computed(() => act.value?.displayStatusText || STATUS_TEXT[act.value?.status] || '报名中')

function statusTagCls(s) {
  return ['tag-success', 'tag-warning', 'tag-muted', 'tag-muted', 'tag-muted', 'tag-error'][s ?? 0] || 'tag-muted'
}

function eventTime(value) {
  return dayjs(value).format('YYYY年M月D日 HH:mm')
}

const endTime = computed(() => {
  const end = dayjs(act.value.endTime)
  return act.value.startTime && end.isSame(dayjs(act.value.startTime), 'day')
    ? end.format('HH:mm')
    : eventTime(act.value.endTime)
})
const occupiedSeats = computed(() => Number(act.value?.occupiedSeats ?? act.value?.memberCount) || 0)
const capacityPercent = computed(() => {
  const max = Number(act.value?.maxMembers)
  if (!max) return 0
  return Math.min(Math.round(occupiedSeats.value / max * 100), 100)
})
const ticketHint = computed(() => {
  if (!act.value) return ''
  const pending = occupiedSeats.value - (Number(act.value.memberCount) || 0)
  if (!act.value.canSignup) return pending > 0 && act.value.displayStatus === 1 ? `另有 ${pending} 人待审批，名额已占满` : ''
  const max = Number(act.value.maxMembers)
  return max > 0 ? `剩余 ${Math.max(0, max - occupiedSeats.value)} 个名额` : '人数不限'
})

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    act.value = await activityDetail(id, { silent: true })
    if (act.value.isOwner) loadOwnerPictures(act.value)
    if (userStore.isLoggedIn) {
      favorited.value = await favoriteStatus('activity', id)
    }
  } catch (error) {
    act.value = null
    Object.assign(state, detailState(error, '活动不存在或已下线', '它可能已被删除、下架，或者链接不完整。'))
    loadError.value = state.description
  } finally {
    loading.value = false
  }
}

async function toggleFavorite() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  if (favorited.value) {
    await unfavorite('activity', id)
    favorited.value = false
    ElMessage.success('已取消收藏')
  } else {
    await favorite('activity', id)
    favorited.value = true
    ElMessage.success('收藏成功')
  }
}

async function doSignup() {
  if (signing.value || checkingConflicts.value) return
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  signing.value = true
  try {
    await signupActivity(id, { remark: remark.value })
    ElMessage.success('报名已提交，等待发布者审批')
    signupVisible.value = false
    await load()
  } catch (error) {
    if (/人数已满|空位优先/.test(error.message)) {
      signupVisible.value = false
      await load()
    }
  } finally {
    signing.value = false
  }
}

async function doCancelSignup() {
  if (canceling.value) return
  try {
    await ElMessageBox.confirm('确定取消该活动的报名吗？', '取消报名', { type: 'warning' })
  } catch {
    return
  }
  canceling.value = true
  try {
    await cancelActivitySignup(id)
    ElMessage.success('已取消报名')
    load()
  } finally {
    canceling.value = false
  }
}

async function loadMembers(page = membersPage.value) {
  const res = await activityMembers(id, { pageNum: page, pageSize: membersPageSize })
  members.value = res?.list || []
  membersTotal.value = res?.total || 0
  membersPage.value = page
  membersVisible.value = true
}

function onMembersPageChange(page) {
  loadMembers(page)
}

async function approve(row, ok) {
  await handleMember(row.id, ok)
  ElMessage.success(ok ? '已通过' : '已拒绝')
  loadMembers(membersPage.value)
  load()
}
async function submitSignin() {
  if (submittingSignin.value) return
  const code = parseSigninQrContent(signinCode.value)
  if (!code || code.activityId !== id) {
    ElMessage.warning('请输入本活动的有效签到内容')
    return
  }
  submittingSignin.value = true
  try {
    await signinActivity(id, code.token)
    signinVisible.value = false
    signinCode.value = ''
    ElMessage.success('签到成功')
    await load()
  } finally {
    submittingSignin.value = false
  }
}

async function showQrcode() {
  const res = await signinQrcode(id)
  const content = normalizeSigninQrContent(res)
  if (!content) {
    ElMessage.error('签到内容生成失败，请重试')
    return
  }
  qrContent.value = content
  qrImage.value = await QRCode.toDataURL(content, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M'
  })
  qrVisible.value = true
}

function goUser(uid) {
  if (!uid) return
  if (Number(uid) === Number(userStore.userInfo?.id)) router.push('/profile')
  else router.push(`/user/${uid}`)
}

async function contactPublisher() {
  await startChat(router, userStore, act.value?.userId, { type: 'activity', id, title: act.value?.title })
}

async function doReport() {
  if (!userStore.isLoggedIn) {
    router.push('/login')
    return
  }
  await submitReport({ targetType: 'activity', targetId: id, reasonType: reportReasonType.value, reason: reportReason.value })
  ElMessage.success('举报已提交')
  reportVisible.value = false
}

watch(act, (item, _, cleanup) => {
  if (item) cleanup(scheduleTransition([item], load))
})
onMounted(load)
</script>

<style scoped src="../../styles/campus-detail.css"></style>

<style scoped>
.detail-cover .detail-cover-img { bottom: 42px; height: calc(100% - 42px); }
.detail-cover .gallery-label { bottom: 7px; }
.event-end { margin-inline-start: 5px; }
.event-description h2 { margin: 0 0 6px; font-size: 16px; }
.event-ticket { padding-top: 18px; border-top: 1px dashed var(--line-strong); }
.ticket-row, .registration-count { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; align-items: center; }
.ticket-row h2 { margin: 0; font-size: 19px; }
.registration-count { font-size: 13px; color: var(--ink-2); gap: 5px; }
.registration-count strong { color: var(--brand); font-size: 22px; font-variant-numeric: tabular-nums; }
.progress { height: 7px; margin-top: 10px; overflow: hidden; border-radius: var(--r-pill); background: var(--surface-3); }
.progress > i { display: block; height: 100%; background: var(--brand); border-radius: inherit; }
.ticket-meta { margin-top: 9px; font-size: 13px; color: var(--ink-3); }
.ticket-hint { color: var(--brand-strong); font-weight: 600; }
.registration-deadline time { color: var(--ink-2); }
.stack { margin-top: 18px; }
.stack .btn:disabled { background: var(--surface-3); border-color: var(--line); color: var(--ink-3); }
.stack :deep(.waitlist-actions .el-button) { min-height: var(--ui-touch); }
.stack > :deep(.waitlist-actions), .ticket-tag { flex: 1 0 100%; }
.ticket-tag { display: inline-flex; justify-content: center; align-items: center; min-height: var(--ui-touch); padding: 8px 14px; border-radius: var(--r-sm); font-size: var(--fs-sm); font-weight: 550; text-align: center; }
.ticket-tag.warning { background: var(--warning-soft); color: var(--campus-clay); }
.ticket-tag.success { background: var(--success-soft); color: var(--success); }
.ticket-tag.error { background: var(--error-soft); color: var(--error); }

.qr-code-wrap { display: flex; justify-content: center; padding: 20px 0 8px; }
.qr-code { width: min(240px, 100%); height: auto; aspect-ratio: 1; border-radius: 8px; }
.qr-content { word-break: break-all; background: var(--surface-2); padding: 12px; border-radius: var(--r-xs); margin-top: 12px; font-family: var(--font-mono); }
.qr-tip { font-size: var(--fs-xs); color: var(--ink-3); margin-top: 8px; }
.members-pager { display: flex; justify-content: center; flex-wrap: wrap; margin-top: 12px; }
:global(.activity-detail-dialog .el-dialog__footer .el-button) { min-height: 44px; }
:global(.activity-detail-dialog .el-dialog__body > form .el-button) { min-height: 44px; }
@container (max-width: 760px) {
  .detail-cover { aspect-ratio: 1.9; }
  .event-description h2 { display: none; }
  .event-ticket { padding-top: 12px; }
  .stack { margin-top: 12px; }
}
</style>
