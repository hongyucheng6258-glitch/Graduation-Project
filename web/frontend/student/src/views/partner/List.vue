<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="partner-list">
    <WtFeature image="/images/generated-study-partner.webp" title="学习搭子"
      description="按学科和目标，找到一起自习的人。">
      <button class="btn primary" type="button" @click="goPublish">＋ 发布需求</button>
      <RouterLink class="btn" to="/qa">互助问答</RouterLink>
      <RouterLink class="btn" to="/ai/chat">向 AI 提问</RouterLink>
    </WtFeature>
    <div id="partner-results" class="toolbar">
      <div class="subject-filters" aria-label="学科快捷搜索">
        <button v-for="subject in subjects" :key="subject" type="button" class="subject-filter"
          :aria-pressed="activeKeyword === subject" @click="selectSubject(subject)">{{ subject || '全部' }}</button>
      </div>
      <el-input v-model="keyword" class="collection-search" aria-label="搜索学习搭子" placeholder="搜索科目/目标/介绍…" clearable @keyup.enter="search" @clear="search">
        <template #append><el-button @click="search">搜索</el-button></template>
      </el-input>
    </div>

    <div class="collection-count" v-if="!loading && !loadError">{{ total }} 条学习需求</div>
    <div class="grid" v-loading="loading">
      <article v-for="p in list" :key="p.id" class="p-card">
        <div><span class="subject">{{ p.subject }}</span></div>
        <h2 v-if="p.goal" class="goal">{{ p.goal }}</h2>
        <p v-if="p.intro" class="intro">{{ p.intro }}</p>
        <div v-if="p.schedule || p.contact" class="meta">
          <span v-if="p.schedule">时间 {{ p.schedule }}</span>
          <span v-if="p.contact">联系 {{ p.contact }}</span>
        </div>
        <div v-if="p.userId" class="card-actions">
          <RouterLink class="p-card__author" :to="isOwn(p) ? '/profile' : `/user/${p.userId}`">
            <el-avatar :size="28" :src="p.publisherAvatar">{{ p.publisherNickname?.charAt(0) || '同' }}</el-avatar>
            <span>{{ p.publisherNickname || '校园同学' }}</span>
          </RouterLink>
          <el-button v-if="!isOwn(p)" plain type="primary" size="small" @click="invite(p)">私信邀约</el-button>
        </div>
      </article>
    </div>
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
import { useListState } from '../../utils/list-state'
import { ref } from 'vue'
import WtFeature from '../../components/wt/WtFeature.vue'
import { useRouter } from 'vue-router'
import EmptyBox from '../../components/EmptyBox.vue'
import { listPartner } from '../../api/partner'
import { useUserStore } from '../../store/user'
import { startChat } from '../../utils/startChat'

const router = useRouter()
const userStore = useUserStore()
const subjects = ['', '计算机', '英语', '数学', '经管', '文科']
const keyword = ref('')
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
.partner-list { max-width: 1100px; margin-inline: auto; min-width: 0; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 16px; }
.p-card {
  display: flex; flex-direction: column; min-width: 0; padding: 20px;
  border: 1px solid var(--line); border-radius: var(--r-md);
  background: var(--surface); box-shadow: var(--shadow-sm); overflow-wrap: anywhere;
}
.p-card:focus-within { border-color: var(--brand-line); }
.subject {
  display: inline-block; padding: 4px 10px; border-radius: var(--r-pill);
  background: var(--campus-leaf-soft); color: var(--campus-leaf);
  font-size: var(--fs-xs); font-weight: 600;
}
.goal { margin: 9px 0 0; color: var(--ink); font-size: var(--fs-h3); line-height: 1.45; }
.intro { margin: 8px 0 0; font-size: var(--fs-sm); line-height: 1.65; color: var(--ink-2); white-space: pre-wrap; }
.meta {
  display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 12px; padding: 10px 12px;
  border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink-2); font-size: var(--fs-xs);
}
.meta span { min-width: 0; }
.card-actions {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  margin-top: auto; padding-top: 16px;
}
.p-card__author { display: inline-flex; align-items: center; gap: 8px; min-width: 0; min-height: var(--ui-control); color: var(--ink-2); font-size: var(--fs-xs); text-decoration: none; }
.p-card__author:hover { color: var(--brand-strong); }
.p-card__author :deep(.el-avatar) { flex: none; background: var(--brand-soft); color: var(--brand-strong); }
.card-actions :deep(.el-button) { min-height: var(--ui-control); font-size: var(--fs-xs); padding-inline: 14px; }
@media (max-width: 640px) {
  .grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .p-card { padding: 15px; }
  .goal { font-size: 17px; }
  .card-actions { padding-top: 12px; }
  .p-card__author, .card-actions :deep(.el-button) { min-height: var(--ui-touch); }
}
</style>
