<template>
  <dialog
    ref="dialog"
    class="campus-guide-chat"
    aria-labelledby="campus-guide-title"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
    @keydown.stop
    @keyup.stop
  >
    <section>
      <header>
        <svg class="compass" viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="#ffffff16" stroke="#ffffff60" />
          <path d="M24 5v4m0 30v4M5 24h4m30 0h4" stroke="#e5f2ff" stroke-width="1.5" stroke-linecap="round" />
          <path d="M35 12 28 28 20 20Z" fill="#ffce83" />
          <path d="M13 36 20 20 28 28Z" fill="white" />
          <circle cx="24" cy="24" r="2.5" fill="#18335b" />
        </svg>
        <div>
          <h2 id="campus-guide-title">{{ npc?.name || '校园向导' }}</h2>
          <p>{{ subtitle }}</p>
        </div>
        <button class="close" aria-label="结束对话" @click="emit('close')" v-html="icon('close')"></button>
      </header>

      <div ref="scrollbox" class="transcript" role="log" aria-label="向导对话">
        <p class="welcome">{{ welcome.greeting }}</p>
        <article v-for="(turn, index) in turns" :key="turn.id">
          <p class="question">{{ turn.question }}</p>
          <p class="reply">{{ turn.reply }}</p>
          <p v-if="turn.answer" class="answer"><strong>校园 AI</strong>{{ turn.answer }}</p>
          <p v-else-if="turn.note" class="note">{{ turn.note }}</p>
          <template v-if="index === turns.length - 1 && turn.place">
            <div class="destination">
              <div class="target">
                <span class="target-icon" v-html="icon(turn.service?.icon || 'pin')"></span>
                <div>
                  <strong>{{ turn.service?.name || turn.place.name }}</strong>
                  <p v-if="turn.service">{{ turn.place.name }} · {{ turn.service.room }}</p>
                  <p v-else>{{ turn.place.width ? '楼宇入口' : '户外地点' }}</p>
                </div>
                <small>本地导览</small>
              </div>
              <div class="actions">
                <button class="go" @click="go(turn)"><span v-html="icon('compass')"></span>带我过去</button>
                <button v-if="turn.service" @click="emit('direct', turn.service.id)">直接打开</button>
                <button @click="followUp">继续咨询</button>
              </div>
            </div>
          </template>
        </article>
        <nav v-if="suggestions.length" class="suggestions" aria-label="推荐问题">
          <button v-for="item in suggestions" :key="item" @click="ask(item)">{{ item }}</button>
        </nav>
      </div>
      <footer>
        <form @submit.prevent="ask(draft)">
          <input
            ref="input"
            v-model="draft"
            placeholder="想去哪儿，或想做什么？"
            aria-label="向校园向导提问"
            maxlength="240"
            autocomplete="off"
            enterkeyhint="send"
          />
          <button aria-label="发送问题" :disabled="!draft.trim()" v-html="icon('arrow')"></button>
        </form>
      </footer>
    </section>
  </dialog>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { icon, SERVICES } from '../../features/campus3d/campus-data.js'
import { placeFor } from '../../features/campus3d/campus-layout.js'
import { guideWelcome, resolveGuideIntent } from '../../features/campus3d/guide-intent.js'
import { isLoggedIn, requiresPasswordChange } from '../../utils/auth.js'
import request from '../../api/request.js'

const props = defineProps({ npc: { type: Object, default: null } })
const emit = defineEmits(['close', 'navigate', 'direct', 'visit'])
const dialog = ref(null)
const input = ref(null)
const scrollbox = ref(null)
const draft = ref('')
const turns = ref([])
const continuing = ref(false)
const welcome = computed(() => guideWelcome(props.npc?.placeId))
const subtitle = computed(() => {
  if (!props.npc) return '梧桐校园 · 地点与服务'
  return [props.npc.role, placeFor(props.npc.placeId)?.name].filter(Boolean).join(' · ')
})
const latest = computed(() => turns.value.at(-1))
const suggestions = computed(() => {
  const turn = latest.value
  if (!turn?.place) return welcome.value.prompts
  if (turn.service && !continuing.value) return []
  const choices = turn.place.services.filter((id) => id !== turn.service?.id)
  if (choices.length) return choices.map((id) => SERVICES.find((s) => s.id === id).name)
  return continuing.value ? guideWelcome(turn.place.id).prompts : []
})
let serial = 0
let pending

function revealLatest() {
  nextTick(() => {
    const box = scrollbox.value
    if (!box) return
    const row = box.querySelector('article:last-of-type')
    box.scrollTop = row ? row.offsetTop : box.scrollHeight
  })
}

function followUp() {
  continuing.value = true
  input.value.focus()
  revealLatest()
}

function go(turn) {
  if (turn.service) emit('navigate', turn.service.id)
  else emit('visit', turn.place.id)
}

async function ask(raw) {
  const question = raw.trim()
  if (!question) return
  pending?.abort()
  if (latest.value?.pending) latest.value.note = '已停止查询'
  const result = resolveGuideIntent(question, latest.value?.place?.id || props.npc?.placeId)
  draft.value = ''
  continuing.value = false
  turns.value.push({ ...result, question, id: ++serial })
  const turn = latest.value
  if (turns.value.length > 10) turns.value.shift()
  // Keep the suggestions and destination visible when the on-screen keyboard dismisses.
  if (window.matchMedia('(pointer: coarse)').matches) input.value.blur()
  else input.value.focus()
  revealLatest()

  if (!turn.askAI) return
  if (!isLoggedIn() || requiresPasswordChange()) {
    turn.note = '登录后可以让 AI 查询最新校园信息。'
    return
  }
  const controller = new AbortController()
  pending = controller
  turn.pending = true
  turn.note = '校园 AI 正在查询…'
  try {
    // Same read-only endpoint as the student guide. This optional lookup is
    // cancelled on exit, and must not force a maintenance redirect during a walk.
    const response = await request.post(
      '/ai/guide/ask',
      { question },
      {
        silent: true,
        skipMaintenanceRedirect: true,
        timeout: 18000,
        signal: controller.signal,
      },
    )
    if (controller.signal.aborted) return
    const answer = typeof response === 'string' ? response : response?.answer
    turn.answer = typeof answer === 'string' ? answer.trim() : ''
    turn.note = turn.answer ? '' : '校园 AI 暂未查到相关信息。'
  } catch (error) {
    if (controller.signal.aborted) return
    // Session expiry is handled by the student's shared request policy.
    turn.note =
      error?.code === 401 || error?.response?.status === 401
        ? '登录已过期。重新登录后可查询最新校园信息。'
        : '校园 AI 暂时不可用，仍可按本地导览前往。'
  } finally {
    turn.pending = false
    if (pending === controller) pending = null
  }
}

// Mobile keyboards can cover the layout viewport without changing 100dvh.
function fitViewport() {
  const viewport = window.visualViewport
  const panel = dialog.value
  if (!viewport || !panel) return
  panel.style.setProperty('--visible-height', viewport.height + 'px')
  panel.style.bottom = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height) + 'px'
  panel.toggleAttribute('data-compact', viewport.height < 360)
}

onMounted(() => {
  fitViewport()
  window.visualViewport?.addEventListener('resize', fitViewport)
  window.visualViewport?.addEventListener('scroll', fitViewport)
  dialog.value.showModal()
  if (!window.matchMedia('(pointer: coarse)').matches) input.value.focus()
})
onBeforeUnmount(() => {
  pending?.abort()
  window.visualViewport?.removeEventListener('resize', fitViewport)
  window.visualViewport?.removeEventListener('scroll', fitViewport)
  dialog.value?.close()
})
</script>

<style scoped>
.campus-guide-chat {
  --blue: #205ad0;
  --muted: #5c7188;
  position: fixed;
  inset: 0;
  width: min(402px, calc(100vw - 48px));
  max-width: none;
  max-height: none;
  margin: auto 28px 28px auto;
  padding: 0;
  border: 0;
  border-radius: 22px;
  background: transparent;
  box-shadow:
    0 20px 65px #091d393b,
    0 3px 12px #091d3926;
  color: #152d47;
  font-size: 14px;
}
.campus-guide-chat::backdrop {
  background: #061b321a;
}
section {
  max-height: min(620px, calc(100vh - 56px));
  max-height: min(620px, calc(var(--visible-height, 100dvh) - 56px));
  display: flex;
  flex-direction: column;
  background: #f8fafffa;
}
header,
.target,
.actions,
form,
.suggestions,
button {
  display: flex;
  align-items: center;
}
header {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  padding: 17px 18px;
  gap: 12px;
  color: #fff;
  background: linear-gradient(110deg, #112941, #1e436c 83%, #275683);
}
header::before {
  content: '';
  position: absolute;
  right: -16px;
  top: 8px;
  width: 126px;
  height: 126px;
  border-radius: 50%;
  box-shadow:
    0 0 0 1px #ffffff18,
    0 0 0 19px #ffffff04,
    0 0 0 20px #ffffff12,
    0 0 0 42px #ffffff04,
    0 0 0 43px #ffffff10;
  pointer-events: none;
}
.compass {
  width: 45px;
  height: 45px;
}
h2 {
  font-size: 18px;
  line-height: 1.4;
  letter-spacing: 0.02em;
}
header p {
  margin-top: 2px;
  font-size: 12px;
  color: #d1e3f9;
}
button {
  justify-content: center;
  gap: 5px;
  border: 0;
  background: none;
  color: inherit;
  padding: 0;
  font: inherit;
  cursor: pointer;
  border-radius: 10px;
  transition: background-color 0.15s ease;
}
button:focus-visible {
  outline: 2px solid #2168dd;
  outline-offset: 2px;
}
:deep(svg:not(.compass)) {
  width: 18px;
  height: 18px;
}
.close {
  margin-left: auto;
  width: 36px;
  height: 36px;
  background: #ffffff18;
  border-radius: 50%;
}
.close:hover {
  background: #ffffff30;
}
.close:focus-visible {
  outline-color: white;
}
.transcript {
  position: relative;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 18px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.welcome,
article,
.destination {
  margin: 0;
}
article {
  margin-top: 16px;
}
.question {
  margin-left: auto;
  width: fit-content;
  max-width: 90%;
  padding: 8px 13px;
  border-radius: 14px 14px 4px 14px;
  color: white;
  background: var(--blue);
}
.reply,
.answer {
  margin-top: 14px;
  white-space: pre-line;
}
.answer strong {
  margin-right: 7px;
  font-size: 12px;
  color: var(--blue);
}
.note,
.target p,
.target small {
  color: var(--muted);
  font-size: 12px;
}
.note {
  margin-top: 5px;
}
.destination {
  padding: 12px;
  background: white;
  border-radius: 15px;
  border: 1px solid #d9e4f1;
  box-shadow: 0 4px 12px #29486b08;
  margin-top: 12px;
}
.target {
  gap: 10px;
}
.target-icon {
  display: grid;
  place-items: center;
  background: #edf3ff;
  color: var(--blue);
  width: 39px;
  height: 39px;
  border-radius: 11px;
}
.target-icon :deep(svg) {
  width: 21px;
  height: 21px;
}
.target small {
  margin-left: auto;
}
.actions {
  margin-top: 12px;
  gap: 7px;
  flex-wrap: wrap;
}
.actions button,
.suggestions button {
  min-height: 37px;
  color: var(--blue);
  background: #eff4ff;
  font-size: 13px;
  font-weight: 600;
  padding: 0 8px;
}
.actions button {
  flex: 1 auto;
}
.actions button:hover,
.suggestions button:hover {
  background: #dceaff;
}
.actions button.go,
form button {
  background: var(--blue);
  color: white;
}
.actions button.go:hover,
form button:enabled:hover {
  background: #154bad;
}
.suggestions {
  margin-top: 14px;
  gap: 7px;
  flex-wrap: wrap;
}
.suggestions button {
  padding: 0 11px;
  background: #fff;
  border: 1px solid #cbdaf4;
  border-radius: 22px;
  font-weight: 500;
}
footer {
  flex-shrink: 0;
  padding: 14px 16px 16px;
  border-top: 1px solid #e0e8f3;
  background: #fff;
}
form {
  gap: 8px;
  border-radius: 15px;
  padding: 5px 5px 5px 14px;
  background: #f2f6fb;
  border: 1px solid #d8e3f1;
}
form:focus-within {
  border-color: #6695ea;
  box-shadow: 0 0 0 3px #205ad011;
}
form input {
  font: inherit;
  flex: 1;
  width: 0;
  border: 0;
  outline: none;
  background: none;
  color: #142c4a;
  padding: 6px 0;
}
form input::placeholder {
  color: var(--muted);
}
form button {
  width: 36px;
  height: 36px;
}
form button:disabled {
  background: #dce6f6;
  color: #5b7396;
  cursor: default;
}
@media (max-width: 560px) {
  .campus-guide-chat {
    width: calc(100vw - 20px);
    margin: auto 10px max(10px, env(safe-area-inset-bottom)) 10px;
  }
  section {
    max-height: min(78dvh, 610px, calc(var(--visible-height, 100dvh) - 20px - env(safe-area-inset-bottom)));
  }
  .transcript {
    padding: 15px;
  }
  .actions {
    gap: 5px;
  }
  .actions button {
    padding: 0 6px;
  }
  .actions button,
  .suggestions button {
    min-height: 42px;
  }
  form input {
    font-size: 16px;
  }
  form button,
  .close {
    width: 40px;
    height: 40px;
  }
}
@media (max-height: 480px) {
  .campus-guide-chat {
    margin-bottom: 7px;
  }
  section {
    max-height: calc(var(--visible-height, 100dvh) - 14px);
  }
  header {
    padding-block: 8px;
  }
  .compass {
    width: 34px;
    height: 34px;
  }
  footer {
    padding-block: 7px;
  }
}
.campus-guide-chat[data-compact] {
  margin-bottom: 5px;
}
[data-compact] section {
  max-height: calc(var(--visible-height) - 10px);
}
[data-compact] header,
[data-compact] footer {
  padding-block: 4px;
}
[data-compact] header p,
[data-compact] .compass {
  display: none;
}
@media (prefers-reduced-motion: reduce) {
  button {
    transition: none;
  }
}
</style>
