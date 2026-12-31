<template>
  <div class="notice-detail" v-loading="loading">
    <RouterLink to="/notice" class="text-btn detail-back">返回校园公告</RouterLink>
    <WtDetailState v-if="loadError" :title="state.title" :description="state.description" :retryable="state.retryable" to="/notice" link-text="返回公告列表" @retry="load" />
    <el-card v-if="notice" shadow="never">
      <header class="article-header">
        <div>
          <h1 class="title">{{ notice.title }}</h1>
          <time v-if="notice.publishTime" class="time" :datetime="notice.publishTime">{{ formatTime(notice.publishTime) }} 发布</time>
        </div>
        <el-image v-if="notice.cover" class="notice-cover" :src="notice.cover" alt="公告配图" :preview-src-list="[notice.cover]" fit="cover" preview-teleported />
      </header>
      <el-divider />
      <!-- 公告内容为 Markdown -->
      <div class="md-body" v-html="renderMarkdown(notice.content)" />
    </el-card>
  </div>
</template>

<script setup>
import { useVisibleRefresh } from '../../utils/publication.mjs'
import { onMounted, reactive, ref, watch } from 'vue'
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

let version = 0
async function load(background = false) {
  const request = ++version
  if (background !== true) loading.value = true
  loadError.value = ''
  try {
    const data = await noticeDetail(Number(route.params.id), { silent: true })
    if (request === version) notice.value = data
  } catch (error) {
    if (request !== version || (background === true && Number(error.code) !== 404)) return
    notice.value = null
    Object.assign(state, detailState(error, '公告不存在或未发布', '它可能已被撤下，或者链接不完整。'))
    loadError.value = state.description
  } finally {
    if (request === version) loading.value = false
  }
}

onMounted(load)
watch(() => route.params.id, () => load())
useVisibleRefresh(() => !loading.value && notice.value && load(true))
</script>

<style scoped>
.notice-detail { max-width: 900px; margin-inline: auto; min-width: 0; }
.detail-back { display: inline-flex; align-items: center; min-height: var(--ui-touch); gap: 8px; margin-bottom: 12px; color: var(--brand); font-size: var(--fs-sm); font-weight: 600; }
.detail-back::before { content: '←'; font-size: var(--fs-h3); }
.notice-detail :deep(.el-card) { border-color: var(--line); border-radius: var(--r-lg); background: var(--surface); }
.notice-detail :deep(.el-card__body) { min-width: 0; padding: clamp(20px, 4vw, 48px); }
.article-header { display: flex; align-items: center; justify-content: space-between; gap: 22px; }
.article-header > div { min-width: 0; }
.notice-cover { width: 22%; aspect-ratio: 1.48; flex: none; border-radius: var(--r-md); }
.title { margin: 0; font-weight: 700; color: var(--ink); font-size: clamp(23px, 3vw, 30px); line-height: 1.45; overflow-wrap: anywhere; text-wrap: balance; }
.time { display: inline-block; margin-top: 14px; font-size: var(--fs-sm); color: var(--ink-3); }
.notice-detail :deep(.el-divider) { border-color: var(--line); margin-block: 22px 24px; }
.md-body { min-width: 0; line-height: 1.85; font-size: var(--fs-body); color: var(--ink-2); overflow-wrap: anywhere; }
.md-body :deep(p) { margin: 0 0 1em; }
.md-body :deep(h1), .md-body :deep(h2), .md-body :deep(h3), .md-body :deep(h4) { margin: 1.35em 0 .5em; color: var(--ink); line-height: 1.45; }
.md-body :deep(h1) { font-size: 1.6em; }
.md-body :deep(h2) { font-size: 1.35em; }
.md-body :deep(h3), .md-body :deep(h4) { font-size: 1.15em; }
.md-body :deep(ul), .md-body :deep(ol) { margin: .7em 0 1em; padding-inline-start: 1.6em; }
.md-body :deep(ul) { list-style: disc; }
.md-body :deep(ol) { list-style: decimal; }
.md-body :deep(li) { margin-block: .3em; }
.md-body :deep(li p) { margin-bottom: .4em; }
.md-body :deep(a) { color: var(--brand-strong); text-decoration: underline; text-underline-offset: .18em; }
.md-body :deep(blockquote) { margin: 1em 0; padding: 12px 16px; border-inline-start: 3px solid var(--campus-leaf); border-radius: 0 var(--r-sm) var(--r-sm) 0; background: var(--campus-leaf-soft); color: var(--ink-2); }
.md-body :deep(blockquote > :last-child) { margin-bottom: 0; }
.md-body :deep(hr) { border: 0; border-top: 1px solid var(--line); margin: 24px 0; }
.md-body :deep(img) { max-width: 100%; height: auto; margin: 12px auto; border-radius: var(--r-sm); }
.md-body :deep(pre), .md-body :deep(table) { display: block; max-width: 100%; overflow-x: auto; margin-block: 1em; }
.md-body :deep(pre) { padding: 14px 16px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); line-height: 1.65; }
.md-body :deep(code) { font-family: var(--font-mono); font-size: .92em; padding: .1em .3em; border-radius: 4px; background: var(--surface-2); color: var(--brand-strong); }
.md-body :deep(pre code) { padding: 0; background: transparent; color: inherit; white-space: pre; }
.md-body :deep(table) { border-collapse: collapse; }
.md-body :deep(th), .md-body :deep(td) { border: 1px solid var(--line-strong); padding: 8px 12px; }
.md-body :deep(th) { color: var(--ink); background: var(--surface-2); }
.md-body :deep(.hljs-comment) { color: var(--ink-3); }
:global(:root[data-theme="dark"] .notice-detail .hljs-keyword), :global(:root[data-theme="dark"] .notice-detail .hljs-title) { color: var(--purple); }
:global(:root[data-theme="dark"] .notice-detail .hljs-string), :global(:root[data-theme="dark"] .notice-detail .hljs-attr) { color: var(--campus-leaf); }
:global(:root[data-theme="dark"] .notice-detail .hljs-number), :global(:root[data-theme="dark"] .notice-detail .hljs-literal) { color: var(--campus-clay); }
.md-body :deep(> :first-child) { margin-top: 0; }
.md-body :deep(> :last-child) { margin-bottom: 0; }
@media (max-width: 640px) {
  .article-header { flex-direction: column; align-items: stretch; gap: 14px; }
  .notice-cover { width: 100%; max-height: 195px; }
  .notice-detail :deep(.el-card__body) { padding: 18px 16px 24px; }
  .notice-detail :deep(.el-divider) { margin-block: 18px; }
}
</style>
