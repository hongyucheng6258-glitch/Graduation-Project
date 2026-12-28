<script setup>
defineProps({ name: { type: String, required: true }, size: { type: Number, default: 18 } })
const sprite = import.meta.env.BASE_URL + 'images/admin-icons.svg'
</script>
<template>
  <svg class="campus-icon" :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <use :href="sprite + '#i-' + name" />
  </svg>
</template>
<style scoped>
.campus-icon { display:inline-block; flex:none; vertical-align:-.16em; pointer-events:none; }
</style>
