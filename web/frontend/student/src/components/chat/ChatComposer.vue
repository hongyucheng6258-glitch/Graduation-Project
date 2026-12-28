<template>
  <div class="composer">
    <el-upload :show-file-list="false" :http-request="upload" accept="image/*" :disabled="uploading">
      <el-button circle :loading="uploading" aria-label="发送图片"><el-icon><Picture /></el-icon></el-button>
    </el-upload>
    <el-input v-model="text" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" maxlength="2000" placeholder="输入消息…" aria-label="输入消息" title="Enter 发送，Shift+Enter 换行" @keydown.enter.exact="submitFromKeyboard" />
    <el-button type="primary" :disabled="!text.trim()" @click="submit">发送</el-button>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Picture } from '@element-plus/icons-vue'
import { MAX_IMAGE_BYTES } from '../../utils/imageUpload.mjs'
import { uploadImage } from '../../api/user'

const emit = defineEmits(['send'])
const text = ref('')
const uploading = ref(false)
function submitFromKeyboard(event) {
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  submit()
}
function submit() {
  const value = text.value.trim()
  if (!value) return
  emit('send', 'text', value)
  text.value = ''
}
async function upload({ file }) {
  if (file.size > MAX_IMAGE_BYTES) return ElMessage.warning('单张图片不能超过 3 MB')
  uploading.value = true
  try {
    const result = await uploadImage(file)
    emit('send', 'image', { url: result.url, resourceId: result.resourceId })
  } catch (error) {
    ElMessage.error(error.message || '图片上传失败')
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.composer {
  flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 10px; align-items: end;
  padding: 12px 16px max(12px, env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: var(--surface); min-width: 0;
}
.composer :deep(.el-upload .el-button) { width: var(--ui-touch); height: var(--ui-touch); color: var(--brand-strong); border-color: var(--brand-line); background: var(--brand-soft); }
.composer :deep(.el-textarea) { min-width: 0; }
.composer :deep(.el-textarea__inner) { min-height: var(--ui-touch) !important; border-radius: var(--r-lg); padding: 11px 17px; resize: none; font-size: 16px; color: var(--ink); background: var(--surface-2); line-height: 1.4; }
.composer > .el-button { min-height: var(--ui-touch); min-width: 76px; padding-inline: 14px; margin: 0; border-radius: var(--r-pill); background: var(--brand); border-color: var(--brand); color: var(--brand-ink); font-weight: 600; }
.composer > .el-button:hover:not(.is-disabled) { background: var(--brand-strong); border-color: var(--brand-strong); }
.composer > .el-button.is-disabled { opacity: .55; }
@media (max-width: 480px) {
  .composer { padding: 9px 8px max(9px, env(safe-area-inset-bottom)); gap: 6px; }
  .composer :deep(.el-textarea__inner) { padding-inline: 9px; }
  .composer > .el-button { min-width: var(--ui-touch); padding-inline: 10px; }
}
</style>
