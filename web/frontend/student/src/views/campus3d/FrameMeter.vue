<template>
  <aside class="frame-meter" aria-label="漫游帧率测试">
    <button v-if="!active" @click="start">{{ result ? '再测一次' : '测量 30 秒' }}</button>
    <button v-else @click="cancel">取消测试 · {{ left }} 秒</button>
    <span v-if="message" role="status">{{ message }}</span>
    <template v-if="result">
      <b>{{ result.fps }} 帧/秒</b>
      <span>95% 帧间隔 ≤ {{ result.p95Ms }} 毫秒</span>
      <button @click="save">保存数据</button>
    </template>
  </aside>
</template>
<script setup>
import { ref, onBeforeUnmount, watch } from 'vue'
import { frameStats } from '../../features/xmut/frameStats.mjs'
const props=defineProps({ paused:Boolean,quality:String,area:String })
const active=ref(false), left=ref(30), result=ref(), message=ref('')
let raf=0
function cancel() {
  cancelAnimationFrame(raf)
  active.value=false
}
function interrupt() {
  if (!active.value) return
  cancel()
  message.value='测试已中断，请保持页面可见并重新开始'
}
watch(()=>props.paused,paused=>{ if (paused) interrupt() })
document.addEventListener('visibilitychange',interrupt)
onBeforeUnmount(()=>{
  cancel()
  document.removeEventListener('visibilitychange',interrupt)
})
function start() {
  const times=[]
  const startArea=props.area
  left.value=30
  result.value=null
  active.value=true
  message.value=''
  function sample(t) {
    if (!active.value) return
    times.push(t)
    const remaining=30000-(t-times[0])
    left.value=Math.max(0,Math.ceil(remaining/1000))
    if (remaining>0) raf=requestAnimationFrame(sample)
    else {
      result.value={ ...frameStats(times), width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio,
        quality:props.quality,startArea,endArea:props.area,measuredAt:new Date().toISOString() }
      active.value=false
    }
  }
  raf=requestAnimationFrame(sample)
}
function save() {
  const link=document.createElement('a')
  link.download='校园漫游帧率.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(result.value,null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
</script>
<style scoped>
.frame-meter { position:absolute; top:20%; left:14px; z-index:6; display:flex; flex-wrap:wrap; align-items:center; max-width:min(90vw,360px); gap:8px; padding:8px 10px; background:#102f28ed; border-radius:14px; color:white; font-size:13px; }
.frame-meter button { border:none; padding:8px 12px; background:#d2f4e7; color:#173629; border-radius:10px; cursor:pointer; }
</style>
