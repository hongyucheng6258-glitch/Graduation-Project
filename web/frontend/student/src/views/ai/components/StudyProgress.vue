<script setup>
import { Loading } from '@element-plus/icons-vue'

defineProps({ message: { type: String, required: true } })
</script>

<template>
  <div class="study-progress">
    <el-icon :size="28" class="is-loading" aria-hidden="true"><Loading /></el-icon>
    <p role="status">{{ message }}</p>
    <slot />
  </div>
</template>

<style scoped>
.study-progress {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 12px;
  min-height: 180px;
  padding: 18px;
  border-radius: var(--r-md);
  background: var(--surface-2);
  color: var(--ink-2);
  text-align: center;
}
.study-progress .el-icon { color: var(--brand); }
.study-progress p { margin: 0; font-size: var(--fs-sm); line-height: 1.7; text-wrap: balance; }
</style>
