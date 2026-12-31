<template>
  <CampusPublishDesk :title="editId ? '编辑信息' : '发布招领'" kind="lostfound" :form="form">
    <el-alert type="info" :closable="false" title="审核通过后，其他同学就能看到了。" style="margin-bottom: 16px" />
    <el-form :model="form" label-position="top">
      <el-form-item label="类型" required>
        <el-radio-group v-model="form.type">
          <el-radio :value="0">我丢了东西（失物）</el-radio>
          <el-radio :value="1">我捡到东西（招领）</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="标题" required>
        <el-input v-model="form.title" maxlength="64" show-word-limit placeholder="如：图书馆丢失黑色钱包" />
      </el-form-item>
      <el-form-item label="描述">
        <el-input v-model="form.description" type="textarea" :rows="4" placeholder="物品特征、时间地点等" />
      </el-form-item>
      <el-form-item class="half" label="地点">
        <PlaceInput v-model="form.location" placeholder="例如，图文信息中心一楼" />
      </el-form-item>
      <el-form-item class="half" label="发生时间">
        <el-date-picker v-model="form.happenTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
      </el-form-item>
      <el-form-item label="联系方式">
        <el-input v-model="form.contact" placeholder="手机号/微信号/QQ" />
      </el-form-item>
      <el-form-item label="图片">
        <UploadImg reference @uploading="imageUploading = $event" v-model="form.images" :max="6" />
      </el-form-item>
      <el-form-item class="publish-actions">
        <el-button type="primary" :disabled="imageUploading" :loading="submitting" @click="submit">提交审核</el-button>
        <el-button @click="$router.back()">取消</el-button>
      </el-form-item>
    </el-form>

    <!-- AI 智能匹配：仅"我丢了东西"时显示 -->
    <template v-if="form.type === 0 && !editId">
      <el-divider />
      <div class="match-head">
        <h3>智能失物匹配</h3>
        <span class="match-tip">地点、时间和首图配色可帮助筛选。审核通过后，有相似线索会发送站内通知。</span>
      </div>
      <el-button
        type="success"
        plain
        :loading="matching"
        :disabled="!form.title.trim() || imageUploading"
        @click="doMatch"
      >{{ matching ? '匹配中…' : '查找相似拾物' }}</el-button>

      <div v-if="matches.length" class="match-list">
        <div v-for="m in matches" :key="m.id" class="match-card">
          <div class="match-card__main">
            <b>可能找到了 · {{ m.title }}</b>
            <span class="match-reason">{{ m.reason }}</span>
            <div class="match-meta">
              <span v-if="m.location">{{ m.location }}</span>
              <span v-if="m.happenTime">{{ m.happenTime.replace('T', ' ') }}</span>
              <span v-if="m.publisherNickname">{{ m.publisherNickname }}</span>
            </div>
          </div>
          <el-button size="small" type="primary" @click="router.push(`/lostfound/detail/${m.id}`)">去看看</el-button>
        </div>
      </div>
      <el-empty v-else-if="matchedDone" description="暂未找到相似拾物，发布后如有新线索会通知你" :image-size="70" />
    </template>
    <template #tools>
      <AiAssistPanel :type="'lostfound'" type-name="失物招领" @fill="applyAssist" />
    </template>
  </CampusPublishDesk>
</template>

<script setup>
import { publicationMessage } from '../../utils/publication.mjs'
import { pictureId } from '../../../../shared/image.mjs'
import PlaceInput from '../../components/PlaceInput.vue'
import { reactive, ref, onMounted } from 'vue'
import CampusPublishDesk from '../../components/CampusPublishDesk.vue'
import { useRouter, useRoute } from 'vue-router'
import UploadImg from '../../components/UploadImg.vue'
import AiAssistPanel from '../../components/AiAssistPanel.vue'
import { publishLostFound, updateLostFound, lostFoundDetail, lostMatch } from '../../api/lostfound'

const router = useRouter()
const route = useRoute()
const editId = route.query.id ? Number(route.query.id) : 0
const form = reactive({ type: 0, title: '', description: '', location: '', happenTime: '', contact: '', images: [] })
const imageUploading = ref(false)
const submitting = ref(false)
const matching = ref(false)
const matchedDone = ref(false)
const matches = ref([])

onMounted(async () => {
  if (!editId) return
  try {
    const d = await lostFoundDetail(editId)
    form.type = d.type ?? 0
    form.title = d.title || ''
    form.description = d.description || ''
    form.location = d.location || ''
    form.happenTime = (d.happenTime || '').replace('T', ' ')
    form.contact = d.contact || ''
    form.images = d.imageList || []
  } catch (e) {
    ElMessage.error('加载信息失败')
    router.back()
  }
})

function applyAssist(data) {
  if (data.title) form.title = data.title
  if (data.content) form.description = data.content
}

/** AI 智能匹配：比对库中拾到记录 */
async function doMatch() {
  if (!form.title.trim()) {
    ElMessage.warning('请先填写丢失物品标题')
    return
  }
  matching.value = true
  matches.value = []
  matchedDone.value = false
  try {
    const res = await lostMatch({ title: form.title.trim(), description: form.description.trim(),
      location: form.location.trim(), happenTime: form.happenTime || null, photoId: pictureId(form.images[0]) || null })
    matches.value = Array.isArray(res) ? res : (res.list || [])
    matchedDone.value = true
  } catch (e) {
    ElMessage.error(e.message || '匹配失败，请稍后重试')
  } finally {
    matching.value = false
  }
}
async function submit() {
  if (!form.title.trim()) {
    ElMessage.warning('请填写标题')
    return
  }
  submitting.value = true
  try {
    if (editId) {
      const updated = await updateLostFound(editId, form)
      ElMessage.success(publicationMessage(updated, true))
    } else {
      const published = await publishLostFound(form)
      ElMessage.success(publicationMessage(published))
    }
    router.push('/lostfound')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.match-head { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin-bottom: 12px; }
.match-head h3 { margin: 0; font-size: var(--fs-h3); color: var(--campus-leaf); }
.match-tip { font-size: var(--fs-sm); line-height: 1.65; color: var(--ink-3); }
.match-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
.match-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border: 1px solid color-mix(in srgb, var(--campus-leaf) 28%, transparent); border-radius: var(--r-md); background: var(--campus-leaf-soft); }
.match-card__main { min-width: 0; overflow-wrap: anywhere; }
.match-card__main b { display: block; font-size: var(--fs-body); margin-bottom: 4px; }
.match-reason { display: block; font-size: var(--fs-sm); color: var(--campus-leaf); margin-bottom: 6px; }
.match-meta { display: flex; flex-wrap: wrap; gap: 8px 12px; font-size: var(--fs-xs); color: var(--ink-2); }
@media (max-width: 640px) { .match-card { flex-wrap: wrap; padding: 12px; } }
</style>
