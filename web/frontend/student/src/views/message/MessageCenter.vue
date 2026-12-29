<template>
  <div class="message-page">
    <header class="page-heading">
      <h1 class="campus-heading">消息中心</h1>
      <RouterLink to="/chat" class="chat-link">
        <el-icon><ChatDotRound /></el-icon>聊天会话
        <el-badge v-if="chatStore.unreadTotal" :value="chatStore.unreadTotal" :max="99" />
      </RouterLink>
    </header>
    <section v-if="urgent.length" class="pending-actions" aria-label="校园待办">
      <header><strong>待处理 · {{ urgent.length }}</strong><RouterLink to="/activity/my-signup?tab=schedule">全部日程 ↗</RouterLink></header>
      <RouterLink v-for="item in urgent.slice(0,3)" :key="item.key" :to="taskTarget(item)">
        <span>{{ item.title }}</span>
        <small>{{ item.startTime.slice(5,16).replace('T',' ') }}{{ item.kind === 'offer' ? ' 前确认递补' : item.kind === 'handoff' ? ' 确认交接' : ' 查看邀请' }} ↗</small>
      </RouterLink>
    </section>
    <div class="message-center">
    <!-- 左栏：消息类型列表 -->
    <nav class="msg-sidebar" aria-label="消息分类">
      <button
        v-for="t in msgTypes"
        :key="t.value"
        type="button"
        class="msg-side-item"
        :class="{ active: type === t.value }"
        :aria-pressed="type === t.value"
        @click="selectType(t.value)"
      >
        <el-icon><component :is="iconOf(t.value)" /></el-icon>
        <span>{{ t.label }}</span>
        <el-badge v-if="t.badge !== undefined" :value="t.badge" :max="99" :hidden="!t.badge" />
      </button>
      <div class="contact-links">
        <RouterLink class="msg-side-item" to="/friends"><el-icon><User /></el-icon>好友列表</RouterLink>
        <RouterLink class="msg-side-item" to="/friends?tab=requests"><el-icon><Plus /></el-icon>好友申请</RouterLink>
        <RouterLink class="msg-side-item" to="/friends?tab=groups"><el-icon><Message /></el-icon>群聊邀请</RouterLink>
      </div>
    </nav>

    <!-- 右栏：消息详情 -->
    <div class="msg-detail">
      <div class="msg-detail-head">
        <h2>{{ currentLabel }}<small v-if="total">{{ total }} 条</small></h2>
        <el-button size="small" text :icon="Check" @click="readAll">全部已读</el-button>
      </div>
      <div v-loading="loading" class="msg-list">
        <button
          v-for="m in list"
          :key="m.id"
          type="button"
          class="msg-item"
          :class="{ unread: m.isRead === 0 }"
          @click="openMsg(m)"
        >
          <el-badge is-dot :hidden="m.isRead === 1">
            <span class="m-icon" :class="m.type"><el-icon><component :is="iconOf(m.type)" /></el-icon></span>
          </el-badge>
          <span class="m-body">
            <strong class="m-title">{{ m.title }}</strong>
            <span class="m-content">{{ m.content }}</span>
          </span>
          <time class="m-time" :datetime="m.createTime">{{ fromNow(m.createTime) }}</time>
        </button>
        <EmptyBox v-if="!loading && !list.length" description="暂无消息" />
      </div>
      <el-pagination :pager-count="5" v-if="total > 10" v-model:current-page="pageNum" :total="total" :page-size="10"
                     layout="prev, pager, next" style="margin-top: 16px" @current-change="load" />
    </div>
    </div>
  </div>
</template>

<script setup>
import { loadWeek } from '../../api/agenda'
import { taskTarget } from '../../utils/agenda.mjs'
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { User, Plus, Bell, Message, ChatLineRound, ChatDotRound, Check, CircleCheck } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import { listMessage, markRead, markAllRead } from '../../api/message'
import { useMessageStore } from '../../store/message'
import { useChatStore } from '../../store/chat'
import { fromNow } from '../../utils/date'
import EmptyBox from '../../components/EmptyBox.vue'
import { messageTarget } from '../../utils/message-navigation.mjs'

const router = useRouter()
const messageStore = useMessageStore()
const chatStore = useChatStore()
const type = ref('')
const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)

const iconOf = (type) => ({ system: Bell, interact: ChatLineRound, audit: CircleCheck }[type] || Message)

const msgTypes = computed(() => [
  { label: '全部', value: '', badge: messageStore.unread },
  { label: '系统通知', value: 'system', badge: undefined },
  { label: '互动消息', value: 'interact', badge: undefined },
  { label: '审核结果', value: 'audit', badge: undefined }
])

const currentLabel = computed(() => msgTypes.value.find((t) => t.value === type.value)?.label || '全部')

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
  try {
    const res = await listMessage({ type: type.value || undefined, pageNum: pageNum.value, pageSize: 10 })
    list.value = Array.isArray(res?.list) ? res.list : []
    total.value = Number(res?.total || 0)
    messageStore.refreshUnread()
  } finally {
    loading.value = false
  }
}

/** 打开消息：标记已读并跳转关联业务页 */
async function openMsg(m) {
  if (m.isRead === 0) {
    await markRead(m.id)
    m.isRead = 1
    messageStore.refreshUnread()
  }
  const target = messageTarget(m)
  if (target) await router.push(target)
}

async function readAll() {
  await markAllRead()
  list.value.forEach((m) => (m.isRead = 1))
  messageStore.refreshUnread()
}

const urgent = ref([])
let version = 0
async function refreshTasks() {
  const current = ++version
  try {
    const week = await loadWeek()
    if (current === version) urgent.value = week.urgent
  } catch {
    if (current === version) urgent.value = []
  }
}
watch(() => messageStore.unread, (next, prev) => { if (next > prev) refreshTasks() })
onMounted(() => {
  load()
  refreshTasks()
  window.addEventListener('focus',refreshTasks)
})
onBeforeUnmount(() => window.removeEventListener('focus',refreshTasks))
</script>

<style scoped>
.pending-actions { margin-bottom:16px; padding:14px 18px; background:var(--brand-soft); border-radius:var(--r-lg); font-size:14px; }
.pending-actions header,.pending-actions > a { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px 12px; }
.pending-actions a { color:var(--brand-strong); }
.pending-actions > a { margin-top:10px; padding:10px 0 0; border-top:1px solid var(--brand-line); }
.pending-actions span { overflow-wrap:anywhere; color:var(--ink); }
.message-page { max-width: 1080px; margin-inline: auto; min-width: 0; }
.page-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.chat-link { display: inline-flex; align-items: center; gap: 8px; background: var(--brand); color: var(--brand-ink); min-height: var(--ui-control); padding: 0 17px; border-radius: var(--r-pill); font-size: var(--fs-sm); font-weight: 600; }
.chat-link:hover { background: var(--brand-strong); }
.chat-link .el-icon { font-size: 18px; }
.message-center { display: grid; grid-template-columns: 225px minmax(0, 1fr); align-items: start; gap: 22px; }
.msg-sidebar, .msg-detail { min-width: 0; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface); }
.msg-sidebar { position: sticky; top: calc(var(--campus-header-height) + 16px); display: grid; gap: 4px; padding: 12px; }
.contact-links { border-top: 1px dashed var(--line-strong); padding-top: 10px; margin-top: 6px; }
.msg-side-item {
  display: flex; align-items: center; gap: 10px;
  min-height: var(--ui-touch); min-width: 0; padding: 10px 15px;
  border: 0; border-radius: var(--r-sm); color: var(--ink-2); background: transparent;
  font: inherit; font-size: var(--fs-body); text-align: start; cursor: pointer;
}
.msg-side-item .el-icon { font-size: 18px; }
.msg-side-item:hover { background: var(--surface-2); }
.msg-side-item.active { background: var(--brand-soft); color: var(--brand); font-weight: 650; }
.msg-side-item :deep(.el-badge) { margin-left: auto; }
.msg-side-item :deep(.el-badge__content), .chat-link :deep(.el-badge__content) { position: static; transform: none; }
.msg-detail { padding: 12px 23px 6px; }
.msg-detail-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid var(--line); }
.msg-detail-head h2 { font-size: var(--fs-h3); }
.msg-detail-head small { margin-inline-start: 8px; color: var(--ink-3); font-size: var(--fs-xs); font-weight: 500; }
.msg-detail-head :deep(.el-button) { min-height: var(--ui-touch); font-size: var(--fs-sm); color: var(--brand); }
.msg-list { overflow: hidden; }
.msg-item {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: 12px;
  width: 100%; min-height: 82px; padding: 20px 0; border: 0;
  color: var(--ink); background: transparent; text-align: start; font: inherit; cursor: pointer;
}
.msg-item + .msg-item { border-top: 1px solid var(--line); }
.msg-item:hover .m-title { color: var(--brand); }
.msg-item:focus-visible, .msg-side-item:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }
.m-icon { display: grid; place-items: center; width: 44px; height: 44px; background: var(--brand-soft); color: var(--brand); border-radius: 50%; font-size: 21px; }
.m-icon.system { background: var(--gold-soft); color: var(--gold-strong); }
.m-icon.interact { background: var(--campus-clay-soft); color: var(--campus-clay); }
.m-body { display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.m-title { color: var(--ink); font-size: var(--fs-body); font-weight: 550; line-height: 1.5; }
.unread .m-title { font-weight: 700; }
.m-content { color: var(--ink-2); font-size: var(--fs-sm); white-space: pre-wrap; }
.m-time { color: var(--ink-3); font-size: var(--fs-xs); white-space: nowrap; }
.msg-detail :deep(.el-pagination) { justify-content: center; flex-wrap: wrap; }
.msg-detail :deep(.btn-prev), .msg-detail :deep(.btn-next), .msg-detail :deep(.el-pager li) { min-height: var(--ui-touch); min-width: min(9vw, var(--ui-touch)); }
@media (max-width: 740px) {
  .message-center { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .page-heading { margin-bottom: 12px; }
  .msg-sidebar { position: static; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px; padding: 0; border: 0; background: none; }
  .msg-side-item { padding: 0 4px; justify-content: center; gap: 4px; font-size: var(--fs-sm); }
  .msg-sidebar > .msg-side-item .el-icon { display: none; }
  .msg-sidebar > .msg-side-item.active { background: none; position: relative; }
  .msg-sidebar > .msg-side-item.active::after { content: ''; position: absolute; width: 32px; height: 6px; bottom: 0; clip-path: var(--campus-scribble); background: var(--brand); }
  .contact-links { display: flex; justify-content: space-around; flex: 0 0 100%; padding: 0; margin-top: 6px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); }
  .contact-links .el-icon { font-size: 15px; color: var(--brand); }
  .msg-detail { padding: 8px 15px; }
  .msg-detail-head { padding-bottom: 5px; }
  .msg-item { grid-template-columns: auto minmax(0, 1fr); gap: 4px 10px; padding: 16px 0; }
  .m-time { grid-column: 2; }
  .m-icon { width: 38px; height: 38px; }
}
@media (max-width: 369px) {
  .msg-side-item { font-size: 13px; padding: 0 2px; }
}
</style>
