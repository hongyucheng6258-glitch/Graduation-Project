<template>
  <div v-if="loadError" class="load-error" role="alert"><span>{{ loadError }}</span><button type="button" class="text-btn" @click="load">重新加载</button></div>
  <div class="qa-list">
    <StudyHeader title="互助问答">
      <RouterLink class="btn" to="/qa/my">我的提问</RouterLink>
      <button class="btn primary" type="button" @click="goPublish">＋ 我要提问</button>
    </StudyHeader>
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
    <QuestionRows :list="list" :loading="loading" />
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
import { useRoute } from 'vue-router'
import StudyHeader from '../ai/StudyHeader.vue'
import QuestionRows from './QuestionRows.vue'
import { useListState } from '../../utils/list-state'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import EmptyBox from '../../components/EmptyBox.vue'
import { listQuestion } from '../../api/qa'
import { useUserStore } from '../../store/user'

const router = useRouter()
const userStore = useUserStore()
const categories = ['课程', '考试', '技术', '生活', '其他']
const keyword = ref(String(useRoute().query.q || ''))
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
.qa-list { max-width: 1120px; min-width: 0; margin-inline: auto; }
</style>
