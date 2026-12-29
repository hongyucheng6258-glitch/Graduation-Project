<template>
  <div class="scanner">
    <div class="actions">
      <button type="button" class="btn" @click="open ? stop() : start()">{{ open ? '关闭相机' : '相机扫码' }}</button>
      <button type="button" class="btn" @click="picker.click()">从相册识别</button>
      <input hidden ref="picker" type="file" accept="image/*" @change="readFile" />
    </div>
    <video v-show="open" ref="video" playsinline muted autoplay></video>
    <p v-if="status" role="status">{{ status }}</p>
  </div>
</template>
<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { parseSigninQrContent } from '../../../utils/signinQr.mjs'
const props = defineProps({ activityId: Number })
const emit = defineEmits(['read'])
const picker = ref(null), video = ref(null), open = ref(false), status = ref('')
const canvas = document.createElement('canvas')
const context = canvas.getContext('2d', { willReadFrequently: true })
let generation = 0, stream, timer
function stop() {
  generation++
  clearTimeout(timer)
  stream?.getTracks().forEach(track => track.stop())
  if (video.value) video.value.srcObject = null
  stream = null
  open.value = false
  status.value = ''
}
onBeforeUnmount(stop)
async function scan(source, ticket) {
  const { default: decode } = await import('jsqr')
  if (ticket !== generation) return true
  const w = source.videoWidth || source.width, h = source.videoHeight || source.height
  if (!w || !h) return false
  const scale = Math.min(1, 1100 / Math.max(w, h))
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const data = context.getImageData(0, 0, canvas.width, canvas.height)
  const text = decode(data.data, data.width, data.height)?.data
  if (!text) return false
  stop()
  if (parseSigninQrContent(text)?.activityId !== props.activityId) {
    status.value = '这不是本场活动的签到码，请重新选择。'
  } else {
    emit('read', text)
    status.value = '已识别本场活动，请确认签到。'
  }
  return true
}
async function start() {
  stop()
  const ticket = generation
  open.value = true
  status.value = '请将签到二维码放在画面中间'
  function failed() {
    if (ticket !== generation) return
    stop()
    status.value = '相机不可用，请检查权限或改用相册识别。'
  }
  try {
    const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
    if (ticket !== generation) return camera.getTracks().forEach(track => track.stop())
    video.value.srcObject = stream = camera
    await video.value.play()
    async function tick() {
      if (ticket !== generation) return
      try {
        if (!(await scan(video.value, ticket))) timer = setTimeout(tick, 240)
      } catch { failed() }
    }
    tick()
  } catch { failed() }
}
async function readFile(event) {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  stop()
  const ticket = generation
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (!(await scan(image, ticket))) status.value = '未识别到二维码，请换一张清晰的图片。'
  } catch {
    if (ticket === generation) status.value = '无法读取图片，请重新选择。'
  } finally { URL.revokeObjectURL(url) }
}
</script>
<style scoped>
.scanner { margin-bottom: 14px; }
.actions { display:flex; gap:8px; flex-wrap:wrap; }
video { width:100%; max-height:260px; margin-top:10px; background:var(--surface-2); border-radius:12px; }
p { color:var(--ink-2); margin:10px 0 0; font-size:14px; }
</style>
