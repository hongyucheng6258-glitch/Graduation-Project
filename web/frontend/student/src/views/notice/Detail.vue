<template>
  <div class="notice-detail" v-loading="loading">
    <RouterLink to="/notice" class="text-btn detail-back">返回校园公告</RouterLink>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/notice" link-text="返回公告列表" @retry="load" />
    <el-card v-if="notice">
      <h1 class="title">{{ notice.title }}</h1>
      <time v-if="notice.publishTime" class="time" :datetime="notice.publishTime">{{ formatTime(notice.publishTime) }} 发布</time>
      <el-divider />
      <!-- 公告内容为 Markdown -->
      <div class="md-body" v-html="renderMarkdown(notice.content)" />
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { noticeDetail } from '../../api/notice'
import { formatTime } from '../../utils/date'
import { renderMarkdown } from '../../utils/markdown'
import WtDetailState from '../../components/wt/WtDetailState.vue'
import { detailState } from '../../utils/detailState.mjs'

const route = useRoute()
const notice = ref(null)
const loading = ref(false)
const loadError = ref('')
const state = reactive({ missing: true, title: '', description: '', retryable: false })

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    notice.value = await noticeDetail(Number(route.params.id), { silent: true })
  } catch (error) {
    notice.value = null
    Object.assign(state, detailState(error, '公告不存在或未发布', '它可能已被撤下，或者链接不完整。'))
    loadError.value = state.description
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.notice-detail { max-width: 820px; margin-inline: auto; }
.detail-back { display: inline-block; margin-bottom: 16px; }
.notice-detail :deep(.el-card) { border-color: var(--line); border-radius: var(--r-md); }
.notice-detail :deep(.el-card__body) { padding: clamp(15px, 3vw, 28px); }
.title { margin: 0; font-size: clamp(21px, 4vw, 29px); line-height: 1.4; overflow-wrap: anywhere; }
.time {
  display: block;
  font-size: 12px;
  color: var(--ink-3);
  margin-top: 8px;
}
.md-body {
  line-height: 1.9;
  font-size: 15px;
  overflow-wrap: anywhere;
}
.md-body :deep(h1), .md-body :deep(h2), .md-body :deep(h3) {
  margin: 16px 0 10px;
}
.md-body :deep(img) {
  max-width: 100%;
}
.md-body :deep(pre), .md-body :deep(table) { display: block; max-width: 100%; overflow-x: auto; }
</style>
