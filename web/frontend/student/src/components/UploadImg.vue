<template>
  <!-- 多图上传组件：先传 /upload/image 拿 URL，再随表单提交（共享约定 #8） -->
  <div class="upload-img">
    <el-upload
      :show-file-list="false"
      :http-request="doUpload"
      accept="image/*"
      :disabled="uploading"
    >
      <el-button :loading="uploading" :disabled="uploading || (max > 1 && modelValue.length >= max)">
        <el-icon><Plus /></el-icon>
        {{ max === 1 && modelValue.length ? '更换头像' : '上传图片' }}（{{ modelValue.length }}/{{ max }}）
      </el-button>
    </el-upload>
    <div class="preview-list">
      <div v-for="(url, i) in previews" :key="modelValue[i]" class="preview-item">
        <el-image :src="url" fit="contain" class="preview-img" :preview-src-list="previews" :initial-index="i" />
        <el-icon class="remove" @click="remove(i)"><Close /></el-icon>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { Plus, Close } from '@element-plus/icons-vue'
import { imageLimitMessage } from '../utils/imageUpload.mjs'
import { pictureId } from '../../../shared/image.mjs'
import { picturePreview, uploadImage } from '../api/user'

const props = defineProps({
  // 图片URL数组（v-model）
  modelValue: { type: Array, default: () => [] },
  max: { type: Number, default: 9 },
  reference: Boolean
})
const emit = defineEmits(['update:modelValue', 'uploaded', 'uploading'])
const uploading = ref(false)

const local = reactive(new Map())
const previews = computed(() => props.modelValue.map(url => local.get(url) || url))
let disposed = false
function release(url) {
  if (local.get(url)?.startsWith('blob:')) URL.revokeObjectURL(local.get(url))
  local.delete(url)
}
watch(() => props.modelValue, urls => {
  for (const url of local.keys()) if (!urls.includes(url)) release(url)
  for (const url of urls) {
    const id = pictureId(url)
    if (!id || local.has(url)) continue
    picturePreview(id).then(data => {
      if (!disposed && props.modelValue.includes(url)) local.set(url, data)
    }).catch(() => { /* A public image can still load normally. */ })
  }
}, { immediate: true })
onUnmounted(() => {
  disposed = true
  for (const url of local.keys()) release(url)
})

async function doUpload({ file }) {
  const message = imageLimitMessage(file, props.modelValue, props.max)
  if (message) {
    ElMessage.warning(message)
    return
  }
  uploading.value = true
  emit('uploading', true)
  try {
    const res = await uploadImage(file, props.reference)
    if (disposed) return
    if (pictureId(res.url)) local.set(res.url, URL.createObjectURL(file))
    emit('uploaded', res)
    const nextList = props.max === 1
      ? [res.url]
      : [...props.modelValue, res.url]
    emit('update:modelValue', nextList)
  } finally {
    uploading.value = false
    emit('uploading', false)
  }
}

function remove(index) {
  const list = [...props.modelValue]
  list.splice(index, 1)
  emit('update:modelValue', list)
}
</script>

<style scoped>
.preview-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.preview-item {
  position: relative;
  width: 90px;
  height: 90px;
}
.preview-img {
  width: 90px;
  height: 90px;
  border-radius: 6px;
  background: var(--surface-2);
}
.remove {
  position: absolute;
  top: -6px;
  right: -6px;
  background: var(--error);
  color: #fff;
  border-radius: 50%;
  padding: 2px;
  cursor: pointer;
}
</style>
