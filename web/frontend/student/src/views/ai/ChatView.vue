<template>
  <AssistantShell class="student-assistant" :data-scene="tab" ref="assistantShell" v-model:mode="tab" v-model:question="question" :tabs="sceneTabs"
    :title="sceneTitle" :subtitle="sceneSubtitle" :sessions="sessions" :active-id="currentSession?.id"
    :placeholder="placeholder" :prompts="!messages.length && tab !== 'pdf' ? quickPrompts : []"
    :empty-title="!messages.length && !asking && !switching ? welcomeTitle : ''" :empty-description="welcomeDescription"
    :busy="asking || switching" :footnote="tab === 'guide' ? '日程与报名信息来自平台，实时状态以详情页为准。' : 'AI 回答由 DeepSeek 生成，关键信息请自行核对。'"
    @new-session="newSession" @select-session="switchSession" @send="send" @prompt="askQuick">
    <template #session-actions="{ session }">
      <el-dropdown size="small" aria-label="会话操作" @command="(cmd) => onSessionCmd(cmd, session)" @click.stop>
        <el-icon class="s-more" aria-label="会话操作"><MoreFilled /></el-icon>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="rename">重命名</el-dropdown-item>
            <el-dropdown-item command="delete">删除</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </template>
    <template #empty-sessions>
      <WtEmptyState type="empty" title="暂无会话" description="点击上方新建一个对话" />
    </template>
    <template #toolbar>
      <div v-if="tab === 'pdf'" class="pdf-bar">
        <el-upload :disabled="pdfUploading" :show-file-list="false" :http-request="doPdfUpload" accept=".pdf">
          <el-button :loading="pdfUploading">上传PDF课件</el-button>
        </el-upload>
        <span v-if="pdfDoc" class="pdf-info">{{ pdfDoc.fileName }}（{{ pdfDoc.status === 1 ? pdfDoc.pageCount + ' 页，' : '' }}{{ pdfIndexLabel }}）</span>
        <span v-else class="pdf-tip">上传可选中文字的 PDF，向课件提问。</span>
        <el-button v-if="pdfIndex?.state === 'PAUSED'" text @click="refreshPdf">刷新状态</el-button>
        <el-button v-else-if="pdfDoc?.status === 2 && pdfDoc.attempts" text @click="retryParse">重试解析</el-button>
        <el-button v-else-if="pdfIndex?.state === 'FAILED'" text @click="startPdfIndex(pdfDoc)">重试索引</el-button>
        <el-button v-else-if="pdfIndex?.state === 'READY'" text @click="startPdfIndex(pdfDoc, true)">重建索引</el-button>
      </div>
    </template>
    <template v-for="(m, i) in messages" :key="i">
      <AssistantBubble :role="m.role" :content="m.content" :streaming="m.streaming"
        :render-markdown="renderMarkdown" :nickname="userStore.userInfo?.nickname || '我'" :user-avatar="campusAvatar(userStore.userInfo?.avatar, userStore.userInfo?.nickname)" />
      <div v-if="m.source === 'faq'" class="faq-badge">标准答案 · FAQ</div>
      <Briefing v-if="m.week" :week="m.week" in-chat :signup="capabilities.enabled" :busy="asking || switching"
        @prepare="prepareFromAgenda" />
      <RouterLink v-else-if="m.agendaUnavailable" to="/activity/my-signup?tab=schedule">前往日程重试</RouterLink>
      <AssistantCard v-if="m.guideUnavailable">
        <div class="guide-fallback-links" aria-label="继续使用校园服务">
          <RouterLink to="/activity/publish">发布活动</RouterLink>
          <RouterLink :to="{ name: 'MySignup', query: { tab: 'published' } }">查看我的活动</RouterLink>
          <RouterLink to="/idle">查找闲置</RouterLink>
          <RouterLink to="/idle/appointments">查看我的预约</RouterLink>
        </div>
      </AssistantCard>
      <IdleGuideCards v-if="m.idleItems?.length" :items="m.idleItems" :contacting="contactingIdle" :numbered="m.idleSearch"
        @contact="contactIdle" />
      <AssistantCard v-for="resource in m.resources || []" :key="`${resource.kind}-${resource.id}`" class="resource-card">
        <strong>{{ resource.title }}</strong>
        <p class="section-sub">{{ resourceLabel(resource) }}<template v-if="resource.subtitle"> · {{ resource.subtitle }}</template></p>
        <RouterLink :to="resourceRoute(resource)">{{ resource.kind === 'partner' ? '查看发布者主页' : '打开原帖' }}</RouterLink>
      </AssistantCard>
      <PublishDraftCard v-for="(draft, index) in m.idleDrafts || []" :key="draft.id"
        :draft="draft" kind="idle" @submitted="m.idleDrafts[index] = $event" />
      <AssistantCard v-for="appointment in m.idleAppointments || []" :key="appointment.id" class="idle-appointment-card">
        <strong>确认预约互换</strong>
        <p>{{ appointment.itemTitle }}</p>
        <p v-if="appointment.state === 'SUBMITTED' && appointment.remark" class="section-sub">留言：{{ appointment.remark }}</p>
        <p v-if="appointment.state === 'SUBMITTED'" role="status">{{ appointmentStatus(appointment.appointmentStatus) }}</p>
        <p v-else-if="appointment.state === 'EXPIRED'" role="status">预约确认卡已过期，请重新发起。</p>
        <p v-else-if="appointment.state === 'CHANGED'" role="status">物品信息或状态已变化，请重新查询。</p>
        <template v-else>
          <label class="action-note">预约留言
            <el-input :model-value="appointment.editedRemark ?? appointment.remark ?? ''" type="textarea" maxlength="200"
              :disabled="appointment.sending" @update:model-value="appointment.editedRemark = $event" />
          </label>
          <el-button type="primary" :loading="appointment.sending" @click="confirmAppointment(appointment)">
            确认预约
          </el-button>
        </template>
      </AssistantCard>
      <CampusDraftCard v-for="(draft, index) in m.campusDrafts || []" :key="draft.id"
        :draft="draft" @submitted="m.campusDrafts[index] = $event" />
      <AssistantCitations :sources="m.citations" @open="openCitation" />
      <PublishDraftCard v-for="(draft, index) in m.activityDrafts || []" :key="draft.id"
        :draft="draft" kind="activity" @submitted="m.activityDrafts[index] = $event" />
      <AssistantCard v-for="action in m.actions || []" :key="action.id" class="activity-confirm-card">
        <strong>确认活动报名</strong>
        <p>{{ action.activityTitle }}</p>
        <p v-if="action.result === 'SUBMITTED' && action.remark" class="section-sub">备注：{{ action.remark }}</p>
        <p v-if="action.result === 'SUBMITTED'" role="status"><span>报名已提交，等待审核。</span><RouterLink :to="'/activity/detail/' + action.activityId">查看活动</RouterLink></p>
        <p v-else-if="action.result === 'EXPIRED'" role="status">确认卡已过期，请重新发起报名。</p>
        <template v-else>
          <label class="action-note">报名备注
            <el-input :model-value="action.editedRemark ?? action.remark ?? ''" type="textarea" maxlength="255"
              :disabled="action.sending" @update:model-value="action.editedRemark = $event" />
          </label>
          <SignupConflictNotice :activity-id="action.activityId" @checking="action.checkingConflicts = $event" />
          <el-button type="primary" :loading="action.sending" :disabled="action.checkingConflicts" @click="confirmAction(action)">
            确认提交报名
          </el-button>
        </template>
      </AssistantCard>
    </template>
  </AssistantShell>
</template>

<script setup>
import Briefing from '../../components/Briefing.vue'
import { loadWeek } from '../../api/agenda'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MoreFilled } from '@element-plus/icons-vue'
import AssistantShell from '../../../../shared/assistant/AssistantShell.vue'
import AssistantBubble from '../../../../shared/assistant/AssistantBubble.vue'
import AssistantCard from '../../../../shared/assistant/AssistantCard.vue'
import AssistantCitations from '../../../../shared/assistant/AssistantCitations.vue'
import { renderMarkdown } from '../../utils/markdown'
import CampusDraftCard from './CampusDraftCard.vue'
import PublishDraftCard from './PublishDraftCard.vue'
import IdleGuideCards from '../../components/IdleGuideCards.vue'
import SignupConflictNotice from '../activity/components/SignupConflictNotice.vue'
import WtEmptyState from '../../components/wt/WtEmptyState.vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { useUserStore } from '../../store/user'
import { usePdfSession } from './usePdfSession'
import * as aiApi from '../../api/ai'
import { idleDetail } from '../../api/idle'
import { startChat } from '../../utils/startChat'
import { responseAction } from '../../utils/request-policy.mjs'
import { handleAuthExpired } from '../../utils/request-navigation'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tab = ref(route.query.mode === 'guide' ? 'guide' : 'chat')
const sessions = ref([])
const currentSession = ref(null)
const messages = ref([])
const question = ref('')
const asking = ref(false)
// 第11项：流式取消与请求标识隔离——迟到/串会话响应一律丢弃
const streamAbort = ref(null)
let requestSeq = 0
function cancelStream() {
  if (streamAbort.value) {
    streamAbort.value.abort()
    streamAbort.value = null
  }
  requestSeq += 1
}
const assistantShell = ref(null)
const capabilities = ref({ enabled: false, ragEnabled: false })
const contactingIdle = ref(null)
const switching = ref(false)
let viewRequest = 0
const { pdfUploading, pdfDoc, pdfIndex, pdfIndexLabel, resetPdf, restorePdfDoc,
  startPdfIndex, retryParse, refreshPdf, doPdfUpload } = usePdfSession({
  capabilities, currentSession, sessions, messages,
  beginUpload() {
    cancelStream()
    switching.value = false
    viewRequest++
  }
})

const sceneTabs = [
  { value: 'chat', label: 'AI答疑' },
  { value: 'guide', label: '校园向导' },
  { value: 'pdf', label: 'PDF问答' }
]

const sceneTitle = computed(() => tab.value === 'pdf' ? 'PDF 问答' : tab.value === 'guide' ? 'AI 校园向导' : 'AI 答疑')
const sceneSubtitle = computed(() => tab.value === 'guide'
  ? (capabilities.value.enabled ? '查活动、校园资料和闲置，生成发布草稿' : '实时校园数据问答') : '学习助手')
const welcomeTitle = computed(() => tab.value === 'pdf' ? '和课件聊一聊' : tab.value === 'guide' ? '想了解校园的什么？' : '今天学到哪儿了？')
const welcomeDescription = computed(() => tab.value === 'pdf' ? '上传 PDF 课件，或从历史会话继续提问。'
  : tab.value === 'guide' ? sceneSubtitle.value : '发来卡住你的那一步，或者选一个问题开始。')
const placeholder = computed(() => tab.value === 'pdf' ? '针对 PDF 文档内容提问…'
  : tab.value === 'guide' ? '问问校园，例如周末有什么活动？' : '输入你的问题，按回车发送')

const sceneOf = () => (tab.value === 'pdf' ? 'pdf' : tab.value === 'guide' && capabilities.value.enabled ? 'agent' : 'chat')

onUnmounted(() => {
  viewRequest += 1
  resetPdf()
  cancelStream()
})

onMounted(async () => {
  try { capabilities.value = await aiApi.agentCapabilities() } catch { /* 旧版后端继续使用原问答 */ }
  await loadSessions()
  const q = route.query.q
  if (typeof q === 'string' && q.trim()) {
    question.value = q
    await send()
  }
})

let openingPublishGuide = false
watch(tab, () => {
  cancelStream()
  viewRequest += 1
  switching.value = false
  resetPdf()
  // 切换 Tab 重新加载对应场景会话，并清理另一场景的文档状态
  sessions.value = []
  currentSession.value = null
  messages.value = []
  if (!openingPublishGuide) loadSessions()
})

async function loadSessions() {
  const view = viewRequest
  if (tab.value === 'guide' && !capabilities.value.enabled) {
    sessions.value = []
    return
  }
  const list = await aiApi.listSessions(sceneOf())
  if (view !== viewRequest) return
  sessions.value = list
  if (sessions.value.length && !currentSession.value) {
    await switchSession(sessions.value[0])
  } else if (tab.value === 'pdf' && !currentSession.value) {
    pdfDoc.value = null
  }
}

async function newSession() {
  if (tab.value === 'guide' && !capabilities.value.enabled) {
    cancelStream()
    messages.value = []
    return
  }
  const view = viewRequest
  const s = await aiApi.createSession({ scene: sceneOf(), docId: pdfDoc.value?.docId })
  if (view !== viewRequest) return
  sessions.value.unshift(s)
  await switchSession(s)
}

async function switchSession(s) {
  cancelStream()
  const view = ++viewRequest
  resetPdf()
  messages.value = []
  currentSession.value = s
  switching.value = true
  try {
    if (tab.value === 'pdf' && s.docId) restorePdfDoc(s.docId)
    if (view !== viewRequest) return
    const res = await aiApi.listMessages(s.id, 1, 50)
    if (view !== viewRequest) return
    messages.value = (res.list || []).reverse().filter((m) => ['user', 'assistant'].includes(m.role)).map((m) => ({
      role: m.role,
      content: m.content,
      citations: m.attachments?.citations,
      idleItems: m.attachments?.idleItems,
      idleSearch: m.attachments?.idleSearch,
      idleDrafts: m.attachments?.idleDrafts,
      activityDrafts: m.attachments?.activityDrafts,
      campusDrafts: m.attachments?.campusDrafts,
      idleAppointments: m.attachments?.idleAppointments,
      resources: m.attachments?.resources,
      actions: m.attachments?.actions,
      streaming: false
    }))
    scrollBottom()
  } finally {
    if (view === viewRequest) switching.value = false
  }
}

async function onSessionCmd(cmd, s) {
  if (cmd === 'rename') {
    const { value } = await ElMessageBox.prompt('请输入新名称', '重命名会话', {
      inputValue: s.title
    })
    if (value) {
      await aiApi.renameSession(s.id, value)
      s.title = value
    }
  } else if (cmd === 'delete') {
    await ElMessageBox.confirm('删除后将清空该会话的全部消息', '确认删除', { type: 'warning' })
    await aiApi.deleteSession(s.id)
    sessions.value = sessions.value.filter((x) => x.id !== s.id)
    if (currentSession.value?.id === s.id) {
      viewRequest++
      resetPdf()
      switching.value = false
      cancelStream()
      currentSession.value = null
      messages.value = []
    }
  }
}

/** 发送问题：chat/pdf 共用；chat 走 SSE 流式，pdf 走一次性返回 */
const quickPrompts = computed(() =>
  tab.value === 'guide'
    ? capabilities.value.enabled ? [
        '根据我的日程生成今日简报',
        '周末有哪些校园活动？',
        '我报名的活动有哪些？',
        '我想发布一个校园活动',
        '找找可以用书交换的键盘',
        '我想发布一件闲置',
        '请查资料：活动报名有哪些要求？'
      ] : [
        '根据我的日程生成今日简报',
        '周末有哪些活动？',
        '我报名的活动有哪些？',
        '最近有失物招领吗？',
        '校园里有什么二手闲置？',
        '食堂和图书馆几点开放？'
      ]
    : [
        '帮我梳理一下高数期末的复习重点',
        '这道编程题为什么会报错？帮我看看',
        '怎么规划一周的英语四六级备考？',
        '帮我生成一份论文写作大纲',
        '解释一下 TCP 三次握手的过程'
      ]
)

function prepareFromAgenda(pick) {
  if (asking.value || switching.value) return
  askQuick('请帮我报名活动编号 ' + pick.activityId + '「' + pick.title + '」，生成报名确认卡。')
}

function askQuick(q) {
  question.value = q
  send()
}

async function send() {
  const q = question.value.trim()
  if (!q || asking.value || switching.value) return
  if (tab.value === 'chat' && capabilities.value.enabled
      && /^(?:请|能不能|可以|能|我想|我要|帮我|我想让你|给我|你能|帮忙|\s)*(?:发布|发起|举办|组织|上架).{0,30}(?:活动|闲置|读书会|分享会|讲座|比赛|二手)/.test(q)) {
    openingPublishGuide = true
    tab.value = 'guide'
    await nextTick()
    openingPublishGuide = false
  }
  if (tab.value === 'pdf' && !pdfDoc.value) {
    ElMessage.warning('请先上传PDF课件')
    return
  }
  if (tab.value === 'pdf' && pdfDoc.value.status !== 1) {
    ElMessage.warning(pdfIndexLabel.value)
    return
  }
  if (tab.value === 'pdf' && capabilities.value.ragEnabled && pdfIndex.value?.state !== 'READY') {
    ElMessage.warning('请等待文档索引就绪')
    return
  }
  asking.value = true
  question.value = ''
  const seq = ++requestSeq
  if (streamAbort.value) streamAbort.value.abort()
  const controller = new AbortController()
  streamAbort.value = controller
  messages.value.push({ role: 'user', content: q, streaming: false })
  // R4 修复：普通对象 push 进 ref 数组后，Vue 只在「经数组代理访问」时把它包成响应式代理；
  // 持原始对象引用改属性不会触发更新。这里取出数组代理上的同一消息对象，所有回调都改它。
  const raw = { role: 'assistant', content: '', streaming: true }
  messages.value.push(raw)
  const msg = messages.value[messages.value.length - 1]
  scrollBottom()

  // 仅当仍是最新一次发送时回调才生效（防迟到/串会话响应）
  const isCurrent = () => seq === requestSeq
  // R4 修复：统一业务错误策略——401 跳登录、503 跳维护页，与 request.js 拦截器一致；
  // 其余错误才在页内弹提示。chat/guide/pdf 三个分支共用。
  const onError = (code, message) => {
    if (!isCurrent()) return
    msg.streaming = false
    msg.content = msg.content || message
    const action = responseAction(code)
    if (action === 'login') {
      handleAuthExpired(router, router.currentRoute.value.fullPath)
    } else if (action === 'maintenance' && router.currentRoute.value.path !== '/maintenance') {
      router.replace('/maintenance')
    } else {
      ElMessage.error(message)
    }
    asking.value = false
  }

  if (tab.value === 'chat') {
    // SSE 流式
    try {
      await aiApi.chatStream(
        { sessionId: currentSession.value?.id, question: q },
        {
          onDelta: (delta) => {
            if (!isCurrent()) return
            msg.content += delta
            scrollBottom()
          },
          onDone: () => {
            if (!isCurrent()) return
            msg.streaming = false
            asking.value = false
            refreshSessionList()
          },
          onError
        },
        { signal: controller.signal }
      )
    } catch (e) {
      onError(1002, e.message || 'AI服务调用失败')
    } finally {
      if (isCurrent()) {
        msg.streaming = false
        asking.value = false
        streamAbort.value = null
      }
    }
  } else if (tab.value === 'guide') {
    // 校园向导：实时业务数据问答（复用 aiGuideAsk 统一错误策略，401/403/503 走 request 封装处理，避免裸 fetch）
    try {
      const answer = capabilities.value.enabled
        ? await aiApi.agentAsk(q, currentSession.value?.id, controller.signal)
        : ['根据我的日程生成今日简报', '今日简报', '结合我的日程，规划未来七天可以报名的活动', '推荐本周活动'].includes(q)
          ? { answer: '以下是你的实时日程和可参加的活动。', toolsUsed: ['get_my_agenda'] }
          : await aiApi.aiGuideAsk(q)
      if (!isCurrent()) return
      msg.content = (typeof answer === 'string' ? answer : answer.answer) || '暂时没有查到相关内容'
      msg.source = typeof answer === 'string' ? '' : answer?.source
      msg.citations = answer?.citations
      msg.idleItems = answer?.idleItems
      msg.idleSearch = answer?.idleSearch
      msg.idleDrafts = answer?.idleDrafts
      msg.activityDrafts = answer?.activityDrafts
      msg.campusDrafts = answer?.campusDrafts
      msg.idleAppointments = answer?.idleAppointments
      msg.resources = answer?.resources
      msg.actions = answer?.actions
      if (answer?.toolsUsed?.includes('get_my_agenda')) {
        try { msg.week = await loadWeek() }
        catch { msg.agendaUnavailable = true }
        if (!isCurrent()) return
      }
      if (answer?.sessionId) {
        currentSession.value = { id: answer.sessionId }
        refreshSessionList().catch(() => {})
      }
    } catch (e) {
      const code = e?.code || 1002
      if (isCurrent() && !responseAction(code)) {
        msg.guideUnavailable = true
        if (!question.value) question.value = q
      }
      onError(code, e?.message || 'AI服务调用失败')
    } finally {
      if (!isCurrent()) return
      msg.streaming = false
      asking.value = false
    }
    if (!msg.week) scrollBottom()
  } else {
    // PDF 一次性返回
    try {
      const res = capabilities.value.ragEnabled
        ? await aiApi.knowledgeAsk(pdfIndex.value.id, q, currentSession.value?.id, controller.signal)
        : await aiApi.pdfAsk({
        docId: pdfDoc.value.docId,
        sessionId: currentSession.value?.id,
        question: q
      })
      if (!isCurrent()) return
      msg.content = typeof res === 'string' ? res : res.answer
      msg.citations = res?.citations
      msg.streaming = false
      if (res?.sessionId) {
        currentSession.value = { ...currentSession.value, id: res.sessionId, docId: pdfDoc.value.docId }
      }
      refreshSessionList()
    } catch (e) {
      onError(1002, e.message || 'AI服务调用失败')
    } finally {
      if (isCurrent()) {
        asking.value = false
        streamAbort.value = null
      }
    }
    scrollBottom()
  }
}

async function openCitation(source) {
  const tab = window.open('about:blank', '_blank')
  if (!tab) {
    ElMessage.warning('请允许浏览器打开资料窗口')
    return
  }
  tab.opener = null
  try {
    const url = URL.createObjectURL(await aiApi.knowledgeFile(source.documentId))
    tab.location.replace(`${url}#page=${source.page}`)
    setTimeout(() => URL.revokeObjectURL(url), 120000)
  } catch (e) {
    tab.close()
    ElMessage.error(e.message)
  }
}

async function confirmAction(action) {
  if (action.sending || action.checkingConflicts || action.result === 'SUBMITTED') return
  action.sending = true
  try {
    const result = await aiApi.confirmAgentAction(action.id, action.editedRemark)
    action.result = result.status
    action.remark = result.remark ?? action.remark
  } catch (e) {
    ElMessage.error(e.message || '报名未能提交')
  } finally {
    action.sending = false
  }
}

function resourceLabel(resource) {
  if (resource.kind === 'lost') return resource.status === 1 ? '拾物招领' : '寻物启事'
  if (resource.kind === 'partner') return '学习搭子'
  return resource.status === 1 ? '互助问答 · 已解决' : '互助问答 · 待回答'
}

function resourceRoute(resource) {
  if (resource.kind === 'lost') return { name: 'LostFoundDetail', params: { id: resource.id } }
  if (resource.kind === 'partner') return { name: 'UserHome', params: { id: resource.profileId } }
  return { name: 'QaDetail', params: { id: resource.id } }
}

function appointmentStatus(status) {
  return ['预约已提交，等待发布者处理。', '发布者已接受预约。', '发布者已拒绝预约。', '互换已完成。', '预约已取消。'][status]
    || '预约已提交，可在闲置详情查看进度。'
}

async function confirmAppointment(appointment) {
  if (appointment.sending) return
  appointment.sending = true
  try {
    Object.assign(appointment, await aiApi.confirmIdleAppointment(appointment.id, appointment.editedRemark))
  } catch (e) {
    ElMessage.error(e.message || '预约未能提交')
  } finally {
    appointment.sending = false
  }
}

async function contactIdle(card) {
  if (contactingIdle.value !== null) return
  contactingIdle.value = card.itemId
  const view = viewRequest
  try {
    const item = await idleDetail(card.itemId)
    if (view !== viewRequest) return
    if (item.status !== 0 || item.auditStatus !== 1 || item.isOwner) {
      ElMessage.warning('物品状态已变化，请打开详情查看')
      return
    }
    await startChat(router, userStore, item.userId, { type: 'idle', id: card.itemId, title: item.title })
  } catch (e) {
    ElMessage.error(e.message || '暂时无法联系发布者')
  } finally {
    contactingIdle.value = null
  }
}

/** 首问后刷新会话列表（标题由后端自动更新） */
async function refreshSessionList() {
  const view = viewRequest
  const list = await aiApi.listSessions(sceneOf())
  if (view !== viewRequest) return
  sessions.value = list
  if (currentSession.value) {
    const cur = list.find((x) => x.id === currentSession.value.id)
    if (cur) currentSession.value = cur
  } else if (list.length) {
    currentSession.value = list[0]
  }
}

function scrollBottom() {
  assistantShell.value?.scrollToBottom()
}


</script>

<style scoped>
/* Student-only workbench: shared assistant components keep their rendering and behavior. */
.student-assistant {
  grid-template-columns: 232px minmax(0, 1fr);
  height: max(400px, calc(100dvh - var(--campus-header-height) - 52px));
  min-height: min(470px, calc(100dvh - 132px));
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
.student-assistant :deep(.ai-side) {
  padding: 20px 15px; background: var(--paper);
  border-inline-end: 1px solid var(--line);
}
.student-assistant :deep(.new-btn) {
  min-height: var(--ui-touch, 44px); padding: 8px 12px; border-radius: var(--r-pill);
  text-align: center; background: var(--brand); border-color: var(--brand); color: var(--brand-ink);
}
.student-assistant :deep(.new-btn:not(:disabled):hover) { background: var(--brand-strong); color: var(--brand-ink); }
.student-assistant :deep(.history-label) { margin: 20px 8px 8px; font-size: var(--fs-xs); font-weight: 600; color: var(--ink-3); }
.student-assistant :deep(.session-list) { overscroll-behavior: contain; }
.student-assistant :deep(.ai-session) { min-width: 0; padding-right: 2px; margin-bottom: 3px; }
.student-assistant :deep(.session-select) { min-height: var(--ui-touch, 44px); padding: 7px 8px; font-size: var(--fs-sm); }
.student-assistant :deep(.s-title) { white-space: normal; overflow-wrap: anywhere; }
.student-assistant :deep(.ai-session.active) { border-radius: var(--r-sm); background: var(--brand-soft); }
.s-more { display: grid; place-items: center; width: var(--ui-touch, 44px); height: var(--ui-touch, 44px); color: var(--ink-3); cursor: pointer; border-radius: var(--r-sm); }
.s-more:hover { background: var(--surface-3); color: var(--ink); }
.s-more svg { width: 18px; height: 18px; }
.student-assistant :deep(.ai-top) { flex: none; padding: 14px 24px; gap: 8px 14px; background: var(--surface); }
.student-assistant :deep(.ai-top__meta) { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.student-assistant :deep(.ai-top__meta h1) { font-size: 20px; line-height: 1.35; }
.student-assistant :deep(.ai-top__meta p) { font-size: var(--fs-xs); line-height: 1.45; }
.student-assistant :deep(.ai-top__tools) { flex: none; gap: 8px; }
.student-assistant :deep(.wt-tab) { position: relative; min-height: 44px; padding: 6px 12px; font-size: var(--fs-sm); border-radius: var(--r-xs); }
.student-assistant :deep(.wt-tab[aria-selected='true']) { background: transparent; color: var(--brand); font-weight: 700; }
.student-assistant :deep(.wt-tab[aria-selected='true']::after) {
  content: ''; position: absolute; width: 29px; bottom: 1px; left: 50%; transform: translateX(-50%); height: 6px;
  background: var(--brand); clip-path: polygon(0 70%, 24% 18%, 77% 0%, 97% 30%, 90% 40%, 100% 68%, 56% 60%, 10% 100%);
}
.student-assistant :deep(.ai-main) { min-height: 0; background: var(--surface); }
.student-assistant :deep(.ai-workspace--welcome) { justify-content: stretch; }
.student-assistant :deep(.ai-chat) { flex: 1 1 auto; min-height: 0; padding: 18px 24px; overscroll-behavior: contain; scrollbar-gutter: stable; }
.student-assistant :deep(.ai-chat__inner) { width: min(100%, 780px); }
.student-assistant :deep(.ai-chat__inner--welcome) { min-height: 100%; align-content: center; gap: var(--s-4); }
.student-assistant :deep(.ai-welcome) { padding: 12px 16px 4px; max-width: 560px; }
.student-assistant :deep(.ai-orb) { width: 148px; max-height: 13dvh; height: 94px; margin-bottom: 14px; background: url("./reading.svg") center/contain no-repeat; }
.student-assistant :deep(.ai-orb svg) { display: none; }
.student-assistant[data-scene="guide"] :deep(.ai-orb) { width: min(230px, 100%); background: url("/images/campus/map.webp") 92% center/cover no-repeat; border-radius: 45% 55% 62% 38% / 46% 43% 57% 54%; }
.student-assistant :deep(.ai-welcome h2) { letter-spacing: -.02em; font-size: clamp(22px, 2.5vw, 28px); font-weight: 700; }
.student-assistant :deep(.ai-welcome p) { margin-top: 8px; font-size: var(--fs-sm); line-height: 1.65; color: var(--ink-3); }
.student-assistant :deep(.quick-prompts) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: min(100%, 628px); gap: 8px 14px; margin: 8px 0; }
.student-assistant :deep(.quick-prompt) {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  min-height: 46px; padding: 10px 16px; text-align: start; font-size: var(--fs-sm); line-height: 1.5;
  overflow-wrap: anywhere; border: none; border-radius: 14px 14px 14px 3px; background: var(--surface-2);
}
.student-assistant :deep(.quick-prompt::after) { content: '↗'; color: var(--brand); }
.student-assistant :deep(.quick-prompt:last-child:nth-child(odd)) { grid-column: 1 / -1; }
.student-assistant :deep(.ai-composer) {
  width: min(100%, 830px); flex-shrink: 0; padding: 10px 24px max(12px, env(safe-area-inset-bottom));
  background: var(--surface);
}
.student-assistant :deep(.ai-input) { min-height: 70px; padding: 10px 12px; align-items: center; border-radius: 23px; background: var(--paper); box-shadow: none; }
.student-assistant :deep(.ai-input:focus-within) { box-shadow: 0 0 0 3px var(--brand-soft); }
.student-assistant :deep(.ai-input textarea) { min-height: var(--ui-touch, 44px); max-height: 124px; padding: 10px 6px; font-size: var(--fs-body); line-height: 1.5; }
.student-assistant :deep(.send) { width: var(--ui-touch, 44px); height: var(--ui-touch, 44px); border-radius: 50%; }
.student-assistant :deep(.send svg) { width: 20px; height: 20px; }
.student-assistant :deep(.ai-footnote) { font-size: var(--fs-xs); color: var(--ink-3); line-height: 1.4; }

/* Message typography and code/table scroll are scoped to this workbench. */
.student-assistant :deep(.bubble-row) { margin: 16px 0; gap: 12px; }
.student-assistant :deep(.avatar) { width: 36px; height: 36px; font-weight: 650; }
.student-assistant :deep(.ai-avatar) { font-size: 0; color: transparent; background: url("/favicon.svg") center/92% no-repeat; }
.student-assistant :deep(.bubble) { font-size: var(--fs-body); line-height: 1.75; }
.student-assistant :deep(.bubble.user) { border-radius: 16px 5px 16px 16px; padding: 10px 14px; max-width: min(84%, 620px); }
.student-assistant :deep(.bubble.assistant) { flex: 1; min-width: 0; max-width: calc(100% - 48px); }
.student-assistant :deep(.md-body) { min-width: 0; max-width: 100%; }
.student-assistant :deep(.md-body h1), .student-assistant :deep(.md-body h2), .student-assistant :deep(.md-body h3) { margin: 16px 0 8px; color: var(--ink); line-height: 1.4; overflow-wrap: anywhere; }
.student-assistant :deep(.md-body h1) { font-size: 1.35rem; }
.student-assistant :deep(.md-body h2) { font-size: 1.18rem; }
.student-assistant :deep(.md-body h3) { font-size: 1.03rem; }
.student-assistant :deep(.md-body p) { margin: 9px 0; }
.student-assistant :deep(.md-body ul), .student-assistant :deep(.md-body ol) { margin: 8px 0; padding-inline-start: 1.4em; }
.student-assistant :deep(.md-body ul) { list-style: disc; }
.student-assistant :deep(.md-body ol) { list-style: decimal; }
.student-assistant :deep(.md-body li + li) { margin-top: 4px; }
.student-assistant :deep(.md-body a) { color: var(--brand-strong); text-decoration: underline; text-underline-offset: 3px; }
.student-assistant :deep(.md-body blockquote) { margin: 10px 0; padding: 8px 12px; border-inline-start: 3px solid var(--campus-leaf); background: var(--campus-leaf-soft); color: var(--ink-2); border-radius: 0 var(--r-sm) var(--r-sm) 0; }
.student-assistant :deep(.md-body pre) { display: block; max-width: 100%; overflow-x: auto; padding: 12px 14px; margin: 12px 0; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); white-space: pre; word-break: normal; overflow-wrap: normal; overscroll-behavior-inline: contain; }
.student-assistant :deep(.md-body pre code) { white-space: pre; word-break: normal; overflow-wrap: normal; font-family: var(--font-mono); font-size: var(--fs-xs); line-height: 1.6; }
.student-assistant :deep(.md-body :not(pre) > code) { padding: 1px 4px; border-radius: 4px; font-family: var(--font-mono); font-size: .9em; color: var(--brand-strong); background: var(--brand-soft); }
.student-assistant :deep(.md-body table) { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin-block: 12px; overscroll-behavior-inline: contain; }
.student-assistant :deep(.md-body th), .student-assistant :deep(.md-body td) { border: 1px solid var(--line-strong); padding: 8px 12px; min-width: 90px; text-align: start; vertical-align: top; white-space: normal; }
.student-assistant :deep(.md-body th) { background: var(--brand-soft); color: var(--brand-strong); font-weight: 650; }
.student-assistant :deep(.md-body tr:nth-child(even) td) { background: var(--surface-2); }
.student-assistant :deep(.md-body img) { max-width: 100%; height: auto; border-radius: var(--r-sm); }
:global(:root[data-theme="dark"] .student-assistant .hljs) { color: var(--ink); background: var(--surface-2); }
:global(:root[data-theme="dark"] .student-assistant .hljs-keyword),
:global(:root[data-theme="dark"] .student-assistant .hljs-selector-tag),
:global(:root[data-theme="dark"] .student-assistant .hljs-built_in) { color: var(--purple); }
:global(:root[data-theme="dark"] .student-assistant .hljs-string),
:global(:root[data-theme="dark"] .student-assistant .hljs-attr),
:global(:root[data-theme="dark"] .student-assistant .hljs-regexp) { color: var(--campus-leaf); }
:global(:root[data-theme="dark"] .student-assistant .hljs-title),
:global(:root[data-theme="dark"] .student-assistant .hljs-number),
:global(:root[data-theme="dark"] .student-assistant .hljs-literal),
:global(:root[data-theme="dark"] .student-assistant .hljs-symbol) { color: var(--gold-strong); }
:global(:root[data-theme="dark"] .student-assistant .hljs-comment),
:global(:root[data-theme="dark"] .student-assistant .hljs-quote) { color: var(--ink-3); }
:global(:root[data-theme="dark"] .student-assistant .hljs-type),
:global(:root[data-theme="dark"] .student-assistant .hljs-variable),
:global(:root[data-theme="dark"] .student-assistant .hljs-params),
:global(:root[data-theme="dark"] .student-assistant .hljs-meta) { color: var(--info-strong); }

/* Campus-guide cards and cited sources retain all links and actions */
.student-assistant :deep(.ai-confirm) { width: min(calc(100% - 48px), 560px); margin: 0 0 14px 48px; padding: 14px 16px; border: 1px solid var(--line); border-inline-start: 3px solid var(--campus-leaf); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--shadow-sm); }
.student-assistant :deep(.assistant-card--wide) { width: min(calc(100% - 48px), 720px); }
.student-assistant :deep(.ai-confirm > strong) { display: block; color: var(--ink); font-size: var(--fs-body); font-weight: 650; }
.student-assistant :deep(.idle-appointment-card), .student-assistant :deep(.activity-confirm-card) { border-color: var(--brand-line); background: var(--paper); border-inline-start-color: var(--brand); }
.student-assistant :deep(.ai-confirm .el-button) { min-height: var(--ui-touch, 44px); }
.student-assistant :deep(.ai-confirm [role="status"]) { color: var(--ink-2); font-size: var(--fs-sm); }
.student-assistant :deep(.ai-confirm a) { display: inline-flex; align-items: center; min-height: var(--ui-touch, 44px); color: var(--brand-strong); font-size: var(--fs-sm); font-weight: 550; overflow-wrap: anywhere; }
.student-assistant :deep(.ai-confirm a:hover) { text-decoration: underline; text-underline-offset: 3px; }
.student-assistant :deep(.ai-sources) { margin: 0 0 14px 48px; gap: 8px; font-size: var(--fs-xs); }
.student-assistant :deep(.ai-sources > span) { color: var(--ink-3); font-weight: 600; }
.student-assistant :deep(.ai-sources button) { min-height: var(--ui-touch, 44px); padding: 7px 10px; font-size: var(--fs-xs); background: var(--brand-soft); border-color: var(--brand-line); }
.student-assistant :deep(.idle-guide-results) { margin-left: 48px; gap: 10px; }
.student-assistant :deep(.idle-guide-card) { padding: 13px 15px; box-shadow: var(--shadow-sm); }
.student-assistant :deep(.idle-guide-description) { display:block; overflow: visible; }
.student-assistant :deep(.idle-guide-actions a), .student-assistant :deep(.idle-guide-actions button) { display: inline-flex; align-items:center; min-height: var(--ui-touch, 44px); padding-inline: 8px; font-size: var(--fs-sm); }
.guide-fallback-links { display: flex; flex-wrap: wrap; gap: 8px 12px; }
.guide-fallback-links a { color: var(--brand-strong); }
.resource-card .section-sub { color: var(--ink-3); font-size: var(--fs-xs); }
.pdf-bar {
  flex: none; padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--campus-warm);
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; min-width: 0;
}
.pdf-bar :deep(.el-button) { min-height: var(--ui-touch, 44px); }
.pdf-info { font-size: var(--fs-sm); color: var(--campus-leaf); overflow-wrap: anywhere; min-width: 0; }
.pdf-tip { font-size: var(--fs-xs); color: var(--ink-2); line-height: 1.5; }
.action-note { display: grid; gap: 6px; margin: 12px 0; font-size: var(--fs-sm); color: var(--ink-2); }
.faq-badge { display: inline-flex; margin: -4px 0 10px 48px; padding: 4px 9px; border-radius: var(--r-pill); background: var(--success-soft); color: var(--success); font-size: var(--fs-xs); }

/* Small or keyboard-shortened viewport: only the message area scrolls; composer remains reachable. */
:global(.room-page-host .student-assistant) { height: calc(100dvh - 190px); min-height: min(420px, calc(100dvh - 190px)); }
@media (max-width: 900px) {
  .student-assistant { height: max(400px, calc(100dvh - var(--campus-header-height) - 30px)); grid-template-columns: minmax(0, 1fr); min-height: min(430px, calc(100dvh - 112px)); }
  .student-assistant :deep(.history-toggle) { width: var(--ui-touch, 44px); height: var(--ui-touch, 44px); }
  .student-assistant :deep(.ai-side.history-open) { width: min(88%, 280px); box-shadow: var(--shadow-lg); }
  .student-assistant :deep(.history-scrim) { background: rgba(15, 23, 42, .45); }
  .student-assistant :deep(.ai-top) { padding: 9px 12px; gap: 8px 10px; }
  .student-assistant :deep(.ai-chat) { padding: 12px 14px; scrollbar-gutter: auto; }
  .student-assistant :deep(.ai-composer) { padding-inline: 10px; }
}
@media (max-width: 540px) {
  .student-assistant { border-radius: var(--r-md); }
  .student-assistant :deep(.ai-top) { padding: 6px 10px; row-gap: 0; }
  .student-assistant :deep(.ai-top__meta) { flex: 1 1 0; }
  .student-assistant :deep(.ai-top__meta h1) { font-size: 17px; }
  .student-assistant :deep(.ai-top__meta p) { display: none; }
  .student-assistant :deep(.ai-top__tools) { width: 100%; margin-inline-start: 0; flex: 1 1 100%; }
  .student-assistant :deep(.wt-tab) { flex: 1 1 auto; padding-inline: 6px; font-size: var(--fs-xs); }
  .student-assistant :deep(.quick-prompts) { grid-template-columns: minmax(0, 1fr); gap: 7px; }
  .student-assistant :deep(.quick-prompt) { padding: 8px 11px; }
  .student-assistant :deep(.ai-welcome) { padding: 5px 8px 2px; }
  .student-assistant :deep(.ai-orb) { width: 96px; height: 60px; margin-bottom: 10px; }
  .student-assistant :deep(.ai-chat__inner--welcome) { align-content: start; gap: 12px; }
  .student-assistant :deep(.ai-input textarea) { font-size: 16px; max-height: 96px; }
  .student-assistant :deep(.ai-input) { min-height: 60px; padding: 7px; }
  .student-assistant :deep(.bubble-row) { gap: 8px; margin: 12px 0; }
  .student-assistant :deep(.avatar) { width: 30px; height: 30px; }
  .student-assistant :deep(.bubble.assistant) { max-width: calc(100% - 38px); }
  .student-assistant :deep(.bubble.user) { max-width: calc(100% - 38px); }
  .student-assistant :deep(.ai-confirm), .student-assistant :deep(.assistant-card--wide) { width: 100%; margin-inline: 0; padding: 12px; }
  .student-assistant :deep(.ai-sources), .student-assistant :deep(.idle-guide-results) { margin-left: 0; }
  .student-assistant :deep(.md-body pre) { padding: 9px; }
  .student-assistant :deep(.md-body th), .student-assistant :deep(.md-body td) { min-width: 84px; padding: 7px 9px; }
  .faq-badge { margin-left: 38px; }
  .pdf-bar { padding: 8px 12px; }
}
@media (max-height: 570px) {
  .student-assistant :deep(.ai-orb) { display: none; }
  .student-assistant :deep(.ai-chat__inner--welcome) { align-content: start; }
  .student-assistant :deep(.ai-composer) { padding-top: 6px; }
  .student-assistant :deep(.ai-input textarea) { max-height: 80px; }
}
</style>
