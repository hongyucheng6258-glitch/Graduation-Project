<template>
  <div class="maintenance-page">
    <div class="maintenance-card">
      <img class="rest" src="/images/campus/cat.webp" alt="" />
      <h1 class="campus-heading">系统维护中</h1>
      <p class="subtitle">{{ siteName }} 正在进行系统维护</p>
      <p class="desc">稍后点击下方按钮，检查是否可以返回首页。</p>
      <el-button type="primary" @click="checkStatus">刷新重试</el-button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import request from '../api/request'

const router = useRouter()
const siteName = ref('梧桐校园')

async function checkStatus() {
  try {
    // 请求一个公开接口，若不再返回503则跳回首页
    await request.get('/home/aggregate', { silent: true })
    router.push('/')
  } catch (e) {
    // 仍在维护中，保持当前页
  }
}
</script>

<style scoped>
.maintenance-page { min-height: 100vh; min-height: 100dvh; padding: 16px; display: grid; place-items: center; background: radial-gradient(ellipse at 15% 10%, var(--brand-soft), transparent 58%), radial-gradient(ellipse at 92% 90%, var(--campus-leaf-soft), transparent 62%), var(--paper); }
:global(.room-page-host .maintenance-page) { min-height: min(60dvh, 420px); border-radius: var(--r-md); }
.maintenance-card { width: min(100%, 440px); text-align: center; padding: clamp(24px, 6vw, 44px); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-lg); box-shadow: var(--shadow-lg); }
.rest { display: block; width: 100%; height: clamp(130px, 24svh, 220px); border-radius: var(--r-md); object-fit: cover; margin-bottom: 24px; }
h1 { font-size: var(--fs-h1); color: var(--ink); margin: 0 auto 8px; }
.subtitle { font-size: var(--fs-body); color: var(--ink-2); margin: 0 0 12px; }
.desc { font-size: var(--fs-sm); color: var(--ink-3); margin: 0 0 24px; line-height: 1.7; }
.maintenance-card :deep(.el-button--primary) { min-height: var(--ui-touch); padding-inline: 28px; border-radius: var(--r-pill); --el-button-bg-color: var(--brand); --el-button-border-color: var(--brand); --el-button-text-color: var(--brand-ink); --el-button-hover-bg-color: var(--brand-strong); --el-button-hover-border-color: var(--brand-strong); --el-button-hover-text-color: var(--brand-ink); }
</style>
