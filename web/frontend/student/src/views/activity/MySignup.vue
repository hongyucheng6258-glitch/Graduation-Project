<template>
  <div class="my-signup record-page">
    <WtPageHeader title="我的报名">
      <RouterLink class="btn primary" to="/activity">浏览活动</RouterLink>
    </WtPageHeader>
    <el-card>
      <el-tabs v-model="tab">
        <el-tab-pane label="我的报名" name="signup">
          <div v-loading="loading" class="record-list">
            <article v-for="row in signups" :key="row.id" class="record-row signup-ticket" :class="{ accepted: row.status === 1 }">
              <header class="record-head">
                <RouterLink :to="'/activity/detail/' + row.activityId">{{ row.activityTitle }}</RouterLink>
                <el-tag :type="['warning','success','danger'][row.status]" size="small">{{ ['待审批','已通过','已拒绝'][row.status] }}</el-tag>
              </header>
              <p v-if="row.remark" class="record-note">{{ row.remark }}</p>
              <time v-if="row.createTime" class="record-meta" :datetime="row.createTime">{{ formatTime(row.createTime) }} 报名</time>
            </article>
            <EmptyBox v-if="!loading && !signups.length" description="暂无报名记录" />
          </div>
          <el-pagination v-if="signupTotal > 10" v-model:current-page="signupPage" :total="signupTotal" :page-size="10"
            class="record-pager" layout="prev, pager, next" :pager-count="5" small hide-on-single-page @current-change="loadSignups" />
        </el-tab-pane>
        <el-tab-pane label="校园日程" name="schedule">
          <CampusSchedule v-if="tab === 'schedule'" />
        </el-tab-pane>
        <el-tab-pane label="我的候补" name="waitlist">
          <MyWaitlist v-if="tab === 'waitlist'" />
        </el-tab-pane>
        <el-tab-pane label="我的发布" name="published">
          <div v-loading="loading" class="record-list">
            <article v-for="row in published" :key="row.id" class="record-row">
              <header class="record-head">
                <RouterLink :to="'/activity/detail/' + row.id">{{ row.title }}</RouterLink>
                <el-tag size="small" :type="row.auditStatus === 2 ? 'danger' : row.status === 2 ? 'info' : row.status === 3 ? 'danger' : ['warning','success'][row.auditStatus]">
                  {{ row.auditStatus === 0 ? '待审核' : row.auditStatus === 2 ? '已驳回' : row.status === 2 ? '已结束' : row.status === 3 ? '已下架' : '已通过' }}
                </el-tag>
              </header>
              <p v-if="row.auditReason" class="record-note">审核说明 {{ row.auditReason }}</p>
              <div class="record-meta">
                <span>{{ row.memberCount ?? 0 }} 人报名</span>
                <time v-if="row.createTime" :datetime="row.createTime">{{ formatTime(row.createTime) }} 发布</time>
              </div>
              <div class="record-actions">
                <el-button size="small" :disabled="row.status === 2 || row.status === 3" @click="editActivity(row)">编辑</el-button>
                <el-button size="small" type="primary" plain :disabled="row.auditStatus !== 1 || row.status === 2 || row.status === 3"
                  @click="openMembers(row)">报名管理</el-button>
              </div>
            </article>
            <EmptyBox v-if="!loading && !published.length" description="暂无发布记录" />
          </div>
          <el-pagination v-if="pubTotal > 10" v-model:current-page="pubPage" :total="pubTotal" :page-size="10"
            class="record-pager" layout="prev, pager, next" :pager-count="5" small hide-on-single-page @current-change="loadPublished" />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 报名管理弹窗 -->
    <el-dialog class="activity-member-dialog" v-model="memberDialog" title="报名管理" width="min(640px, calc(100vw - 24px))" destroy-on-close>
      <template v-if="memberActivity">
        <div class="member-title">{{ memberActivity.title }}</div>
        <el-table :data="members" v-loading="memberLoading" size="small">
          <el-table-column prop="nickname" label="报名人" width="110" />
          <el-table-column prop="remark" label="报名说明" min-width="140" show-overflow-tooltip />
          <el-table-column label="报名时间" width="150">
        <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
      </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="['warning','success','danger'][row.status]">{{ ['待审批','已通过','已拒绝'][row.status] }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150">
            <template #default="{ row }">
              <template v-if="row.status === 0">
                <el-button size="small" type="success" @click="handleMember(row, true)">同意</el-button>
                <el-button size="small" type="danger" @click="handleMember(row, false)">拒绝</el-button>
              </template>
              <span v-else style="color: var(--ink-3)">已处理</span>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!memberLoading && !members.length" description="暂无报名" />
        <div v-if="memberTotal > memberPageSize" class="member-pager">
          <el-pagination
            layout="prev, pager, next"
            :total="memberTotal"
            :page-size="memberPageSize"
            :current-page="memberPage"
            background
            small
            @current-change="onMemberPageChange"
            hide-on-single-page
          />
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { useVisibleRefresh } from '../../utils/publication.mjs'
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EmptyBox from '../../components/EmptyBox.vue'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import CampusSchedule from './components/CampusSchedule.vue'
import MyWaitlist from './components/MyWaitlist.vue'
import { mySignups, myActivities, activityMembers, handleMember as handleMemberApi } from '../../api/activity'
import { formatTime } from '../../utils/date'

const router = useRouter()
const route = useRoute()
const tab = ref('signup')
watch(() => route.query.tab, value => { tab.value = ['published', 'schedule', 'waitlist'].includes(value) ? value : 'signup' }, { immediate: true })
const loading = ref(false)
const signups = ref([])
const signupPage = ref(1)
const signupTotal = ref(0)
const published = ref([])
const pubPage = ref(1)
const pubTotal = ref(0)

const memberDialog = ref(false)
const memberLoading = ref(false)
const memberActivity = ref(null)
const members = ref([])
const memberTotal = ref(0)
const memberPage = ref(1)
const memberPageSize = 10

let versionSignups = 0
async function loadSignups(background = false) {
  const request = ++versionSignups
  if (background !== true) loading.value = true
  try {
    const res = await mySignups({ pageNum: signupPage.value, pageSize: 10 }, { silent: background === true })
    if (request !== versionSignups) return
    signups.value = res.list
    signupTotal.value = res.total
  } finally {
    if (background !== true) loading.value = false
  }
}

let versionPublished = 0
async function loadPublished(background = false) {
  const request = ++versionPublished
  if (background !== true) loading.value = true
  try {
    const res = await myActivities({ pageNum: pubPage.value, pageSize: 10 }, { silent: background === true })
    if (request !== versionPublished) return
    published.value = res.list
    pubTotal.value = res.total
  } finally {
    if (background !== true) loading.value = false
  }
}

function editActivity(row) {
  router.push(`/activity/publish?id=${row.id}`)
}

async function loadMembers(page) {
  if (!memberActivity.value) return
  memberLoading.value = true
  try {
    const res = await activityMembers(memberActivity.value.id, { pageNum: page, pageSize: memberPageSize })
    members.value = res?.list || []
    memberTotal.value = res?.total || 0
    memberPage.value = page
  } finally {
    memberLoading.value = false
  }
}

function onMemberPageChange(page) {
  loadMembers(page)
}

async function openMembers(row) {
  memberActivity.value = row
  memberDialog.value = true
  await loadMembers(1)
}
async function handleMember(row, approve) {
  try {
    await handleMemberApi(row.id, approve)
    ElMessage.success(approve ? '已同意报名' : '已拒绝报名')
    if (memberActivity.value) {
      await loadMembers(memberPage.value)
    }
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
  }
}

function refreshTab(background = false) {
  if (tab.value === 'published') return loadPublished(background)
  if (tab.value === 'signup') return loadSignups(background)
}
onMounted(() => refreshTab())
watch(tab, () => refreshTab())
useVisibleRefresh(() => !memberDialog.value && !loading.value && refreshTab(true))
</script>

<style scoped src="../../styles/records.css" />

<style scoped>
.signup-ticket { position: relative; padding-right: 112px; background: var(--campus-warm); border: none; }
.signup-ticket.accepted { background: var(--brand-soft); }
.signup-ticket .record-head > .el-tag {
  position: absolute; inset: 50% 18px auto auto; transform: translateY(-50%) rotate(-9deg);
  background: transparent; border: 1.5px solid currentColor; font-weight: 650;
}
.signup-ticket .record-head > .el-tag--warning { color: var(--campus-clay); }
.signup-ticket::before {
  position: absolute; content: ''; right: 91px; inset-block: 6px;
  border-right: 1.5px dashed color-mix(in srgb, var(--ink) 22%, transparent);
}
.signup-ticket::after {
  content: ''; position: absolute; right: 84px; top: 0; width: 16px; height: 100%;
  background: radial-gradient(circle at top, var(--surface) 7px, transparent 8px),
              radial-gradient(circle at bottom, var(--surface) 7px, transparent 8px);
}
.member-title { margin-bottom: 12px; font-weight: 650; }
.member-pager { display: flex; justify-content: center; flex-wrap: wrap; margin-top: 12px; }
:global(.activity-member-dialog .el-dialog__body > .el-table) { max-width: 100%; }
@media (max-width: 640px) {
  .signup-ticket { padding-right: 87px; }
  .signup-ticket .record-head > .el-tag { right: 11px; padding: 3px 5px; }
  .signup-ticket::before { right: 73px; }
  .signup-ticket::after { right: 66px; }
}
</style>
