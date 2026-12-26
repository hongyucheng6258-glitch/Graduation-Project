<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="qa-list">
    <WtFeature image="/images/generated-ai-study.webp" title="互助问答"
      description="把问题说清楚，让有经验的同学帮你解答。">
      <button class="btn primary" type="button" @click="goPublish">＋ 我要提问</button>
      <RouterLink class="btn" to="/qa/my">我的提问</RouterLink>
    </WtFeature>
    <div class="toolbar">
      <div class="chips">
        <button type="button" class="chip" :aria-pressed="category === ''" @click="selectCategory('')">全部</button>
        <button v-for="c in categories" :key="c" type="button" class="chip" :aria-pressed="category === c" @click="selectCategory(c)">{{ c }}</button>
      </div>
      <el-input v-model="keyword" class="collection-search" aria-label="搜索问题" placeholder="搜索问题…" clearable @keyup.enter="search" @clear="search">
        <template #append><el-button @click="search">搜索</el-button></template>
      </el-input>
    </div>

    <div class="collection-count" v-if="!loading && !loadError">{{ total }} 个问题</div>
    <div class="q-list" v-loading="loading">
      <RouterLink v-for="q in list" :key="q.id" class="q-card" :to="`/qa/detail/${q.id}`">
        <span class="answer-count" :class="{ accepted: q.status === 1 }"><b>{{ q.answerCount ?? 0 }}</b><small>回答</small></span>
        <div class="q-card__body">
          <h2 class="title">{{ q.title }}</h2>
          <p v-if="q.content" class="content">{{ q.content }}</p>
          <div class="q-card__top">
            <span v-if="q.category" class="cat">{{ q.category }}</span>
            <span v-if="q.status === 1" class="solved">{{ QA_STATUS[1] }}</span>
            <span v-else class="pending">{{ q.answerCount ? QA_PENDING_ADOPT : QA_STATUS[0] }}</span>
          </div>
          <div class="meta">
            <span v-if="q.publisherNickname" class="author">
              <el-avatar :size="20" :src="q.publisherAvatar">{{ q.publisherNickname.charAt(0) }}</el-avatar>
              {{ q.publisherNickname }}
            </span>
            <span v-if="q.createTime">{{ fromNow(q.createTime) }}</span>
            <span v-if="q.viewCount != null">{{ viewUnit(q.viewCount) }}</span>
          </div>
        </div>
      </RouterLink>
    </div>
    <EmptyBox v-if="!loadError && !loading && !list.length" description="还没有问题，来问第一个吧" />
    <el-pagination
      v-model:current-page="pageNum"
      :total="total"
      :page-size="12"
      layout="prev, pager, next"
      @current-change="load"
      hide-on-single-page
    />
  </div>
</template>

<script setup>
import WtFeature from '../../components/wt/WtFeature.vue'
import { useListState } from '../../utils/list-state'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import EmptyBox from '../../components/EmptyBox.vue'
import { listQuestion } from '../../api/qa'
import { useUserStore } from '../../store/user'
import { fromNow } from '../../utils/date'
import { QA_STATUS, QA_PENDING_ADOPT, viewUnit } from '../../constants/copy'

const router = useRouter()
const userStore = useUserStore()
const categories = ['课程', '考试', '技术', '生活', '其他']
const keyword = ref('')
const category = ref('')
const list = ref([])
const pageNum = ref(1)
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
useListState('qa', { pageNum, keyword, category })

function selectCategory(c) {
  category.value = c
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
    const res = await listQuestion({ keyword: keyword.value || undefined, category: category.value || undefined, pageNum: pageNum.value, pageSize: 12 })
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
  router.push('/qa/publish')
}

load()
</script>

<style scoped src="../../styles/collection.css"></style>
<style scoped>
.qa-list { max-width: 1020px; margin-inline: auto; min-width: 0; }
.q-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
.q-card {
  display: flex; align-items: flex-start; gap: 18px; padding: 18px 20px;
  border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); color: inherit;
  text-decoration: none; box-shadow: var(--shadow-sm); transition: border-color .18s, background .18s;
}
.q-card:hover { background: var(--surface-2); border-color: var(--brand-line); }
.q-card:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }
.q-card__top { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.q-card__body { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.answer-count {
  display: grid; justify-items: center; align-content: center; gap: 2px; flex: none; min-width: 62px; min-height: 60px; padding: 8px 6px;
  border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink-2);
}
.answer-count.accepted { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
.answer-count b { font-size: var(--fs-h2); line-height: 1.15; font-variant-numeric: tabular-nums; }
.answer-count small { font-size: var(--fs-cap); }
.author { display: inline-flex; align-items: center; gap: 6px; }
.cat, .solved, .pending { padding: 3px 10px; border-radius: var(--r-pill); font-size: var(--fs-xs); font-weight: 600; }
.cat { background: var(--brand-soft); color: var(--brand-strong); }
.solved { background: var(--campus-leaf-soft); color: var(--campus-leaf); }
.pending { background: var(--campus-clay-soft); color: var(--campus-clay); }
.title { margin: 0; color: var(--ink); font-size: var(--fs-h3); line-height: 1.45; transition: color .2s; }
.q-card:hover .title, .q-card:focus-visible .title { color: var(--brand-strong); }
.content {
  margin: 6px 0 0; font-size: var(--fs-sm); line-height: 1.65; color: var(--ink-2);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 10px; font-size: var(--fs-xs); color: var(--ink-3); }
@media (max-width: 640px) {
  .q-card { gap: 12px; padding: 14px; }
  .answer-count { min-width: 46px; min-height: 52px; }
  .answer-count b { font-size: 20px; }
  .title { font-size: 16px; }
}
</style>
