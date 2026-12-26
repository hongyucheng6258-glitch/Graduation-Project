<template>
  <main class="login-page">
    <CampusSky class="evening" />
    <el-card class="login-card">
      <div class="login-brand">
        <CampusMark class="login-brand-mark" />
        <span class="login-brand-name">梧桐校园<small>CAMPUS OPERATIONS</small></span>
      </div>
      <div class="login-heading">
        <h1>欢迎回来</h1>
        <p>请使用管理员账号登录校园管理后台。</p>
      </div>
      <el-form :model="form" size="large" @submit.prevent="submit">
        <el-form-item>
          <el-input v-model="form.username" autocomplete="username" aria-label="管理员账号" placeholder="管理员账号" :prefix-icon="User" />
        </el-form-item>
        <el-form-item>
          <el-input v-model="form.password" autocomplete="current-password" aria-label="管理员密码" type="password" placeholder="密码" show-password :prefix-icon="Lock" />
        </el-form-item>
        <el-form-item>
          <div class="captcha-row">
            <el-input v-model="form.captchaCode"
                      aria-label="验证码"
                      :placeholder="captchaMode === 'math' ? '输入运算结果' : '4位验证码'"
                      :maxlength="captchaMode === 'math' ? 3 : 4" />
            <button type="button" class="captcha-refresh" :class="captchaMode === 'math' ? 'captcha-math' : 'captcha-img'"
                    :aria-label="captchaMode === 'math' ? `当前题目：${captchaExpression}。更换验证码` : '刷新图片验证码'"
                    title="点击刷新验证码" @click="loadCaptcha" @keyup.enter.stop>
              <span v-if="captchaMode === 'math'">{{ captchaExpression }}</span>
              <img v-else-if="captchaImage" :src="captchaImage" alt="" />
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
        <el-button type="primary" class="submit" :loading="loading" native-type="submit">登 录</el-button>
      </el-form>
    </el-card>
  </main>
</template>

<script setup>
import CampusMark from '../../../../shared/CampusMark.vue'
import CampusSky from '../../../../shared/CampusSky.vue'
import { reactive, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import { adminLogin, getCaptcha } from '../../api/auth'
import { adminRedirect } from '../../utils/adminRedirect.mjs'
import { useAdminStore } from '../../store/admin'

const router = useRouter()
const route = useRoute()
const adminStore = useAdminStore()
const loading = ref(false)
const showRecovery = ref(false)
const captchaImage = ref('')
const captchaMode = ref('image')
const captchaExpression = ref('')
const remember = ref(false)
const form = reactive({ username: '', password: '', captchaId: '', captchaCode: '' })

async function loadCaptcha() {
  const data = await getCaptcha()
  form.captchaId = data.captchaId
  captchaMode.value = data.mode || 'image'
  captchaImage.value = data.image
  captchaExpression.value = data.expression
  form.captchaCode = ''
}

async function submit() {
  if (loading.value) return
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
.login-page {
  position: relative;
  isolation: isolate;
  min-height: 100svh;
  display: flex;
  align-items: center;
  padding: 48px clamp(32px, 10vw, 196px);
  background: #091939;
  --sky-position: 49% center;
}
.login-page .campus-sky { z-index: -2; }
.login-page::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg, #07122ae6, #07122a85 31%, transparent 74%);
}
.login-card {
  width: min(100%, 448px);
  border: 1px solid var(--line);
  border-radius: var(--r-xl);
  background-color: var(--surface);
  box-shadow: 0 24px 72px #060d2755;
}
.login-card :deep(.el-card__body) { padding: 42px; }
.login-page :deep(.el-input__wrapper) { min-height: 48px; border-radius: 11px; }
.login-page :deep(.el-input__prefix), .login-page :deep(.el-input__inner::placeholder) { color: var(--ink-3); }
.login-page :deep(.el-form-item) { margin-bottom: 18px; }
.login-brand { display: flex; align-items: center; gap: 11px; margin-bottom: 32px; }
.login-brand-name { color: var(--ink); font-size: 17px; font-weight: 700; }
.login-brand-name small { display: block; color: var(--ink-3); font-size: 11px; font-weight: 500; letter-spacing: .12em; }
.login-heading { margin-bottom: 24px; }
.login-heading h1 { font-family: var(--font-display); font-size: 28px; line-height: 1.25; color: var(--ink); }
.login-heading p { margin-top: 8px; color: var(--ink-3); font-size: var(--fs-sm); }
.captcha-row {
  display: flex;
  width: 100%;
  gap: 10px;
  align-items: center;
}
.captcha-img {
  width: 110px;
  height: 48px;
  border: 1px solid var(--line, #dcdfe6);
  border-radius: 11px;
  cursor: pointer;
  flex-shrink: 0;
  background: #f5f7fa;
}
.captcha-math {
  width: 110px;
  height: 48px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line, #dcdfe6);
  border-radius: 11px;
  cursor: pointer;
  flex-shrink: 0;
  background:
    radial-gradient(circle at 12% 24%, rgba(22, 112, 83, .24) 0 1px, transparent 2px),
    radial-gradient(circle at 27% 76%, rgba(41, 166, 181, .25) 0 1px, transparent 2px),
    radial-gradient(circle at 77% 23%, rgba(218, 91, 124, .2) 0 1px, transparent 2px),
    radial-gradient(circle at 91% 69%, rgba(68, 160, 116, .25) 0 1.2px, transparent 2.2px),
    repeating-linear-gradient(164deg, transparent 0 18px, rgba(22, 112, 83, .055) 18px 19px, transparent 19px 36px),
    linear-gradient(120deg, #fcfffd 0%, #edf7f2 56%, #f3fafb 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .85);
  /* 验证码题面自身是固定浅底，不使用暗色主题的浅品牌字。 */
  color: #382A8A;
  font-weight: 700;
  font-size: 16px;
  letter-spacing: 0.02em;
  user-select: none;
  transition: border-color .18s ease, box-shadow .18s ease;
}
.captcha-refresh { padding: 0; overflow: hidden; }
.captcha-refresh img { display: block; width: 100%; height: 100%; object-fit: contain; }
.captcha-refresh:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
.captcha-math:hover { border-color: var(--brand, #0d5c3f); box-shadow: 0 3px 10px rgba(22, 112, 83, .1), inset 0 1px 0 rgba(255, 255, 255, .85); }
.login-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  font-size: var(--fs-sm);
}
.recovery-tip { margin: 0 0 16px; font-size: var(--fs-sm); color: var(--ink-2); }
.login-row .forgot {
  background: none; border: 0; min-height: var(--control-hit-size); padding: 4px; font: inherit;
  color: var(--brand-strong);
  font-weight: 600;
  cursor: pointer;
}
.submit {
  width: 100%;
  min-height: 48px;
  font-weight: 600;
  color: #fff;
  margin-top: 2px;
  border: 0;
  border-radius: 11px;
  background: var(--brand-gradient);
  letter-spacing: .12em;
}
.submit:hover { background: var(--brand-gradient-hover); }
@media (max-width: 760px) {
  .login-page { padding: 20svh 16px 24px; align-items: flex-start; justify-content: center; --sky-position: 72% center; }
  .login-page::before { background: linear-gradient(transparent, #07122ac4); }
  .login-card :deep(.el-card__body) { padding: 28px 22px; }
  .login-page :deep(.el-input__inner) { font-size: 16px; }
  .login-brand { margin-bottom: 24px; }
  .login-heading { margin-bottom: 20px; }
  .login-heading h1 { font-size: 26px; }
  .login-row { flex-wrap: wrap; gap: 4px 8px; }
  .captcha-row { gap: 8px; }
  .captcha-math, .captcha-img { width: 100px; font-size: 14px; }
}
@media (max-width: 360px) {
  .login-card :deep(.el-card__body) { padding: 24px 16px; }
  .captcha-row { gap: 6px; }
  .captcha-math, .captcha-img { width: 92px; font-size: 13px; }
  .captcha-row :deep(.el-input__wrapper) { padding-inline: 8px; }
}
</style>
