<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import CampusMark from '../wt/CampusMark.vue'
import WtThemeToggle from '../wt/WtThemeToggle.vue'

const route = useRoute()
const restricted = computed(() => route.name === 'TemporaryPasswordChange')
defineProps({ compactText: { type: String, required: true } })
</script>

<template>
  <main class="auth-shell">
    <section class="auth-visual" aria-label="梧桐校园">
      <component :is="restricted ? 'div' : RouterLink" class="auth-brand"
        :to="restricted ? undefined : '/'" :aria-label="restricted ? undefined : '返回梧桐校园首页'">
        <CampusMark />
        <b>梧桐校园</b>
      </component>
      <div class="auth-story-copy"><slot name="story"><h2>设置新密码，<br>再回校园看看。</h2></slot></div>
      <p class="auth-story-compact">{{ compactText }}</p>
    </section>
    <section class="auth-form-panel">
      <div class="auth-tools">
        <RouterLink v-if="!restricted" to="/">
          <svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><path d="M20 12H4m7 7-7-7 7-7" /></svg>
          返回首页
        </RouterLink>
        <WtThemeToggle />
      </div>
      <div class="auth-form-content"><slot /></div>
    </section>
  </main>
</template>

<style scoped>
.auth-shell {
  min-height: 100svh;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(410px, .92fr);
  background: var(--surface);
  padding: 20px;
}
.auth-visual {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  overflow: hidden;
  padding: clamp(32px, 4vw, 64px);
  color: #0a3d2a;
  border-radius: 26px;
  background: #d6f4de;
}
.auth-visual::before {
  content: "";
  position: absolute;
  inset: 26% 0 0;
  z-index: -1;
  background: url('/images/campus/map.webp') 98% bottom / cover no-repeat;
  mask-image: linear-gradient(transparent 6%, #000 42%);
}
.auth-brand { display: flex; align-items: center; gap: 10px; color: inherit; }
.auth-brand .campus-mark { width: 45px; height: 45px; }
.auth-brand b { font-size: 24px; letter-spacing: -.015em; font-weight: 780; }
.auth-story-copy { margin: clamp(36px, 7vh, 120px) 0 0; }
.auth-story-copy :slotted(h2) { margin: 0 0 18px; font-size: clamp(32px, 3.3vw, 54px); line-height: 1.3; font-weight: 750; letter-spacing: -.035em; }
.auth-story-copy :slotted(.auth-story-more) { color: #265d44; font-size: 16px; line-height: 1.8; }
.auth-story-compact { display: none; }
.auth-form-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 8px clamp(26px, 4vw, 74px) clamp(24px, 5vh, 70px);
}
.auth-tools { display: flex; align-items: center; justify-content: flex-end; gap: 22px; margin-bottom: 24px; }
.auth-tools a { display: inline-flex; gap: 6px; min-height: 44px; align-items: center; color: var(--ink-2); font-size: 14px; }
.auth-tools a:hover { color: var(--brand); }
.auth-form-content { width: min(100%, 408px); margin: auto; min-width: 0; }
.auth-form-content :deep(.el-input__wrapper) { min-height: 48px; border-radius: 12px; background-color: var(--surface); }
.auth-form-content :deep(.el-input__prefix) { color: var(--ink-3); }
.auth-form-content :deep(.el-form-item__label) { color: var(--ink-2); font-size: var(--fs-sm); font-weight: 600; }
.auth-form-content :deep(.el-form-item) { margin-bottom: 21px; }
.auth-form-content :deep(.el-input__inner) { font-size: var(--fs-body); }
.auth-form-content :deep(.el-input__inner::placeholder) { color: var(--ink-3); }
.auth-form-content :deep(.auth-form-head) { margin-bottom: 24px; }
.auth-form-content :deep(.auth-form-head p) { color: var(--brand); font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.auth-form-content :deep(h1) { color: var(--ink); font-size: clamp(27px, 3vw, 34px); line-height: 1.3; }
.auth-form-content :deep(.muted) { display: block; color: var(--ink-3); margin-top: 10px; font-size: var(--fs-sm); }
.auth-form-content :deep(.el-button--primary:not(.is-link):not(.is-text):not(.is-plain):not(.is-disabled)) {
  --el-button-bg-color: var(--brand);
  --el-button-border-color: var(--brand);
  --el-button-text-color: var(--brand-ink);
  --el-button-hover-bg-color: var(--brand-strong);
  --el-button-hover-border-color: var(--brand-strong);
  --el-button-hover-text-color: var(--brand-ink);
  --el-button-active-bg-color: var(--brand-strong);
  --el-button-active-border-color: var(--brand-strong);
  --el-button-active-text-color: var(--brand-ink);
}
.auth-form-content :deep(.el-form > .el-button--primary) {
  min-height: 48px;
  width: 100%;
  border-radius: var(--r-pill);
  font-size: 16px;
  font-weight: 600;
  box-shadow: 0 6px 15px -8px #00733c73;
}
@media (max-width: 820px) {
  .auth-shell { display: flex; flex-direction: column; padding: 0; }
  .auth-visual { min-height: clamp(132px, 21svh, 195px); border-radius: 0; padding: 24px; justify-content: space-between; }
  .auth-visual::before { inset: 0 0 0 auto; width: min(70%, 440px); mask-image: linear-gradient(95deg, transparent, black 60%); }
  .auth-brand .campus-mark { width: 38px; height: 38px; }
  .auth-brand b { font-size: 18px; }
  .auth-story-copy { display: none; }
  .auth-story-compact { display: block; font-size: 15px; font-weight: 600; }
  .auth-tools { position: absolute; top: 20px; right: 18px; margin: 0; border-radius: 100%; background: var(--surface); }
  .auth-tools a { display: none; }
  .auth-form-panel { padding: 30px 24px; }
  .auth-form-content :deep(.el-input__inner) { font-size: 16px; }
}
@media(max-width: 360px) {
  .auth-visual, .auth-form-panel { padding: 20px 16px; }
}
</style>
