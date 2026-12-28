<template>
  <StudyPage title="我要提问" to="/qa" back="互助问答">
    <div class="publish campus-publish">
      <el-card shadow="never">
        <el-form :model="form" label-position="top">
          <el-form-item label="分类">
            <el-radio-group v-model="form.category" aria-label="选择分类">
              <el-radio-button v-for="c in categories" :key="c" :value="c">{{ c }}</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="标题" required>
            <el-input v-model="form.title" maxlength="64" show-word-limit placeholder="用一句话写下你的问题" />
          </el-form-item>
          <el-form-item label="详细描述">
            <el-input v-model="form.content" type="textarea" :rows="7" placeholder="你遇到了什么困难？试过哪些办法？" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="submitting" @click="submit">发布问题</el-button>
            <el-button @click="$router.back()">取消</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </div>
    <template #aside>
      <h2>提问小贴士</h2>
      <p>标题里带上科目或场景，了解它的同学更容易找到你的问题。</p>
      <div class="example">
        <b>{{ examples[form.category] }}</b>
        <button type="button" class="text-btn" v-if="!form.title" @click="form.title = examples[form.category]">使用这个示例</button>
      </div>
      <p>收到有帮助的回答后，可以在「我的提问」里采纳。</p>
    </template>
  </StudyPage>
</template>

<script setup>
import { reactive, ref } from 'vue'
import StudyPage from '../ai/StudyPage.vue'
import { useRouter } from 'vue-router'
import { publishQuestion } from '../../api/qa'

const router = useRouter()
const categories = ['课程', '考试', '技术', '生活', '其他']
const examples = {
  课程: '高数不定积分，怎么判断什么时候用分部积分？',
  考试: '六级听力总是漏掉细节，有什么精听方法？',
  技术: '单片机的串口输出乱码，除了波特率还要检查哪里？',
  生活: '图文信息中心哪里可以小组讨论？',
  其他: '想学摄影，入门用手机怎么练构图？'
}
const form = reactive({ category: '课程', title: '', content: '' })
const submitting = ref(false)

async function submit() {
  if (!form.title.trim()) {
    ElMessage.warning('请填写问题标题')
    return
  }
  submitting.value = true
  try {
    await publishQuestion({ title: form.title.trim(), content: form.content.trim(), category: form.category })
    ElMessage.success('发布成功，等待同学回答')
    router.push('/qa')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.example { display: grid; justify-items: start; gap: 8px; padding: 14px; background: var(--gold-soft); border-radius: var(--r-sm); font-size: var(--fs-sm); }
.example b { font-weight: 600; }
.publish :deep(.el-radio-group) { gap: 6px; }
.publish :deep(.el-radio-button__inner) { padding: 10px 14px; border: none; border-radius: var(--r-pill); box-shadow: none; background: var(--surface-2); }
.publish :deep(.el-radio-button.is-active .el-radio-button__inner) { background: var(--brand); color: var(--brand-ink); }
@media(max-width: 480px) {
  .publish :deep(.el-radio-button__inner) { padding: 12px 8px; font-size: 13px; }
}
</style>
