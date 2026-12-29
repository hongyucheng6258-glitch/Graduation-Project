<script setup>
import { computed } from 'vue'
import { lookupPlaces, resolvePlace } from '../utils/placeLinks.mjs'
const model = defineModel({ type:String, default:'' })
defineProps({ placeholder:String, required:Boolean })
const selected = computed(() => resolvePlace(model.value))
function suggest(query, done) {
  done(lookupPlaces(query).slice(0,9).map(p => ({ value:p.name, category:p.category })))
}
</script>
<template>
  <div class="place-input">
    <el-autocomplete v-model="model" :required="required" :placeholder="placeholder || '选择校内地点或直接填写'" :maxlength="128"
      :fetch-suggestions="suggest" :debounce="100" clearable>
      <template #default="{item}">{{ item.value }}　<small>{{ item.category }}</small></template>
    </el-autocomplete>
    <small v-if="selected">路线到{{ selected.name }}室外，可继续补充楼层或房间</small>
  </div>
</template>
<style scoped>
.place-input,.place-input :deep(.el-autocomplete) { width:100%; min-width:0; }
.place-input small { display:block; line-height:1.5; margin-top:5px; color:var(--ink-3); font-size:12px; }
</style>
