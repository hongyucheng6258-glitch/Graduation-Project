<script setup>
import { onBeforeUnmount,ref } from 'vue'
import { useRouter } from 'vue-router'
import { uploadImage } from '../../api/user'
import { publishPost } from '../../api/post'
import { isLoggedIn } from '../../utils/auth'
const props=defineProps({ area:String, walk:Object })
const emit=defineEmits(['notify'])
const router=useRouter()
const preview=ref()
const image=ref(''),busy=ref(false),caption=ref('')
let file,uploaded,disposed=false
function discard() {
  if (image.value) URL.revokeObjectURL(image.value)
  image.value=''
  file=uploaded=null
}
onBeforeUnmount(() => { disposed=true; discard() })
async function take() {
  if (busy.value) return
  if (!isLoggedIn()) {
    await router.push({ path:'/login',query:{ redirect:router.currentRoute.value.fullPath } })
    return
  }
  busy.value=true
  try {
    const result=await props.walk.shoot(1600,true)
    if (disposed) return
    if (!result?.blob) return emit('notify','请等上一张照片生成后再试')
    file=new File([result.blob],'校园摄影.jpg',{ type:'image/jpeg' })
    image.value=URL.createObjectURL(file)
    caption.value='#校园摄影# #'+props.area+'# '
  } catch { emit('notify','拍照失败，请重试') }
  finally { busy.value=false }
}
async function publish() {
  if (!file || !caption.value.trim() || busy.value) return
  busy.value=true
  try {
    uploaded ||= (await uploadImage(file,true)).url
    if (disposed) return
    await publishPost({ content:caption.value.trim(), images:[uploaded] })
    discard()
    emit('notify','已提交动态，审核通过后公开展示')
  } catch { emit('notify','发布失败，请检查网络后重试') }
  finally { busy.value=false }
}
</script>
<template>
  <button v-if="!image" class="wide light" :disabled="busy" @click="take">{{ busy ? '正在生成照片' : '拍照写动态' }}</button>
  <section ref="preview" v-else class="photo-post">
    <img :src="image" alt="待发布的校园照片" @load="preview?.scrollIntoView({block:'center'})" />
    <textarea rows="3" maxlength="500" aria-label="摄影动态正文" v-model="caption" :disabled="busy"></textarea>
    <small>确认后上传，审核通过后在动态广场公开。</small>
    <div class="two">
      <button :disabled="busy" @click="discard">放弃照片</button>
      <button class="accent" :disabled="busy || !caption.trim()" @click="publish">{{ busy ? '正在提交' : '确认发布' }}</button>
    </div>
  </section>
  <RouterLink class="gallery" :to="{path:'/social',query:{q:'#校园摄影#'}}">浏览校园摄影 ↗</RouterLink>
</template>
<style scoped>
.photo-post { display:grid; gap:8px; margin-top:10px; }
.photo-post img,.photo-post textarea { width:100%; border-radius:10px; }
.photo-post img { max-height:min(26dvh,225px); object-fit:contain; background:#17372c; }
.photo-post textarea { box-sizing:border-box; font:inherit; padding:9px; border:1px solid #93ad9f; color:#224536; background:#fff; }
.gallery { display:block; font-size:14px; text-align:center; margin:14px 0; color:#13654e; }
</style>
