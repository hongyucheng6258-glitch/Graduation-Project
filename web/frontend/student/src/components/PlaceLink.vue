<script setup>
import { computed } from 'vue'
import { resolvePlace, mapRoute } from '../utils/placeLinks.mjs'
const props = defineProps({ location: String })
const point = computed(() => resolvePlace(props.location))
</script>
<template>
  <RouterLink v-if="point" class="place-link" :to="mapRoute(point)" :title="'预览前往' + point.name + '的室外路线'">
    查看路线 ↗
  </RouterLink>
</template>
<style scoped>
.place-link { display:inline-flex; align-items:center; padding:3px 5px; border-radius:6px; font-weight:600; font-size:13px; color:var(--brand-strong); background:var(--brand-soft); white-space:nowrap; position:relative; z-index:1; }
</style>
