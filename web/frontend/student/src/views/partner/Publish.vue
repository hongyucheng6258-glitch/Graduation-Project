<template>
  <StudyPage title="发布搭子信息" back="学习搭子" to="/partner">
    <div class="publish campus-publish">
      <el-card shadow="never">
        <el-form :model="form" label-position="top">
          <el-form-item label="学习科目" required>
            <el-input v-model="form.subject" maxlength="32" show-word-limit placeholder="如：高等数学 / 英语四六级 / Java" />
          </el-form-item>
          <el-form-item label="目标">
            <el-input v-model="form.goal" maxlength="64" placeholder="如：考研 / 过六级 / 组队打比赛" />
          </el-form-item>
          <el-form-item label="学习时间">
            <el-input v-model="form.schedule" maxlength="64" placeholder="如：工作日晚上 / 周末全天" />
          </el-form-item>
          <el-form-item label="自我介绍">
            <el-input v-model="form.intro" type="textarea" :rows="3" placeholder="性格、水平、想找什么样的搭子…" />
          </el-form-item>
          <el-form-item label="联系方式">
            <el-input v-model="form.contact" placeholder="可留空，通过站内私信联系" />
          </el-form-item>
          <p class="preflight">审核通过后，其他同学可以看到你的学习需求和联系方式。</p>
          <el-form-item>
            <el-button type="primary" :loading="submitting" @click="submit">提交审核</el-button>
            <el-button @click="$router.back()">取消</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </div>
    <template #aside>
      <div class="match-head">
        <img v-for="n in [1, 3, 6]" :key="n" :src="`/images/campus/avatar-${n}.svg`" alt="" />
      </div>
      <h2>谁也在学这门课？</h2>
      <p>填好科目和学习目标，就能先看看 AI 推荐的搭子。试试匹配不会发布信息。</p>
      <el-button
        type="success"
        plain
        :loading="matching"
        :disabled="!form.subject.trim()"
        @click="doMatch"
      >{{ matching ? 'AI 匹配中…' : '帮我找搭子' }}</el-button>

      <div v-if="matches.length" class="match-list">
        <div v-for="m in matches" :key="m.id" class="match-card">
          <div class="match-card__main">
            <b>{{ m.subject }}</b>
            <span v-if="m.reason" class="match-reason">{{ m.reason }}</span>
            <div class="match-meta">
              <span v-if="m.goal">目标 · {{ m.goal }}</span>
              <span v-if="m.schedule">时间 · {{ m.schedule }}</span>
              <span v-if="m.contact">联系 · {{ m.contact }}</span>
              <span v-if="m.publisherNickname">同学 · {{ m.publisherNickname }}</span>
            </div>
          </div>
        </div>
      </div>
      <el-empty v-else-if="matchedDone" description="暂未找到合适的搭子，可稍后再试或发布信息等大家来找你" :image-size="70" />
    </template>
  </StudyPage>
</template>

<script setup>
import { publicationMessage } from '../../utils/publication.mjs'
import { reactive, ref } from 'vue'
import StudyPage from '../ai/StudyPage.vue'
import { useRouter } from 'vue-router'
import { publishPartner, partnerMatch } from '../../api/partner'

const router = useRouter()
const form = reactive({ subject: '', goal: '', schedule: '', intro: '', contact: '' })
const submitting = ref(false)
const matching = ref(false)
const matchedDone = ref(false)
const matches = ref([])

async function submit() {
  if (!form.subject.trim()) {
    ElMessage.warning('请填写学习科目')
    return
  }
  submitting.value = true
  try {
    const published = await publishPartner({
      subject: form.subject.trim(),
      goal: form.goal.trim(),
      schedule: form.schedule.trim(),
      intro: form.intro.trim(),
      contact: form.contact.trim()
    })
    ElMessage.success(publicationMessage(published))
    router.push('/partner')
  } finally {
    submitting.value = false
  }
}

async function doMatch() {
  if (!form.subject.trim()) {
    ElMessage.warning('请先填写学习科目')
    return
  }
  matching.value = true
  matches.value = []
  matchedDone.value = false
  try {
    const res = await partnerMatch({
      subject: form.subject.trim(),
      goal: form.goal.trim(),
      schedule: form.schedule.trim(),
      intro: form.intro.trim()
    })
    matches.value = Array.isArray(res) ? res : (res.list || [])
    if (!matches.value.length) ElMessage.info('暂未找到合适的搭子')
  } catch (e) {
    ElMessage.error(e.message || 'AI 匹配失败，请稍后重试')
  } finally {
    matching.value = false
    matchedDone.value = true
  }
}
</script>

<style scoped>
.preflight { font-size: var(--fs-xs); line-height: 1.6; color: var(--ink-3); margin-bottom: 14px; }
.match-head { display: flex; padding-left: 7px; }
.match-head img { width: 44px; margin-left: -7px; border-radius: 50%; border: 2px solid var(--surface); }
.match-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
.match-card { min-width: 0; padding: 16px; border: 1px solid color-mix(in srgb, var(--campus-leaf) 24%, transparent); border-radius: var(--r-md); background: var(--campus-leaf-soft); overflow-wrap: anywhere; }
.match-card__main b { display: block; font-size: var(--fs-body); margin-bottom: 6px; }
.match-reason { display: block; font-size: var(--fs-sm); line-height: 1.65; color: var(--campus-leaf); margin-bottom: 8px; }
.match-meta { display: flex; flex-direction: column; gap: 6px; font-size: var(--fs-xs); color: var(--ink-2); }
</style>
