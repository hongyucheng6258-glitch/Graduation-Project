<template>
  <div class="recovery-page">
    <header class="recovery-header">
      <RouterLink class="brand-link" to="/" aria-label="梧桐校园首页">
        <img class="brand-mark" src="/favicon.svg" alt="" />
        梧桐校园
      </RouterLink>
      <RouterLink class="back-link" to="/login"><span aria-hidden="true">←</span> 返回登录</RouterLink>
    </header>
    <main class="recovery">
      <aside class="recovery-guide" aria-labelledby="recovery-guide-title">
        <div class="guide-content">
          <h2 id="recovery-guide-title">人工找回流程</h2>
          <ol>
            <li><b>提交申请</b><small>填写学号与可联系的方式。</small></li>
            <li><b>等待审核</b><small>管理员核实身份后，凭回执查看结果。</small></li>
            <li><b>设置新密码</b><small>通过后领取临时密码，登录并改密。</small></li>
          </ol>
        </div>
      </aside>
      <section class="recovery-panel" aria-labelledby="recovery-title">
        <div class="panel-heading">
          <h1 id="recovery-title" class="campus-heading">找回密码</h1>
          <p>提交找回申请，或查询已有申请的处理进度。</p>
        </div>
      <el-tabs v-model="tab">
        <el-tab-pane v-if="phoneEnabled" label="手机号找回" name="phone" lazy>
          <p>使用已验证的登录手机号设置新密码。</p>
          <PhoneAccountForm purpose="reset" @done="resetDone" />
        </el-tab-pane>
        <el-tab-pane label="管理员审核" name="apply" lazy>
          <p>填写账号信息。管理员核实身份后，可在「查询进度」领取临时密码。</p>
          <el-form label-position="top" @submit.prevent="apply">
            <div class="identity-fields">
            <el-form-item label="学号"><el-input v-model.trim="form.studentNo" maxlength="32" required /></el-form-item>
            <el-form-item label="姓名"><el-input v-model.trim="form.name" maxlength="64" required /></el-form-item>
            </div>
            <el-form-item label="可联系的手机号或邮箱"><el-input v-model.trim="form.contact" maxlength="80" required /></el-form-item>
            <el-form-item label="找回说明"><el-input v-model.trim="form.explanation" type="textarea" maxlength="500" required /></el-form-item>
            <el-form-item label="人机验证码">
              <div class="captcha-line">
                <el-input v-model.trim="form.captchaCode" :disabled="!form.captchaId" required autocomplete="off" />
                <button type="button" :aria-label="captcha.failed ? '重新加载验证码' : '刷新人机验证码'"
                        :disabled="captcha.loading" @click="refreshCaptcha">
                  <img v-if="captcha.image" :src="captcha.image" alt="图形验证码" />
                  <span v-else>{{ captcha.failed ? '点击重试' : captcha.expression || '加载中…' }}</span>
                </button>
              </div>
            </el-form-item>
            <el-button type="primary" native-type="submit" :loading="busy" :disabled="!form.captchaId">提交审核</el-button>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="查询进度" name="status">
          <el-form label-position="top" @submit.prevent="query">
            <el-form-item label="申请回执">
              <el-input v-model.trim="receipt" maxlength="72" autocomplete="off" />
            </el-form-item>
            <p>请妥善保存回执。持有回执的人可以领取审核通过后的临时密码。</p>
            <el-button native-type="submit" :loading="busy">查询进度</el-button>
          </el-form>
          <div v-if="result" class="result" :data-status="result.status" role="status">
            <strong>{{ statusLabel[result.status] || result.status }}</strong>
            <p v-if="result.reason">原因：{{ result.reason }}</p>
          </div>
          <el-button v-if="result?.status === 'APPROVED' && !password" type="primary" :loading="busy" @click="claim">领取临时密码</el-button>
          <div v-if="password" class="secret" role="status">
            <p>临时密码仅显示一次，24 小时内有效。登录后请设置新密码。</p>
            <strong>{{ password }}</strong>
          </div>
        </el-tab-pane>
      </el-tabs>
      </section>
    </main>
  </div>
</template>

<script setup>
import { createCaptchaLoader } from '../../../../shared/captcha.mjs'
import { nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PhoneAccountForm from './PhoneAccountForm.vue'
import { getCaptcha } from '../../api/auth'
import { applyRecovery, claimPassword, phoneOptions, recoveryStatus } from '../../api/accountRecovery'

const router = useRouter()
const phoneEnabled = ref(false)
const receipt = ref(sessionStorage.getItem('recoveryReceipt') || '')
const tab = ref(receipt.value ? 'status' : 'apply')
const result = ref(null)
const password = ref('')
const busy = ref(false)
const captcha = reactive({})
const form = reactive({ studentNo: '', name: '', contact: '', explanation: '', captchaId: '', captchaCode: '' })
const statusLabel = { PENDING: '等待管理员审核', APPROVED: '审核通过，可领取临时密码', REJECTED: '审核未通过', CLAIMED: '临时密码已领取' }

const refreshCaptcha = createCaptchaLoader(form, captcha, getCaptcha)

watch(receipt, () => {
  result.value = null
  password.value = ''
})

async function apply() {
  if (busy.value || !form.captchaId) return
  busy.value = true
  try {
    receipt.value = (await applyRecovery(form)).receipt
    sessionStorage.setItem('recoveryReceipt', receipt.value)
    await nextTick()
    result.value = { status: 'PENDING' }
    tab.value = 'status'
    ElMessage.success('申请已提交，请保存回执')
  } catch {
    await refreshCaptcha()
  } finally {
    busy.value = false
  }
}

async function query() {
  if (busy.value) return
  if (!receipt.value) return ElMessage.warning('请输入申请回执')
  busy.value = true
  try {
    result.value = await recoveryStatus(receipt.value)
  } finally {
    busy.value = false
  }
}

async function claim() {
  if (busy.value) return
  busy.value = true
  try {
    password.value = (await claimPassword(receipt.value)).temporaryPassword
  } finally {
    busy.value = false
  }
}

async function resetDone() {
  ElMessage.success('密码已更新，请重新登录')
  await router.replace('/login')
}

onMounted(() => {
  refreshCaptcha()
  phoneOptions().then(options => { phoneEnabled.value = options.enabled }).catch(() => {})
})
</script>

<style scoped>
.recovery-page {
  min-height: 100svh;
  background: var(--paper);
  padding: 0 clamp(16px, 5vw, 64px) 48px;
}
.recovery-header {
  max-width: 1056px;
  margin: auto;
  min-height: 80px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.brand-link, .back-link { display: inline-flex; align-items: center; gap: 9px; min-height: var(--ui-touch); font-weight: 650; }
.brand-link { color: var(--ink); }
.brand-mark { width: 40px; transform: rotate(-10deg); }
.brand-link { font-size: 21px; font-weight: 760; }
.back-link { color: var(--brand-strong); padding: 8px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }
.recovery {
  display: grid;
  grid-template-columns: minmax(230px, .78fr) minmax(0, 1.32fr);
  max-width: 1056px;
  margin: clamp(8px, 2vw, 32px) auto 0;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
  box-shadow: var(--shadow-lg);
}
.recovery-guide {
  display: flex;
  align-items: flex-start;
  padding: clamp(24px, 3.6vw, 44px);
  color: #103d2a;
  background: #d6f4de;
  position: relative;
}
.recovery-guide::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: min(40%, 340px);
  background: url('/images/campus/map.webp') 87% bottom / cover;
  mask-image: linear-gradient(transparent, black 40%);
}
.guide-content { width: 100%; position: relative; z-index: 1; }
.guide-content h2 { font-size: 25px; margin: 0 0 24px; }
.guide-content ol { list-style: none; padding: 0; margin: 0; display: grid; gap: 18px; }
.guide-content li { padding-inline-start: 15px; border-inline-start: 2px solid #ecad14; }
.guide-content b, .guide-content small { display: block; }
.guide-content small { color: #335e4b; margin-top: 4px; line-height: 1.55; }
.recovery-panel { min-width: 0; padding: clamp(22px, 4vw, 48px); }
.panel-heading h1 { font-family: var(--font-display); font-size: clamp(26px, 4vw, 38px); line-height: 1.25; }
.panel-heading { margin-bottom: 18px; }
p { margin: 10px 0; color: var(--ink-2); line-height: 1.6; }
.identity-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.recovery-panel :deep(.el-input__wrapper), .recovery-panel :deep(.el-button), .recovery-panel :deep(.el-tabs__item) { min-height: var(--ui-touch); }
.recovery-panel :deep(.el-form-item__label) { color: var(--ink-2); font-size: var(--fs-sm); font-weight: 600; }
.recovery-panel :deep(.el-textarea__inner) { font-size: var(--fs-sm); line-height: 1.65; }
.recovery-panel :deep(.el-form-item) { margin-bottom: 20px; }
.recovery-panel :deep(.el-tabs__item) { padding-inline: clamp(8px, 1.35vw, 20px); }
.captcha-line { display: flex; align-items: stretch; width: 100%; gap: 8px; }
.captcha-line .el-input { min-width: 0; }
.captcha-line button { min-width: 105px; min-height: var(--ui-touch); border: 1px solid var(--line); border-radius: 8px; background: var(--surface-2); color: var(--brand-strong); cursor: pointer; }
.captcha-line img { display: block; width: 105px; border-radius: 7px; }
.secret, .result { margin: 14px 0; padding: 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface-2); overflow-wrap: anywhere; }
.result[data-status='APPROVED'], .secret { border-color: var(--brand-line); background: var(--brand-soft); }
.result[data-status='REJECTED'] { border-inline-start: 3px solid var(--error); }
.result p, .secret p { margin: 4px 0 0; }
a:focus-visible, button:focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }
@media (max-width: 720px) {
  .recovery-header { min-height: 62px; }
  .recovery { grid-template-columns: minmax(0, 1fr); border-radius: 16px; }
  .recovery-guide::after { display: none; }
  .recovery-guide { padding: 16px 22px; order: 1; }
  .guide-content h2 { font-size: 16px; margin-bottom: 10px; }
  .guide-content ol { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .guide-content li { padding-inline-start: 6px; font-size: 12px; }
  .guide-content small { display: block; font-size: var(--fs-cap); }
  .recovery-panel { padding: 18px; }
  .recovery-panel :deep(.el-tabs__item) { padding-inline: 9px; }
  .recovery-panel :deep(.el-form > .el-button) { width: 100%; }
}
@media(max-width: 360px) {
  .recovery-page { padding-inline: 12px; }
  .recovery-panel { padding: 14px; }
  .identity-fields { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .guide-content ol { grid-template-columns: minmax(0, 1fr); }
}
.recovery-panel :deep(.el-button--primary:not(.is-link):not(.is-text):not(.is-plain):not(.is-disabled)) { --el-button-bg-color: var(--brand); --el-button-border-color: var(--brand); --el-button-text-color: var(--brand-ink); --el-button-hover-bg-color: var(--brand-strong); --el-button-hover-border-color: var(--brand-strong); --el-button-hover-text-color: var(--brand-ink); --el-button-active-bg-color: var(--brand-strong); --el-button-active-border-color: var(--brand-strong); --el-button-active-text-color: var(--brand-ink); }
.recovery-panel :deep(.el-form > .el-button) { border-radius: var(--r-pill); padding-inline: 26px; }
.recovery-panel :deep(.el-tabs__active-bar) { background: var(--brand); }
.recovery-panel :deep(.el-tabs__item.is-active) { color: var(--brand-strong); font-weight: 650; }
</style>
