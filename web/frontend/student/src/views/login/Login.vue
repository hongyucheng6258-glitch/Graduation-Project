<template>
  <AuthCampusShell compact-text="今天，校园见。">
    <template #story>
      <h2>课表之外，<br>还有整个校园。</h2>
      <p class="auth-story-more">去看一场演出，或找人打场球。</p>
    </template>

    <div class="login-card">
      <div class="auth-form-head">
        <p>学生端</p>
        <h1 class="campus-heading">欢迎回来</h1>
        <span v-if="!phoneEnabled" class="muted">使用学号和密码登录梧桐校园</span>
      </div>
      <div v-if="phoneEnabled" class="login-modes" role="group" aria-label="登录方式">
        <button type="button" :aria-pressed="!phoneMode" @click="phoneMode = false">学号密码登录</button>
        <button type="button" :aria-pressed="phoneMode" @click="phoneMode = true">手机号验证码登录</button>
      </div>
      <PhoneAccountForm v-if="phoneMode" purpose="login" @done="finishLogin" />
      <el-form v-else ref="formRef" :model="form" :rules="rules" size="large" label-position="top" hide-required-asterisk @submit.prevent="submit">
        <el-form-item prop="studentNo" label="学号">
          <el-input v-model="form.studentNo" autocomplete="username" aria-label="学号" placeholder="请输入学号" :prefix-icon="User" />
        </el-form-item>
        <el-form-item prop="password" label="密码">
          <el-input v-model="form.password" autocomplete="current-password" aria-label="密码" type="password" placeholder="请输入密码" show-password :prefix-icon="Lock" />
        </el-form-item>
        <el-form-item prop="captchaCode" label="验证码">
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
        <el-button type="primary" class="submit" :loading="loading" :disabled="!form.captchaId" native-type="submit">登 录</el-button>
      </el-form>
      <div class="login-foot">
        <span>还没有账号？<router-link to="/register">立即注册</router-link></span>
        <RouterLink to="/forgot-password">忘记密码？</RouterLink>
      </div>
    </div>
  </AuthCampusShell>
</template>

<script setup>
import { createCaptchaLoader } from '../../../../shared/captcha.mjs'
import { reactive, ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import AuthCampusShell from '../../components/auth/AuthCampusShell.vue'
import { login, getCaptcha } from '../../api/auth'
import PhoneAccountForm from './PhoneAccountForm.vue'
import { phoneOptions } from '../../api/accountRecovery'
import { useUserStore } from '../../store/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)
const captcha = reactive({})
const form = reactive({ studentNo: '', password: '', captchaId: '', captchaCode: '' })
const rules = {
  studentNo: [{ required: true, message: '请输入学号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  captchaCode: [{ required: true, message: '请输入验证码', trigger: 'blur' }]
}

const loadCaptcha = createCaptchaLoader(form, captcha, getCaptcha)

async function submit() {
  if (!form.captchaId || loading.value || !await formRef.value.validate().catch(() => false)) return
  loading.value = true
  try {
    const res = await login(form)
    await finishLogin(res)
  } catch (e) {
    // 登录失败（验证码错误/过期/账号密码错误）自动刷新验证码
    loadCaptcha()
  } finally {
    loading.value = false
  }
}

const phoneMode = ref(false)
const phoneEnabled = ref(false)
async function finishLogin(result) {
  userStore.loginSuccess(result.token, result.userInfo)
  if (result.passwordChangeRequired) {
    await router.replace({ name: 'TemporaryPasswordChange' })
    return
  }
  ElMessage.success('登录成功')
  const redirect = route.query.redirect
  await router.push(typeof redirect === 'string' && /^\/(?!\/)/.test(redirect) ? redirect : '/')
}
onMounted(() => {
  loadCaptcha()
  phoneOptions().then(result => { phoneEnabled.value = result.enabled }).catch(() => {})
})
</script>

<style scoped src="./AccountForm.css"></style>
<style scoped>
.login-modes { display: flex; gap: 4px; border-radius: 13px; background: var(--surface-2); padding: 4px; margin-bottom: 22px; }
.login-modes button { flex: 1; min-height: 44px; background: transparent; border: 0; border-radius: 10px; cursor: pointer; font-size: var(--fs-sm); color: var(--ink-2); }
.login-modes [aria-pressed="true"] { color: var(--brand-strong); background: var(--surface); font-weight: 600; box-shadow: 0 2px 6px #112e5714; }
.login-foot { justify-content: space-between; flex-wrap: wrap; }
.login-foot > a { color: var(--ink-2); font-weight: 500; }
</style>
