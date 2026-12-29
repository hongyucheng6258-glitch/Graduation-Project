<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="partner-list">
    <StudyHeader title="学习搭子">
      <button class="btn primary" type="button" @click="goPublish">＋ 发布需求</button>
    </StudyHeader>
    <div id="partner-results" class="toolbar">
      <div class="subject-filters" aria-label="学科快捷搜索">
        <button v-for="subject in subjects" :key="subject" type="button" class="subject-filter"
          :aria-pressed="activeKeyword === subject" @click="selectSubject(subject)">{{ subject || '全部' }}</button>
      </div>
      <el-input v-model="keyword" class="collection-search" aria-label="搜索学习搭子" placeholder="搜索科目、目标或介绍" clearable @keyup.enter="search" @clear="search">
        <template #append><el-button @click="search">搜索</el-button></template>
      </el-input>
    </div>

    <div class="collection-count" v-if="!loading && !loadError">{{ total }} 条学习需求</div>
    <div class="grid" v-loading="loading">
      <article v-for="p in list" :key="p.id" class="p-card">
        <div class="card-top">
          <RouterLink v-if="p.userId" class="p-card__author" :to="isOwn(p) ? '/profile' : `/user/${p.userId}`">
            <el-avatar :size="36" :src="campusAvatar(p.publisherAvatar, p.publisherNickname)">{{ p.publisherNickname?.charAt(0) || '同' }}</el-avatar>
            <span>{{ p.publisherNickname || '校园同学' }}</span>
          </RouterLink>
          <span class="subject">{{ p.subject }}</span>
        </div>
        <h2 v-if="p.goal" class="goal">{{ p.goal }}</h2>
        <p v-if="p.intro" class="intro">{{ p.intro }}</p>
        <div class="card-actions">
          <div class="meta">
            <span v-if="p.schedule"><el-icon><Clock /></el-icon> {{ p.schedule }}</span>
            <span v-if="p.contact"><el-icon><ChatDotRound /></el-icon> {{ p.contact }}</span>
          </div>
          <el-button v-if="p.userId && !isOwn(p)" type="primary" round @click="userStore.isLoggedIn ? editor.open(p) : router.push('/login?redirect=/partner')">约自习</el-button>
          <el-button v-if="p.userId && !isOwn(p)" type="primary" plain round @click="invite(p)">私信邀约</el-button>
        </div>
      </article>
    </div>
    <PlanEditor ref="editor" />
    <EmptyBox v-if="!loadError && !loading && !list.length" description="暂无搭子信息，来发布第一条吧" />
    <el-pagination
      v-model:current-page="pageNum"
      :total="total"
      :page-size="12"
      layout="prev, pager, next"
      @current-change="load"
    />
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router'
import PlanEditor from '../../components/PlanEditor.vue'
const editor = ref()
import { useListState } from '../../utils/list-state'
import { ref } from 'vue'
import StudyHeader from '../ai/StudyHeader.vue'
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { Clock, ChatDotRound } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import EmptyBox from '../../components/EmptyBox.vue'
import { listPartner } from '../../api/partner'
import { useUserStore } from '../../store/user'
import { startChat } from '../../utils/startChat'

const router = useRouter()
const userStore = useUserStore()
const subjects = ['', '计算机', '英语', '数学', '经管', '文科']
const keyword = ref(String(useRoute().query.q || ''))
const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
useListState('partner', { pageNum, keyword })
const activeKeyword = ref(keyword.value.trim())

function selectSubject(subject) {
  keyword.value = subject
  search()
}

function search() {
  pageNum.value = 1
  load()
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    activeKeyword.value = keyword.value.trim()
    const res = await listPartner({ keyword: activeKeyword.value || undefined, pageNum: pageNum.value, pageSize: 12 })
    list.value = res.list
    total.value = res.total
  } catch (error) {
    loadError.value = error.message || '内容加载失败，请重试'
  } finally {
    loading.value = false
  }
}

function goPublish() {
  if (!userStore.isLoggedIn) {
    ElMessage.warning('请先登录')
    router.push('/login')
    return
  }
  router.push('/partner/publish')
}

function isOwn(partner) {
  return Number(partner.userId) === Number(userStore.userInfo?.id)
}

async function invite(partner) {
  try {
    await startChat(router, userStore, partner.userId, { type: 'profile', id: partner.userId })
  } catch (error) {
    ElMessage.error(error.message || '暂时无法发起私信，请重试')
  }
}

load()
</script>

<style scoped src="../../styles/collection.css"></style>
<style scoped>
#partner-results { scroll-margin-top: 84px; }
.partner-list { min-width: 0; }
.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; margin-bottom: 18px; }
.p-card {
  display: flex; flex-direction: column; min-width: 0; padding: 20px 22px;
  border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface);
  overflow-wrap: anywhere; transition: border-color .2s;
}
.p-card:focus-within, .p-card:hover { border-color: var(--brand-line); }
.card-top, .card-actions { flex-wrap:wrap; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.subject {
  padding: 4px 10px; border-radius: 8px 3px 8px 3px;
  background: var(--campus-leaf-soft); color: var(--campus-leaf);
  font-size: var(--fs-xs); font-weight: 650; max-width: 56%;
}
.p-card:nth-child(3n + 2) .subject { color: var(--campus-clay); background: var(--campus-clay-soft); }
.p-card:nth-child(3n) .subject { color: var(--gold-strong); background: var(--gold-soft); }
.goal { margin-top: 14px; font-size: 19px; line-height: 1.5; text-wrap: pretty; }
.intro { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.8; color: var(--ink-2); white-space: pre-wrap; }
.card-actions { flex-wrap: wrap; padding-top: 14px; border-top: 1px dashed var(--line-strong); }
.p-card > :nth-last-child(2) { margin-bottom: auto; padding-bottom: 18px; }
.meta { display: grid; gap: 5px; color: var(--ink-2); font-size: var(--fs-xs); flex: 1 1 118px; min-width: 0; }
.meta span { display: flex; gap: 7px; align-items: baseline; min-width: 0; }
.meta .el-icon { align-self: flex-start; margin-top: 3px; color: var(--ink-3); }
.p-card__author { display: inline-flex; align-items: center; gap: 10px; min-width: 0; min-height: var(--ui-control); color: var(--ink-2); font-size: var(--fs-sm); font-weight: 550; }
.p-card__author:hover { color: var(--brand-strong); }
.p-card__author :deep(.el-avatar) { flex: none; }
.card-actions :deep(.el-button) { min-height: var(--ui-control); font-size: var(--fs-xs); padding-inline: 14px; }
@media (max-width: 1060px) {
  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 680px) {
  .grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .p-card { padding: 16px; }
  .goal { font-size: 17px; }
  .p-card__author, .card-actions :deep(.el-button) { min-height: var(--ui-touch); }
}
</style>
