<template>
  <WtPageHeader :title="id || draftId ? '编辑公告' : '新建公告'">
    <el-button @click="router.push(listLocation)"><CampusIcon name="left" :size="16" />公告列表</el-button>
  </WtPageHeader>

  <el-card v-if="loadError" class="notice-editor">
    <el-result icon="warning" :title="loadTitle" :sub-title="loadError">
      <template #extra>
        <el-button v-if="loadRetryable" @click="loadNotice">重试</el-button>
        <el-button type="primary" @click="$router.push({ name: 'NoticeManage' })">返回公告管理</el-button>
      </template>
    </el-result>
  </el-card>

  <div v-else v-loading="loading" class="editor-row">
    <el-card shadow="never" class="notice-editor">
      <el-alert v-if="draftId" :title="draftMessage" :closable="false" type="info" show-icon />
      <a v-if="savedNoticeId" :href="router.resolve({ name: 'NoticeEdit', params: { id: savedNoticeId } }).href">打开已保存公告</a>
      <el-form v-if="!draftId || draftReady" label-position="top">
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="64" show-word-limit placeholder="用一句话说明公告内容" />
        </el-form-item>
        <el-form-item v-if="!draftId" label="封面图片地址（选填）">
          <el-input v-model="form.cover" clearable placeholder="粘贴已上传图片的 URL" />
        </el-form-item>
        <el-form-item label="内容" required>
          <section class="editor-pane" aria-label="Markdown 编辑">
            <div class="format">
              <button v-for="tool in tools" :key="tool.icon" type="button" :aria-label="tool.label" :title="tool.label" @click="format(tool)">
                <CampusIcon :name="tool.icon" :size="16" />
              </button>
              <small>支持 Markdown</small>
            </div>
            <el-input ref="editor" v-model="form.content" type="textarea" :rows="14" class="md-editor" aria-label="公告 Markdown 内容"
                      placeholder="支持 Markdown 语法，使用 # 标题、**加粗**、- 列表" />
          </section>
        </el-form-item>
        <el-form-item class="editor-actions">
          <el-button :loading="saving" @click="save(false)"><CampusIcon name="save" :size="16" />保存草稿</el-button>
          <el-button v-if="!draftId" type="primary" :loading="saving" @click="save(true)"><CampusIcon name="send" :size="16" />保存并发布</el-button>
        </el-form-item>
      </el-form>
    </el-card>
    <aside v-if="!draftId || draftReady" aria-label="公告实时预览">
      <b>学生端预览</b>
      <article class="phone">
        <header><CampusIcon name="left" :size="16" />校园公告<CampusIcon name="more" :size="16" /></header>
        <h2>{{ form.title || '公告标题' }}</h2>
        <img v-if="cover && !coverError" :src="cover" alt="公告封面" referrerpolicy="no-referrer" @error="coverError = true" />
        <p v-if="coverError" class="cover-error">封面无法显示，请检查地址</p>
        <div class="md-preview" v-html="preview" />
      </article>
    </aside>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch, nextTick } from 'vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import { resolveAssetUrl } from '../../utils/image'
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import { useRoute, useRouter } from 'vue-router'
import { noticeListLocation } from '../../layout/adminNavigation.mjs'
import MarkdownIt from 'markdown-it'
import { createNotice, updateNotice, publishNotice, noticeDetail } from '../../api/notice'
import { getNoticeDraft, saveNoticeDraft } from '../../api/assistant'

const route = useRoute()
const router = useRouter()
const listLocation = computed(() => noticeListLocation(route.query.page, route.query.status))
const id = route.params.id || null
const draftId = !id && typeof route.query.draft === 'string' ? route.query.draft : ''
const md = new MarkdownIt({ breaks: true })
const form = reactive({ title: '', content: '', cover: '' })
const loading = ref(false)
const loadError = ref('')
const loadFailed = ref(false)
const loadTitle = computed(() => (loadFailed.value ? '公告加载失败' : '公告不存在或已删除'))
const loadRetryable = computed(() => loadFailed.value)
const saving = ref(false)
const draftReady = ref(false)
const savedNoticeId = ref(null)
const draftMessage = ref('正在加载公告草稿…')

const editor = ref()
const coverError = ref(false)
const cover = computed(() => /^(https?:\/\/|\/)/i.test(form.cover?.trim()) ? resolveAssetUrl(form.cover.trim()) : '')
watch(cover, () => { coverError.value = false })
const tools = [
  { icon:'heading', label:'小标题', prefix:'## ' }, { icon:'bold', label:'加粗', prefix:'**', suffix:'**' },
  { icon:'list', label:'列表', prefix:'- ' }, { icon:'quote', label:'引用', prefix:'> ' }
]
async function format({ label, prefix, suffix = '' }) {
  const field = editor.value.textarea
  const { selectionStart:start, selectionEnd:end, value } = field
  const selected = value.slice(start,end) || label
  const line = !suffix && start && value[start-1] !== '\n' ? '\n' : ''
  form.content = value.slice(0,start) + line + prefix + selected + suffix + value.slice(end)
  await nextTick()
  const cursor = start + line.length + prefix.length
  field.focus()
  field.setSelectionRange(cursor, cursor + selected.length)
}

const preview = computed(() => md.render(form.content || ''))

onMounted(async () => {
  if (draftId) {
    loading.value = true
    try {
      const draft = await getNoticeDraft(draftId)
      if (draft.noticeId) {
        savedNoticeId.value = draft.noticeId
        draftMessage.value = '草稿已保存，可打开公告继续编辑。'
      } else if (draft.state === 'EXPIRED') {
        draftMessage.value = '草稿已过期，请回到管理助手重新生成。'
      } else {
        Object.assign(form, { title: draft.title, content: draft.content })
        draftReady.value = true
        draftMessage.value = '请核对文案中的待核对内容。保存后可在公告管理预览并发布。'
      }
    } catch (e) {
      draftMessage.value = e.message || '无法读取公告草稿'
    } finally {
      loading.value = false
    }
    return
  }
  await loadNotice()
})

async function loadNotice() {
  if (!id) return
  loading.value = true
  loadError.value = ''
  try {
    const n = await noticeDetail(id, { silent: true })
    Object.assign(form, { title: n.title, content: n.content, cover: n.cover })
  } catch (e) {
    // 公告被删除后旧链接仍可打开，给出明确结果页而不是一张空表单
    const missing = Number(e?.code) === 404
    loadFailed.value = !missing
    loadError.value = missing ? '它可能已被删除，或者链接不完整。' : '网络或服务暂时不可用，请稍后重试。'
  } finally {
    loading.value = false
  }
}

async function save(andPublish) {
  if (saving.value || (draftId && !draftReady.value)) return
  if (!form.title.trim() || !form.content.trim()) {
    ElMessage.warning('标题与内容必填')
    return
  }
  saving.value = true
  try {
    if (draftId) {
      await saveNoticeDraft(draftId, { title: form.title, content: form.content })
      ElMessage.success('草稿已保存')
      await router.push(listLocation.value)
      return
    }
    let noticeId = id || savedNoticeId.value
    if (noticeId) {
      await updateNotice(noticeId, form)
    } else {
      const n = await createNotice(form)
      noticeId = n.id
      savedNoticeId.value = noticeId
    }
    if (andPublish) {
      await publishNotice(noticeId)
      ElMessage.success('公告已发布，学生端可查看')
    } else {
      ElMessage.success('草稿已保存')
    }
    router.push(listLocation.value)
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.notice-editor { min-width: 0; border-radius: var(--r-lg); }
.notice-editor :deep(.el-card__header) { color: var(--ink); font-size: var(--fs-h3); font-weight: 650; background: var(--surface-2); border-color: var(--line); padding: 16px 20px; }
.notice-editor :deep(.el-card__body) { min-width: 0; padding: clamp(14px, 2vw, 24px); }
.notice-editor :deep(.el-alert) { margin-bottom: 16px; }
.notice-editor > :deep(.el-card__body > a) { display: inline-flex; min-height: var(--control-hit-size); align-items: center; color: var(--brand-strong); text-decoration: underline; margin-bottom: 12px; }
.notice-editor :deep(.el-form-item__label) { color: var(--ink); font-size: var(--fs-sm); line-height: 1.5; font-weight: 600; }
.notice-editor :deep(.el-input__wrapper) { min-height: var(--control-hit-size); }
.editor-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(335px,35%); gap:var(--gap); }
.editor-pane { width:100%; min-width:0; }
.format,header { display:flex; align-items:center; gap:6px; padding:6px 10px; border-radius:10px 10px 0 0; background:var(--surface-2); border:1px solid var(--line); border-bottom:0; }
.format button { display:grid; place-items:center; height:31px; width:32px; color:var(--ink-2); background:none; border:0; cursor:pointer; border-radius:7px; }
.format button:hover { color:var(--brand); background:var(--brand-soft); }
.format small { color:var(--ink-3); margin-left:auto; font-size:12px; }
.md-editor :deep(.el-textarea__inner) { line-height:1.8; padding:14px; border-radius:0 0 10px 10px; }
aside { background:radial-gradient(circle,var(--brand-line) 1px,transparent 1px) 0 0 / 14px 14px,var(--brand-soft); border-radius:var(--r-md); padding:22px; text-align:center; min-width:0; }
.phone { margin:14px auto 0; max-width:348px; border-radius:25px; padding:0 18px 20px; text-align:left; height:560px; overflow:auto; background:var(--surface); box-shadow:var(--shadow-md); overflow-wrap:anywhere; }
header { justify-content:space-between; padding:15px 0; border:0; border-bottom:1px solid var(--line); background:none; font-size:13px; font-weight:600; }
.phone h2 { font-size:20px; margin:17px 0 14px; }
.phone > img { width:100%; border-radius:11px; max-height:190px; object-fit:cover; }
.cover-error { color:var(--error); }
.md-preview { color:var(--ink-2); line-height:1.8; font-size:14px; margin-top:15px; }
.md-preview :deep(strong) { color:var(--brand); }
.md-preview:empty::before { content: '公告内容将显示在此处'; color: var(--ink-3); }
.md-preview :deep(h1), .md-preview :deep(h2), .md-preview :deep(h3) { margin: 1em 0 .45em; color: var(--ink); line-height: 1.45; }
.md-preview :deep(h1) { font-size: 1.55em; }
.md-preview :deep(h2) { font-size: 1.3em; }
.md-preview :deep(h3) { font-size: 1.15em; }
.md-preview :deep(p) { margin-block: .7em; }
.md-preview :deep(ol), .md-preview :deep(ul) { padding-inline-start: 1.5em; margin-block: .65em; }
.md-preview :deep(ol) { list-style: decimal; }
.md-preview :deep(ul) { list-style: disc; }
.md-preview :deep(blockquote) { margin: .8em 0; padding: 8px 14px; border-left: 3px solid var(--brand); background: var(--brand-soft); border-radius: 0 var(--r-xs) var(--r-xs) 0; }
.md-preview :deep(a) { color: var(--brand-strong); text-decoration: underline; text-underline-offset: 3px; }
.md-preview :deep(img) { max-width: 100%; height: auto; border-radius: var(--r-sm); }
.md-preview :deep(pre), .md-preview :deep(table) { display: block; max-width: 100%; overflow-x: auto; margin-block: 1em; }
.md-preview :deep(pre) { background: var(--surface); color: var(--ink); padding: 12px; border: 1px solid var(--line); border-radius: var(--r-xs); }
.md-preview :deep(code) { font-family: var(--font-mono); font-size: .92em; }
.md-preview :deep(th), .md-preview :deep(td) { padding: 8px 10px; border: 1px solid var(--line-strong); }
.md-preview :deep(> :first-child) { margin-top: 0; }
.editor-actions { margin-top: 24px; margin-bottom: 0; padding-top: 16px; border-top: 1px solid var(--line); }
.editor-actions :deep(.el-form-item__content) { display: flex; justify-content:flex-end; flex-wrap: wrap; gap: 8px; }
.editor-actions :deep(.el-button) { min-height: var(--control-hit-size); }
.editor-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 900px) {
  .editor-row { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .md-editor :deep(.el-textarea__inner) { min-height: 300px; }
  .phone { height:auto; min-height:320px; max-height:600px; }
}
@media (max-width: 480px) {
  .notice-editor :deep(.el-card__header) { padding: 14px; font-size: var(--fs-body); }
  aside { padding:14px; }
  .editor-actions :deep(.el-button) { flex: 1 1 auto; padding-inline: 12px; }
}
</style>
