<template>
  <AuthCampusShell compact-text="你好呀，新同学。">
    <template #story>
      <h2>新同学，<br>欢迎来梧桐。</h2>
      <p class="auth-story-more">找自习搭子，淘二手书，逛校园。</p>
    </template>

    <div class="register-card">
      <div class="auth-form-head">
        <p>欢迎加入</p>
        <h1 class="campus-heading">注册梧桐校园</h1>
        <span class="muted">演示环境仅用于体验，不核验真实学籍。</span>
      </div>
      <el-form ref="formRef" :model="form" :rules="rules" size="large" @submit.prevent="submit">
        <el-form-item prop="studentNo">
          <el-input v-model="form.studentNo" aria-label="学号" placeholder="学号（6-20位数字）" :prefix-icon="User" />
        </el-form-item>
        <el-form-item prop="nickname">
          <el-input v-model="form.nickname" aria-label="昵称" placeholder="昵称" :prefix-icon="Avatar" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" aria-label="密码" type="password" placeholder="密码（6-32位）" show-password :prefix-icon="Lock" />
        </el-form-item>
        <el-form-item prop="confirm">
          <el-input v-model="form.confirm" aria-label="确认密码" type="password" placeholder="确认密码" show-password :prefix-icon="Lock" />
        </el-form-item>
        <el-form-item prop="captchaCode">
          <div class="captcha-row">
            <el-input v-model="form.captchaCode" :disabled="!form.captchaId" aria-label="人机验证码"
                      :placeholder="captcha.mode === 'math' ? '输入运算结果' : '4位验证码'"
                      :maxlength="captcha.mode === 'math' ? 3 : 4" />
            <button type="button" class="captcha-refresh" :disabled="captcha.loading" :class="captcha.mode === 'math' ? 'captcha-math' : 'captcha-img'"
                    :aria-label="captcha.failed ? '重新加载验证码' : captcha.mode === 'math' ? `当前题目：${captcha.expression}。更换验证码` : '刷新图片验证码'"
                    title="点击刷新验证码" @click="loadCaptcha" @keyup.enter.stop>
              <span v-if="captcha.mode === 'math'">{{ captcha.expression }}</span>
              <img v-else-if="captcha.image" :src="captcha.image" alt="" />
              <span v-else>{{ captcha.failed ? '点击重试' : '加载中…' }}</span>
            </button>
          </div>
        </el-form-item>
        <el-button type="primary" class="submit" :loading="loading" :disabled="!form.captchaId" native-type="submit">注 册</el-button>
      </el-form>
      <div class="login-foot">
        已有账号？<router-link to="/login">去登录</router-link>
      </div>
    </div>
  </AuthCampusShell>
</template>

<script setup>
import { createCaptchaLoader } from '../../../../shared/captcha.mjs'
import { reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { User, Lock, Avatar } from '@element-plus/icons-vue'
import AuthCampusShell from '../../components/auth/AuthCampusShell.vue'
import { register, getCaptcha } from '../../api/auth'
import { useUserStore } from '../../store/user'

const router = useRouter()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)
const captcha = reactive({})
const form = reactive({ studentNo: '', nickname: '', password: '', confirm: '', captchaId: '', captchaCode: '' })

const rules = {
  studentNo: [
    { required: true, message: '请输入学号', trigger: 'blur' },
    { pattern: /^\d{6,20}$/, message: '学号为6-20位数字', trigger: 'blur' }
  ],
  nickname: [{ required: true, message: '请输入昵称', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 32, message: '密码长度6-32位', trigger: 'blur' }
  ],
  confirm: [
    {
      validator: (rule, value, callback) => {
        if (value !== form.password) callback(new Error('两次输入的密码不一致'))
        else callback()
      },
      trigger: 'blur'
    }
  ],
  captchaCode: [{ required: true, message: '请输入验证码', trigger: 'blur' }]
}

const loadCaptcha = createCaptchaLoader(form, captcha, getCaptcha)

async function submit() {
  if (!form.captchaId || loading.value) return
  loading.value = true
  try {
    if (!await formRef.value.validate().catch(() => false)) return
    const res = await register({
      studentNo: form.studentNo,
      nickname: form.nickname,
      password: form.password,
      captchaId: form.captchaId,
      captchaCode: form.captchaCode
    })
    userStore.loginSuccess(res.token, res.userInfo)
    ElMessage.success('注册成功，已自动登录')
    router.push('/')
  } catch (e) {
    // 注册失败（验证码错误/过期/学号重复）自动刷新验证码
    loadCaptcha()
  } finally {
    loading.value = false
  }
}

onMounted(loadCaptcha)
</script>

<style scoped src="./AccountForm.css"></style>
