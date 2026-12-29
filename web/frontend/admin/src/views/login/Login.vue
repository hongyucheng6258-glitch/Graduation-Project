<template>
  <main class="login-page">
    <section class="login-shell">
      <div class="login-illustration">
        <img :src="base + 'images/campus-map.webp'" class="campus" alt="" />
        <div class="login-brand"><img :src="base + 'favicon.svg'" alt="" width="40" height="40" />梧桐校园</div>
      </div>
      <div class="login-card">
        <div class="login-heading">
          <h1>欢迎回来<span class="wt-rays" aria-hidden="true"></span></h1>
          <p>校园管理中心 · 管理员登录</p>
        </div>
        <el-form :model="form" size="large" @submit.prevent="submit">
          <el-form-item label="管理账号" label-position="top">
            <el-input v-model="form.username" autocomplete="username" aria-label="管理员账号" placeholder="管理员账号" :prefix-icon="User" />
          </el-form-item>
          <el-form-item label="登录密码" label-position="top">
            <el-input v-model="form.password" autocomplete="current-password" aria-label="管理员密码" type="password" placeholder="密码" show-password :prefix-icon="Lock" />
          </el-form-item>
          <el-form-item label="验证码" label-position="top">
            <div class="captcha-row">
              <el-input v-model="form.captchaCode" :disabled="!form.captchaId"
                        aria-label="验证码"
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
          <el-form-item>
            <div class="login-row">
              <el-checkbox v-model="remember">记住此设备</el-checkbox>
              <button type="button" class="forgot" @click="showRecovery = !showRecovery" @keyup.enter.stop
                :aria-expanded="showRecovery" aria-controls="admin-password-recovery">忘记密码？</button>
            </div>
          </el-form-item>
          <p v-show="showRecovery" id="admin-password-recovery" class="recovery-tip">
            请联系校园平台运维人员核验身份并重置管理员密码。
          </p>
          <el-button type="primary" class="submit" :loading="loading" :disabled="!form.captchaId" native-type="submit">登 录</el-button>
        </el-form>
      </div>
    </section>
  </main>
</template>

<script setup>
import { createCaptchaLoader } from '../../../../shared/captcha.mjs'
import { reactive, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import { adminLogin, getCaptcha } from '../../api/auth'
import { adminRedirect } from '../../utils/adminRedirect.mjs'
import { useAdminStore } from '../../store/admin'

const base = import.meta.env.BASE_URL
const router = useRouter()
const route = useRoute()
const adminStore = useAdminStore()
const loading = ref(false)
const showRecovery = ref(false)
const captcha = reactive({})
const remember = ref(false)
const form = reactive({ username: '', password: '', captchaId: '', captchaCode: '' })

const loadCaptcha = createCaptchaLoader(form, captcha, getCaptcha)

async function submit() {
  if (!form.captchaId || loading.value) return
  if (!form.username || !form.password || !form.captchaCode) {
    ElMessage.warning('请输入账号、密码和验证码')
    return
  }
  loading.value = true
  try {
    // 登录前清理旧管理端状态，避免旧 Token 影响登录请求或路由判断
    adminStore.logout()
    if (remember.value) {
      localStorage.setItem('admin_remember_username', form.username)
    } else {
      localStorage.removeItem('admin_remember_username')
    }
    const res = await adminLogin(form)
    adminStore.loginSuccess(res.token, res.adminInfo)
    ElMessage.success('登录成功')
    router.replace(adminRedirect(router, route.query.redirect))
  } catch (e) {
    // 登录失败（验证码错误/过期/账号密码错误）自动刷新验证码
    loadCaptcha()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  const saved = localStorage.getItem('admin_remember_username')
  if (saved) {
    form.username = saved
    remember.value = true
  }
  loadCaptcha()
})
</script>

<style scoped>
.login-page { min-height:100svh; display:grid; place-items:center; padding:26px; background:color-mix(in srgb,var(--brand-soft) 48%,var(--paper)); }
.login-shell { width:min(980px,100%); display:grid; grid-template-columns:minmax(0,1fr) 430px; overflow:hidden; border-radius:26px; background:var(--surface); box-shadow:0 28px 94px #24442a18; }
.login-illustration { position:relative; overflow:hidden; background:#dcf1df; color:#142e23; }
.campus { position:absolute; height:80%; max-width:none; bottom:0; left:61%; transform:translateX(-63%); mask-image:linear-gradient(transparent,#000 19%); }
.login-brand { position:relative; display:flex; gap:10px; align-items:center; margin:34px; font-size:24px; font-weight:740; letter-spacing:-.5px; }
.login-brand img { transform:rotate(-11deg); }
.login-card { padding:50px 46px; min-width:0; }
.login-heading { margin-bottom:28px; }
h1 { font-weight:720; letter-spacing:-.6px; font-size:29px; }
.login-heading p { color:var(--ink-3); margin-top:4px; }
.login-card :deep(.el-form-item__label) { margin-bottom:6px; }
.login-card :deep(.el-input__wrapper) { min-height:45px; }
.login-card :deep(.el-form-item) { margin-bottom:16px; }
.captcha-row,.login-row { width:100%; display:flex; justify-content:space-between; align-items:center; gap:10px; }
.captcha-refresh { height:45px; width:116px; flex:none; border:0; border-radius:10px; overflow:hidden; cursor:pointer; background:var(--brand-soft); color:var(--brand-strong); }
.captcha-math { font-weight:680; font-size:17px; }
.captcha-refresh img { width:100%; height:100%; object-fit:contain; }
.forgot { font-size:14px; color:var(--brand); font-weight:560; background:none; border:0; cursor:pointer; }
.recovery-tip { background:var(--surface-2); font-size:13px; color:var(--ink-2); border-radius:9px; padding:12px; margin-bottom:15px; }
.submit { width:100%; min-height:46px; }
@media(max-width:800px) {
  .login-page { padding:18px; }
  .login-shell { width:min(440px,100%); display:block; border-radius:20px; }
  .login-illustration { height:clamp(110px,18vh,151px); }
  .campus { height:113%; left:80%; mask-image:linear-gradient(90deg,transparent 22%,#000 62%); bottom:-8%; }
  .login-brand { margin:18px 21px; font-size:20px; gap:6px; }
  .login-brand img { width:34px; }
  .login-card { padding:24px clamp(16px,6vw,30px); }
  h1 { font-size:24px; }
  .login-heading { margin-bottom:17px; }
  .captcha-refresh { width:98px; }
}
</style>
