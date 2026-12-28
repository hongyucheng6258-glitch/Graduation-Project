<script setup>
import { campusAvatar } from '../../utils/campusAvatar.mjs'
import { computed, ref, watch } from 'vue'
const props = defineProps({
  name: { type: String, default: '' },
  src:  { type: String, default: '' },
  size: { type: [String, Number], default: 'md' }, // sm | md | lg | 数字(px)
})
const map = { sm: 32, md: 40, lg: 56 }
const px = computed(() => (typeof props.size === 'number' ? props.size : (map[props.size] || 40)))
const failed = ref(false)
watch(() => props.src, () => { failed.value = false })
</script>

<template>
  <span
    class="wt-avatar"
    :style="{ width: px + 'px', height: px + 'px', fontSize: px * 0.4 + 'px' }"
    role="img"
    :aria-label="name || '头像'"
  >
    <img :src="campusAvatar(failed ? null : src, name)" alt="" @error="failed = true" />
  </span>
</template>

<style scoped>
.wt-avatar {
  display: inline-grid; place-items: center; flex: none;
  border-radius: 50%; overflow: hidden;
  background: var(--brand-soft);
  color: var(--brand-ink); font-weight: 700; line-height: 1;
}
.wt-avatar img { width: 100%; height: 100%; object-fit: cover; }

</style>
