<template>
  <section class="handoff-panel" aria-label="交接安排">
    <p v-if="loading">正在加载交接安排…</p>
    <template v-else-if="failed">
      <p>暂时无法加载交接安排。</p>
      <el-button size="small" @click="load">重试</el-button>
    </template>
    <template v-else>
      <p class="meeting" v-if="plan?.meetingAt"><CampusIcon name="calendar" />
        {{ formatTime(plan.meetingAt) }}（北京时间） · {{ plan.location }} <PlaceLink :location="plan.location" />
      </p>
      <p v-if="plan?.confirmed">{{ myDone ? '你已确认交接，等待对方确认' : '交接安排已确认' }}</p>
      <p v-else-if="plan?.meetingAt">{{ mine ? '等待对方确认安排' : '对方提出了交接安排' }}</p>
      <p v-else>尚未约定交接时间与地点。</p>

      <form v-if="editing" class="handoff-form" @submit.prevent="propose">
        <label>交接时间（北京时间）
          <input v-model="draft.meetingAt" type="datetime-local" required />
        </label>
        <label>交接地点
          <PlaceInput v-model="draft.location" required placeholder="如图书馆一楼服务台" />
        </label>
        <div class="handoff-actions">
          <el-button @click="editing = false">取消</el-button>
          <el-button native-type="submit" type="primary" :loading="busy">发送交接安排</el-button>
        </div>
      </form>
      <div v-else class="handoff-actions">
        <el-button v-if="!plan?.buyerDone && !plan?.sellerDone" size="small" :disabled="busy" @click="edit">
          {{ plan?.meetingAt ? '提出改约' : '提出交接安排' }}
        </el-button>
        <el-button v-if="plan?.meetingAt && !plan.confirmed && !mine" type="primary" size="small"
          :loading="busy" @click="confirm">同意交接安排</el-button>
        <el-button v-if="plan?.confirmed && !myDone" type="primary" size="small" :loading="busy" @click="finish">
          确认已交接
        </el-button>
        <el-button v-if="!plan" size="small" :loading="busy" @click="finish">确认完成</el-button>
        <el-button v-if="plan" text size="small" :disabled="busy" @click="load">刷新交接状态</el-button>
      </div>
      <p v-if="plan?.confirmed && !myDone" class="handoff-hint">交接后双方分别确认即可评价。约定时间过去 24 小时后，如双方均未确认，预约将自动取消。</p>
    </template>
  </section>
</template>

<script setup>
import PlaceLink from '../../components/PlaceLink.vue'
import PlaceInput from '../../components/PlaceInput.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { confirmIdleHandoff, finishAppoint, getIdleHandoff, proposeIdleHandoff } from '../../api/idle'
import { useUserStore } from '../../store/user'
import { formatTime } from '../../utils/date'

const props = defineProps({ appointmentId: { type: [Number, String], required: true }, role: { type: String, required: true } })
const emit = defineEmits(['updated'])
const user = useUserStore()
const plan = ref(null)
const loading = ref(true)
const failed = ref(false)
const busy = ref(false)
const editing = ref(false)
const draft = reactive({ meetingAt: '', location: '' })
const mine = computed(() => String(plan.value?.proposedBy) === String(user.userInfo?.id))
const myDone = computed(() => props.role === 'buyer' ? plan.value?.buyerDone : plan.value?.sellerDone)

async function load() {
  loading.value = true
  failed.value = false
  try {
    plan.value = await getIdleHandoff(props.appointmentId)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function edit() {
  draft.meetingAt = plan.value?.meetingAt?.slice(0, 16).replace(' ', 'T') || ''
  draft.location = plan.value?.location || ''
  editing.value = true
}

async function update(action, success) {
  if (busy.value) return
  busy.value = true
  try {
    await action()
    ElMessage.success(success)
  } catch {
    // The request wrapper presents the failure.
  } finally {
    busy.value = false
  }
}

function propose() {
  return update(async () => {
    plan.value = await proposeIdleHandoff(props.appointmentId, { ...draft, version: plan.value?.version ?? 0 })
    editing.value = false
  }, '交接安排已发送')
}

function confirm() {
  return update(async () => {
    plan.value = await confirmIdleHandoff(props.appointmentId, plan.value.version)
  }, '已同意交接安排')
}

async function finish() {
  try {
    await ElMessageBox.confirm('确定已实际完成这次互换？', '确认交接', { type: 'warning' })
  } catch {
    return
  }
  await update(async () => {
    await finishAppoint(props.appointmentId)
    await load()
    emit('updated')
  }, '已确认交接')
}

onMounted(load)
</script>

<style scoped>
.handoff-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.handoff-actions .el-button { margin: 0; border-radius: var(--r-pill); }
.handoff-form, .handoff-form label { display: grid; gap: 6px; }
.handoff-panel .meeting { display: flex; gap: 8px; align-items: center; }
.meeting svg { flex: none; color: var(--brand); }
.handoff-hint { color: var(--ink-3); }
.handoff-panel { display: grid; gap: 12px; margin-top: 12px; padding: 14px; background: var(--brand-soft); border: 1px solid var(--brand-line); border-radius: var(--r-md); color: var(--ink-2); font-size: var(--fs-sm); line-height: 1.65; overflow-wrap: anywhere; }
.handoff-panel p:first-child { font-size: var(--fs-body); font-weight: 600; color: var(--ink); }
.handoff-form { min-width: 0; padding: 12px; border-radius: var(--r-sm); background: var(--surface); gap: 12px; }
.handoff-form label { gap: 6px; min-width: 0; color: var(--ink-2); font-size: var(--fs-sm); font-weight: 600; }
.handoff-form input { min-height: var(--ui-touch); width: 100%; max-width: 100%; min-width: 0; padding: 9px 10px; border: 1px solid var(--line-strong); border-radius: var(--r-sm); background: var(--surface); color: var(--ink); font-size: 16px; font-weight: 400; color-scheme: light; }
.handoff-form input:focus { outline: 2px solid var(--brand); outline-offset: 1px; }
:global(:root[data-theme="dark"] .handoff-panel input) { color-scheme: dark; }
.handoff-panel .el-button { min-height: var(--ui-touch); padding-inline: 12px; font-size: var(--fs-sm); }
.handoff-hint { padding: 8px 10px; border-inline-start: 3px solid var(--brand); background: var(--surface); border-radius: 0 var(--r-xs) var(--r-xs) 0; }
@media(min-width: 780px) {
  .handoff-form { grid-template-columns: minmax(0,1fr) minmax(0,1fr); }
  .handoff-form .handoff-actions { grid-column: 1 / -1; justify-content: flex-end; }
}
@media(max-width: 440px) { .handoff-panel { padding: 10px; } .handoff-form { padding: 10px; } }
</style>
