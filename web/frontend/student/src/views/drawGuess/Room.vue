<template>
  <div class="draw-room-page" :aria-busy="loading">
    <header class="room-page-head">
      <button class="back-link" type="button" @click="leaveRoom">
        <el-icon><Back /></el-icon> 游戏大厅
      </button>
      <div class="room-head-title">
        <h1 class="campus-heading">{{ room?.title || '你画我猜房间' }}</h1>
      </div>
      <div v-if="room && !loading && !loadError" class="connection-state" :class="`state-${socketState}`" role="status" aria-live="polite">
        <i /> {{ socketLabel }}
      </div>
    </header>

    <div v-if="loadError" class="room-error" role="alert">
      <span>{{ loadError }}</span>
      <RouterLink v-if="roomUnavailable" class="text-action" to="/draw-guess">返回大厅</RouterLink>
      <button v-else class="text-action" type="button" @click="loadRoom">重新加载</button>
    </div>

    <div v-else-if="loading && !room" class="room-loading" role="status">正在进入房间…</div>
    <template v-else-if="room">
      <div v-if="turnNotice" class="turn-notice" role="status">
        <span>{{ turnNotice }}</span>
      </div>
      <div v-if="pendingCompletedArtworks.length" class="completed-artwork-actions" aria-label="已结束回合的待保存作品">
        <span>本局有 {{ pendingCompletedArtworks.length }} 张画作待保存</span>
        <button v-for="artwork in pendingCompletedArtworks" :key="artwork.roundId" type="button" class="notice-save"
          :disabled="savingSnapshot" @click="saveSnapshot(artwork.roundId)">
          {{ savingSnapshot ? '保存中…' : `保存第 ${artwork.turnNumber} 题的画` }}
        </button>
      </div>

      <div class="room-layout">
        <section class="board-panel" aria-label="实时画板">
          <header class="room-status-bar" aria-label="游戏状态">
            <div class="drawer-prompt" aria-live="polite">
              <span class="prompt-marker" aria-hidden="true"><el-icon><EditPen /></el-icon></span>
              <div v-if="room.status === 'PLAYING'" class="round-status">
                <small>第 {{ room.currentTurn }} / {{ room.totalTurns }} 题</small>
                <b v-if="room.isDrawer">请画出 <strong>{{ privateAnswer || `${room.answerLength || '？'} 个字` }}</strong></b>
                <b v-else>{{ drawerName || '画手' }}正在作画</b>
              </div>
              <div v-else class="round-status">
                <small>你画我猜 · {{ room.playerCount }} 人</small>
                <b>{{ room.status === 'FINISHED' ? '本局已结束' : '等待开局' }}</b>
              </div>
            </div>
            <div v-if="room.status === 'PLAYING'" class="timer" :class="{ urgent: remainingSeconds <= 10 }" aria-live="off">
              <el-icon><Timer /></el-icon><b>{{ remainingSeconds }}</b> 秒
            </div>
            <button v-else class="room-invite" type="button" aria-label="复制房间码" @click="copyRoomCode">
              <span>房间码 <b>{{ room.roomCode }}</b></span><el-icon><CopyDocument /></el-icon>
            </button>
          </header>

          <div v-if="room.isDrawer && room.status === 'PLAYING'" class="board-toolbar">
            <div class="drawing-tools" aria-label="画笔工具">
              <div class="color-tools" role="group" aria-label="画笔颜色">
                <button v-for="[color, name] in colors" :key="color" class="color-swatch"
                  :class="{ selected: selectedColor === color && tool === 'pen' }" :style="{ '--swatch': color }" type="button"
                  :aria-label="name" :aria-pressed="selectedColor === color && tool === 'pen'"
                  @click="selectedColor = color; tool = 'pen'" />
              </div>
              <button class="tool-button" :class="{ selected: tool === 'eraser' }" type="button"
                :aria-pressed="tool === 'eraser'" @click="tool = tool === 'eraser' ? 'pen' : 'eraser'">橡皮</button>
              <button class="tool-button clear-tool" type="button" @click="clearCanvas">清空</button>
              <button class="tool-button skip-tool" type="button" @click="skipTurn">跳过本题</button>
            </div>
            <button v-if="room.currentRoundId" class="save-button" type="button"
              :disabled="savingSnapshot || isRoundSaved(room.currentRoundId)" @click="saveSnapshot(room.currentRoundId)">
              {{ isRoundSaved(room.currentRoundId) ? '已保存' : savingSnapshot ? '保存中…' : '保存画作' }}
            </button>
          </div>

          <div class="canvas-frame" :class="{ 'canvas-locked': !room.isDrawer || room.status !== 'PLAYING' }">
            <canvas
              ref="canvasRef"
              class="draw-canvas"
              tabindex="0"
              role="img"
              aria-label="你画我猜共享画板。画手可以使用触控、鼠标或触控笔绘画。"
              @pointerdown="beginStroke"
              @pointermove="continueStroke"
              @pointerup="endStroke"
              @pointercancel="endStroke"
              @lostpointercapture="endStroke"
            />
            <div v-if="room.status === 'WAITING'" class="canvas-empty-hint">
              <img src="./sketch.svg" alt="" />
              <b>{{ room.playerCount < 2 ? '等一位同学来一起画' : room.isOwner ? '可以开始画了！' : '等房主开始游戏' }}</b>
              <small>{{ room.playerCount < 2 ? '把房间码发给同学，至少两人就能开局。' : '轮流当画手，猜中答案一起得分。' }}</small>
              <button v-if="room.isOwner" class="start-button" type="button" :disabled="room.playerCount < 2 || starting" @click="startGame">
                {{ starting ? '准备开局…' : '开始游戏' }} <span aria-hidden="true">→</span>
              </button>
            </div>
            <div v-else-if="room.status === 'FINISHED' && !room.strokes?.length" class="canvas-empty-hint">
              <img src="./sketch.svg" alt="" />
              <b>本局结束，辛苦各位画手！</b>
              <small>{{ room.privateRoom ? '私密房画作仅供自己保存，不展示在公共画廊。' : '回到大厅，在校园画廊查看已保存的画作。' }}</small>
            </div>
          </div>
          <div class="board-footer">
            <span v-if="room.status === 'PLAYING'">{{ room.isDrawer ? '请用画笔表达，别写答案。' : '在「猜词」里发送答案。' }}</span>
            <span v-else>{{ room.status === 'FINISHED' ? (room.privateRoom ? '私密房画作不会公开。' : '保存画作后可在大厅查看。') : '每人轮流作画，猜对一起得分。' }}</span>
            <button v-if="room.status === 'PLAYING'" type="button" @click="copyRoomCode">房间码 {{ room.roomCode }} <el-icon><CopyDocument /></el-icon></button>
            <span v-else-if="room.roundsPerPlayer">每人 {{ room.roundsPerPlayer }} 轮</span>
          </div>
        </section>

        <aside class="side-panel" :class="{ finished: room.status === 'FINISHED' }">
          <section class="players-panel" aria-labelledby="players-heading">
            <header class="panel-heading">
              <h2 id="players-heading">玩家与得分 <small>{{ room.playerCount }}/{{ room.maxPlayers }}</small></h2>
              <span class="online-count"><i /> {{ room.onlineCount }} 人在线</span>
            </header>
            <ol class="player-list">
              <li v-for="(player, index) in room.players" :key="player.userId" class="player-row">
                <span class="rank-number" :class="{ winner: index === 0 && player.score > 0 }">{{ index + 1 }}</span>
                <WtAvatar :name="player.nickname || '校园同学'" :src="player.avatar" :size="34" />
                <div class="player-details">
                  <b :title="player.nickname">{{ player.nickname || '校园同学' }}</b>
                  <span v-if="Number(player.userId) === myUserId">我</span>
                  <span v-if="player.owner">房主</span>
                  <span v-if="!player.online" class="away">暂离</span>
                  <el-icon v-else-if="room.status === 'PLAYING' && Number(player.userId) === Number(room.drawerUserId)" aria-label="正在作画"><EditPen /></el-icon>
                </div>
                <strong class="player-score">{{ player.score }}<small> 分</small></strong>
              </li>
            </ol>
          </section>

          <section class="chat-panel" aria-labelledby="chat-heading">
            <header class="panel-heading chat-heading"><h2 id="chat-heading">猜词与聊天</h2><span class="chat-count">{{ messages.length }} 条</span></header>
            <div ref="messagesRef" class="message-list" aria-live="polite" aria-relevant="additions text" aria-label="房间聊天记录">
              <p v-if="!messages.length" class="chat-empty">打个招呼，或者准备好猜词吧。</p>
              <article v-for="message in messages" :key="message.id" class="chat-message" :class="{ correct: message.correct, mine: Number(message.userId) === myUserId }">
                <WtAvatar :name="message.nickname || '校园同学'" :src="playerAvatars.get(String(message.userId))" :size="28" />
                <div class="message-body"><header><b>{{ message.nickname || '校园同学' }}</b><time>{{ formatTime(message.createdAt) }}</time></header><p>{{ message.content }}</p></div>
              </article>
            </div>
            <div class="chat-composer" v-if="room.status !== 'FINISHED'">
              <div class="composer-modes" role="group" aria-label="发送方式">
                <button type="button" :class="{ active: composerMode === 'guess' }" :aria-pressed="composerMode === 'guess'" :disabled="room.status !== 'PLAYING' || room.isDrawer" @click="composerMode = 'guess'">猜词</button>
                <button type="button" :class="{ active: composerMode === 'chat' }" :aria-pressed="composerMode === 'chat'" @click="composerMode = 'chat'">聊天</button>
              </div>
              <form class="composer-form" @submit.prevent="sendComposerMessage">
                <input ref="composerInput" v-model="composerText" type="text" maxlength="240" :placeholder="composerMode === 'guess' ? '你觉得画的是什么？' : '说点什么…'" aria-label="输入猜词或聊天内容" />
                <button type="submit" :disabled="!composerText.trim()" aria-label="发送消息">发送</button>
              </form>
              <p class="composer-help">{{ composerMode === 'guess' ? '答错会作为消息发送，猜中后一起得分。' : '友善交流，不要在聊天里直接透露题目。' }}</p>
            </div>
          </section>
        </aside>
      </div>

      <footer class="room-footer">
        <span>网络恢复后会自动重连。</span>
        <button class="leave-button" type="button" @click="leaveRoom">离开房间</button>
      </footer>
    </template>
  </div>
</template>

<script setup>
import { savedDrawingMessage } from '../../utils/publication.mjs'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Back, CopyDocument, EditPen, Timer } from '@element-plus/icons-vue'
import WtAvatar from '../../components/wt/WtAvatar.vue'
import { createDrawGuessWsTicket, getDrawGuessRoom, leaveDrawGuessRoom, startDrawGuessRoom, uploadDrawGuessSnapshot } from '../../api/drawGuess'
import { useUserStore } from '../../store/user'
import { DrawGuessSocketClient } from '../../features/drawGuess/drawGuessSocket.mjs'
import { buildDrawMessage, limitStrokePoints, normalizeCanvasPoint } from '../../features/drawGuess/drawGuessProtocol.mjs'
import { captureCompletedArtwork, dataUrlToBlob, renderStoredArtwork, restorePendingArtworks } from '../../features/drawGuess/completedArtwork.mjs'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const room = ref(null)
const canvasRef = ref(null)
const messagesRef = ref(null)
const composerInput = ref(null)
const loading = ref(false)
const starting = ref(false)
const savingSnapshot = ref(false)
const loadError = ref('')
const roomUnavailable = ref(false)
const socketState = ref('connecting')
const privateAnswer = ref('')
const turnNotice = ref('')
const pendingCompletedArtworks = ref([])
const savedRoundIds = ref(new Set())
const remainingSeconds = ref(0)
const composerText = ref('')
const composerMode = ref('guess')
const selectedColor = ref('#304d99')
const tool = ref('pen')
const colors = [
  ['#304d99', '蓝色'], ['#e35b57', '红色'], ['#e4a93f', '黄色'],
  ['#2c9b7b', '绿色'], ['#212735', '黑色'], ['#a96ac4', '紫色']
]
const playerAvatars = computed(() => new Map((room.value?.players || []).map(player => [String(player.userId), player.avatar])))
const roomId = computed(() => String(route.params.roomId || ''))
const myUserId = computed(() => Number(userStore.userInfo?.id || 0))
const messages = computed(() => room.value?.messages || [])
const drawerName = computed(() => room.value?.players?.find(player => Number(player.userId) === Number(room.value?.drawerUserId))?.nickname)
const socketLabel = computed(() => ({ connected: '实时已连接', connecting: '正在连接', disconnected: '正在重连', error: '连接中断' })[socketState.value] || '连接中')

let socketClient = null
let resizeObserver = null
let resizeHandler = null
let drawing = false
let activePoints = []
let activePointerId = null
let currentLoad = 0

async function loadRoom() {
  const requestId = ++currentLoad
  socketClient?.close()
  socketClient = null
  room.value = null
  privateAnswer.value = ''
  turnNotice.value = ''
  pendingCompletedArtworks.value = []
  savedRoundIds.value = new Set()
  loading.value = true
  loadError.value = ''
  roomUnavailable.value = false
  try {
    const data = await getDrawGuessRoom(roomId.value)
    if (requestId !== currentLoad) return
    room.value = data
    composerMode.value = data.status === 'PLAYING' && !data.isDrawer ? 'guess' : 'chat'
    remainingSeconds.value = data.remainingSeconds || 0
    privateAnswer.value = ''
    await nextTick()
    redrawCanvas()
    const board = canvasRef.value
    const pixelRatio = Math.max(1, window.devicePixelRatio || 1)
    pendingCompletedArtworks.value = restorePendingArtworks(
      data.pendingArtworks,
      strokes => renderStoredArtwork(strokes, board?.clientWidth, board?.clientHeight, pixelRatio,
        () => document.createElement('canvas')),
      savedRoundIds.value
    )
    attachResizeObserver()
    connectSocket(roomId.value)
  } catch (error) {
    if (requestId === currentLoad) {
      roomUnavailable.value = Number(error.code) === 404
      loadError.value = error.message || '房间加载失败，可能已经关闭。'
    }
  } finally {
    if (requestId === currentLoad) loading.value = false
  }
}

function connectSocket(id) {
  socketClient?.close()
  socketClient = new DrawGuessSocketClient({
    roomId: Number(id),
    getTicket: async (activeRoomId) => {
      const result = await createDrawGuessWsTicket(activeRoomId)
      return result.ticket
    },
    onEvent: handleEvent,
    onState: (state) => { socketState.value = state }
  })
  socketClient.connect()
}

function handleEvent(event) {
  switch (event.type) {
    case 'room_state':
      if (event.room) {
        const previousTurn = room.value?.currentTurn
        room.value = event.room
        remainingSeconds.value = event.room.remainingSeconds || 0
        if (previousTurn != null && previousTurn !== event.room.currentTurn) privateAnswer.value = ''
        composerMode.value = event.room.status === 'PLAYING' && !event.room.isDrawer ? 'guess' : 'chat'
        nextTick(redrawCanvas)
      }
      break
    case 'private_turn':
      privateAnswer.value = event.word || ''
      turnNotice.value = ''
      break
    case 'round_started':
      privateAnswer.value = ''
      turnNotice.value = ''
      if (room.value) {
        room.value = { ...room.value, currentTurn: event.turnNumber, totalTurns: event.totalTurns, drawerUserId: event.drawerUserId,
          isDrawer: Number(event.drawerUserId) === myUserId.value, status: 'PLAYING', strokes: [], currentRoundId: null }
      }
      composerMode.value = Number(event.drawerUserId) === myUserId.value ? 'chat' : 'guess'
      redrawCanvas()
      break
    case 'timer':
      remainingSeconds.value = Math.max(0, Number(event.remainingSeconds) || 0)
      break
    case 'stroke':
      if (room.value) {
        room.value = { ...room.value, strokes: [...(room.value.strokes || []), { userId: event.userId, stroke: event.stroke }] }
        redrawCanvas()
      }
      break
    case 'canvas_cleared':
      if (room.value) room.value = { ...room.value, strokes: [] }
      clearCanvasPixels()
      break
    case 'chat_message':
      addMessage(event.message)
      break
    case 'guess_result':
      if (event.message) addMessage(event.message)
      if (event.correct) ElMessage.success(`${event.nickname || '同学'} 猜对了，+${event.pointsAwarded || 1} 分`)
      break
    case 'advance_scheduled':
      turnNotice.value = '大家都猜到了，5 秒后进入下一题。'
      break
    case 'round_ended':
      turnNotice.value = `第 ${event.turnNumber} 题答案：${event.answer}`
      {
        const artwork = captureCompletedArtwork(event, myUserId.value, canvasRef.value)
        if (artwork && !isRoundSaved(artwork.roundId)
            && !pendingCompletedArtworks.value.some(item => String(item.roundId) === String(artwork.roundId))) {
          pendingCompletedArtworks.value = [...pendingCompletedArtworks.value, { ...artwork, turnNumber: event.turnNumber }]
        }
      }
      privateAnswer.value = ''
      break
    case 'room_ended':
      if (event.room) room.value = event.room
      turnNotice.value = '本局结束，感谢一起作画！'
      break
    case 'error':
      ElMessage.warning(event.message || '这次操作没有成功。')
      break
    case 'pong':
      break
  }
  if (event.type === 'chat_message' || event.type === 'guess_result' || event.type === 'room_state') scrollMessagesToEnd()
}

function addMessage(message) {
  if (!room.value || !message) return
  const existing = room.value.messages || []
  if (existing.some(item => item.id === message.id)) return
  room.value = { ...room.value, messages: [...existing, message].slice(-100) }
  scrollMessagesToEnd()
}

function scrollMessagesToEnd() {
  nextTick(() => {
    if (messagesRef.value) messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  })
}

function sendComposerMessage() {
  const text = composerText.value.trim()
  if (!text || !socketClient || room.value?.status === 'FINISHED') return
  const type = composerMode.value === 'guess' && room.value.status === 'PLAYING' && !room.value.isDrawer ? 'guess' : 'chat'
  if (socketClient.send({ type, text })) composerText.value = ''
  else ElMessage.warning('正在连接房间，请连接恢复后再发送。')
}

async function startGame() {
  if (!room.value?.isOwner || room.value.playerCount < 2) return
  starting.value = true
  privateAnswer.value = ''
  try {
    room.value = await startDrawGuessRoom(room.value.id)
    ElMessage.success('游戏开始，准备作画！')
  } catch (error) {
    ElMessage.error(error.message || '现在还不能开始。')
  } finally {
    starting.value = false
  }
}

function clearCanvas() {
  if (room.value?.isDrawer) socketClient?.send({ type: 'clear' })
}

function skipTurn() {
  if (room.value?.isDrawer) socketClient?.send({ type: 'skip' })
}

function getCanvasContext() {
  return canvasRef.value?.getContext('2d') || null
}

function clearCanvasPixels() {
  const canvas = canvasRef.value
  const context = getCanvasContext()
  if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height)
}

function redrawCanvas() {
  const canvas = canvasRef.value
  const context = getCanvasContext()
  if (!canvas || !context) return
  const rect = canvas.getBoundingClientRect()
  const ratio = Math.max(1, window.devicePixelRatio || 1)
  canvas.width = Math.round(rect.width * ratio)
  canvas.height = Math.round(rect.height * ratio)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, rect.width, rect.height)
  for (const item of room.value?.strokes || []) drawStroke(context, rect.width, rect.height, item.stroke)
}

function drawStroke(context, width, height, stroke) {
  if (!stroke?.points?.length) return
  context.save()
  context.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over'
  context.strokeStyle = stroke.color || '#304d99'
  context.lineWidth = Number(stroke.width) || 4
  context.lineCap = 'round'
  context.lineJoin = 'round'
  const points = stroke.points
  context.beginPath()
  context.moveTo(points[0].x * width, points[0].y * height)
  if (points.length === 1) {
    context.lineTo(points[0].x * width + .1, points[0].y * height + .1)
  } else {
    for (let index = 1; index < points.length; index++) context.lineTo(points[index].x * width, points[index].y * height)
  }
  context.stroke()
  context.restore()
}

function beginStroke(event) {
  if (!room.value?.isDrawer || room.value.status !== 'PLAYING' || !canvasRef.value) return
  const point = normalizeCanvasPoint(canvasRef.value.getBoundingClientRect(), event.clientX, event.clientY)
  if (!point) return
  event.preventDefault()
  drawing = true
  activePointerId = event.pointerId
  activePoints = [point]
  canvasRef.value.setPointerCapture?.(event.pointerId)
}

function continueStroke(event) {
  if (!drawing || event.pointerId !== activePointerId || !canvasRef.value) return
  const point = normalizeCanvasPoint(canvasRef.value.getBoundingClientRect(), event.clientX, event.clientY)
  if (!point) return
  event.preventDefault()
  const previous = activePoints.at(-1)
  activePoints.push(point)
  const context = getCanvasContext()
  const rect = canvasRef.value.getBoundingClientRect()
  if (!context) return
  context.save()
  context.globalCompositeOperation = tool.value === 'eraser' ? 'destination-out' : 'source-over'
  context.strokeStyle = tool.value === 'eraser' ? '#ffffff' : selectedColor.value
  context.lineWidth = tool.value === 'eraser' ? 18 : 4
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.beginPath()
  context.moveTo(previous.x * rect.width, previous.y * rect.height)
  context.lineTo(point.x * rect.width, point.y * rect.height)
  context.stroke()
  context.restore()
}

function endStroke(event) {
  if (!drawing || (event?.pointerId != null && event.pointerId !== activePointerId)) return
  drawing = false
  activePointerId = null
  const points = limitStrokePoints(activePoints)
  activePoints = []
  const stroke = {
    points,
    color: tool.value === 'eraser' ? '#ffffff' : selectedColor.value,
    width: tool.value === 'eraser' ? 18 : 4,
    tool: tool.value
  }
  if (!socketClient?.send(buildDrawMessage(stroke))) redrawCanvas()
}

function isRoundSaved(id) {
  return id != null && savedRoundIds.value.has(String(id))
}

async function saveSnapshot(roundId) {
  if (roundId == null || savingSnapshot.value || isRoundSaved(roundId)) return
  const canvas = canvasRef.value
  if (!canvas) return
  savingSnapshot.value = true
  try {
    const preservedArtwork = pendingCompletedArtworks.value.find(item => String(item.roundId) === String(roundId))
    const blob = preservedArtwork
      ? dataUrlToBlob(preservedArtwork.imageDataUrl)
      : await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('画作生成失败，请再试一次。')
    const file = new File([blob], `draw-guess-${room.value.id}-${roundId}.png`, { type: 'image/png' })
    await uploadDrawGuessSnapshot(room.value.id, roundId, file)
    savedRoundIds.value = new Set([...savedRoundIds.value, String(roundId)])
    pendingCompletedArtworks.value = pendingCompletedArtworks.value.filter(item => String(item.roundId) !== String(roundId))
    if (room.value.privateRoom) {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    }
    ElMessage.success(savedDrawingMessage(room.value.privateRoom))
  } catch (error) {
    ElMessage.error(error.message || '作品保存失败。')
  } finally {
    savingSnapshot.value = false
  }
}

async function copyRoomCode() {
  try {
    await navigator.clipboard.writeText(room.value.roomCode)
    ElMessage.success('房间码已复制，分享给同学吧。')
  } catch {
    ElMessage.info(`房间码：${room.value.roomCode}`)
  }
}

async function leaveRoom() {
  const id = room.value?.id || roomId.value
  socketClient?.close()
  socketClient = null
  if (room.value && room.value.status !== 'PLAYING') {
    try { await leaveDrawGuessRoom(id) } catch { /* 已关闭的等待房不需要额外清理 */ }
  }
  router.push('/draw-guess')
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(date)
}

function attachResizeObserver() {
  if (!canvasRef.value) return
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver?.disconnect()
    resizeObserver = new ResizeObserver(redrawCanvas)
    resizeObserver.observe(canvasRef.value.parentElement)
    return
  }
  if (!resizeHandler) {
    resizeHandler = redrawCanvas
    window.addEventListener('resize', resizeHandler)
  }
}

watch(roomId, (id) => { if (id) loadRoom() }, { immediate: true })
watch(() => messages.value.length, scrollMessagesToEnd)

onBeforeUnmount(() => {
  ++currentLoad
  socketClient?.close()
  resizeObserver?.disconnect()
  if (resizeHandler) window.removeEventListener('resize', resizeHandler)
})
</script>

<style scoped>
.draw-room-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.room-page-head, .connection-state, .room-error, .completed-artwork-actions, .room-status-bar,
.drawer-prompt, .timer, .board-toolbar, .drawing-tools, .color-tools, .board-footer,
.panel-heading, .online-count, .player-row, .player-details, .chat-message, .message-body header,
.composer-modes, .composer-form, .room-footer { display: flex; align-items: center; gap: 10px; }
button, .text-action {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  padding: 0 14px; min-height: var(--ui-touch); font: inherit; font-size: var(--fs-sm);
  font-weight: 600; border: none; border-radius: var(--r-pill); background: none;
  color: var(--ink-2); cursor: pointer; white-space: nowrap;
}
button:not(:disabled):hover { color: var(--brand); background: var(--brand-soft); }
button:disabled { opacity: .52; cursor: not-allowed; }
button .el-icon { font-size: 17px; }
.room-page-head { gap: 20px; }
.back-link { padding: 0; color: var(--ink-3); font-weight: 500; }
.back-link:not(:disabled):hover, .board-footer button:not(:disabled):hover { background: none; }
.room-head-title { min-width: 0; }
.room-head-title h1 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.connection-state, .online-count { flex: none; gap: 7px; font-size: var(--fs-xs); color: var(--ink-3); margin-left: auto; }
.connection-state i, .online-count i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.state-connected, .online-count { color: var(--brand); }
.state-error, .room-error, .text-action { color: var(--error); }
.room-loading, .room-error, .turn-notice, .completed-artwork-actions {
  padding: 10px 18px; border-radius: var(--r-md); font-size: var(--fs-sm); overflow-wrap: anywhere;
}
.room-loading { padding: 70px 18px; color: var(--ink-3); text-align: center; }
.room-error { background: var(--error-soft); justify-content: space-between; }
.turn-notice { background: var(--gold-soft); color: var(--gold-strong); font-weight: 620; }
.completed-artwork-actions { flex-wrap: wrap; background: var(--brand-soft); color: var(--brand); }
.notice-save { padding: 0 10px; color: var(--brand); text-decoration: underline; text-underline-offset: 4px; }
.room-layout { display: grid; grid-template-columns: minmax(0, 1fr) clamp(315px, 28%, 360px); align-items: start; gap: 22px; }
.board-panel, .players-panel, .chat-panel {
  min-width: 0; border: 1px solid var(--line); border-radius: var(--r-lg);
  background: var(--surface); overflow: hidden;
}
.room-status-bar, .board-toolbar, .panel-heading, .board-footer, .room-footer { justify-content: space-between; }
.room-status-bar { padding: 15px 20px; border-bottom: 1px solid var(--line); }
.drawer-prompt { min-width: 0; gap: 13px; }
.prompt-marker { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 50%; background: var(--brand-soft); color: var(--brand); font-size: 23px; }
.round-status { min-width: 0; }
.round-status b { display: block; font-size: 17px; overflow-wrap: anywhere; }
.round-status strong { margin-left: 4px; color: var(--brand); font-size: 19px; }
.round-status small { display: block; font-size: var(--fs-xs); color: var(--ink-3); }
.timer { flex: none; padding: 6px 14px; gap: 5px; border-radius: var(--r-pill); color: var(--gold-strong); background: var(--gold-soft); font-size: var(--fs-xs); }
.timer .el-icon { font-size: 20px; }
.timer b { font: 750 24px/1.35 var(--font-display); font-variant-numeric: tabular-nums; }
.timer.urgent { background: var(--error-soft); color: var(--error); }
.room-invite { background: var(--brand-soft); color: var(--brand); font-size: var(--fs-xs); font-weight: 500; }
.room-invite b { font: bold 17px var(--font-mono); letter-spacing: .06em; margin-inline: 4px; }
.board-toolbar { flex-wrap: wrap; gap: 2px; padding: 7px 12px; border-bottom: 1px solid var(--line); }
.drawing-tools { flex-wrap: wrap; gap: 2px; }
.color-tools { gap: 0; }
.color-swatch { padding: 0; width: var(--ui-touch); }
.color-swatch::before { content: ''; width: 26px; height: 26px; background: var(--swatch); border: 2px solid var(--surface); border-radius: 50%; }
.color-swatch.selected::before { outline: 2px solid var(--brand); outline-offset: 2px; }
.tool-button { min-width: var(--ui-touch); padding: 0 10px; }
.tool-button.selected, .save-button { color: var(--brand); background: var(--brand-soft); }
.save-button { margin-left: auto; }
.clear-tool:not(:disabled):hover, .leave-button:not(:disabled):hover { background: var(--error-soft); color: var(--error); }
.canvas-frame {
  position: relative; background: radial-gradient(#d9ddd7 .8px, transparent 1px) 0 0 / 18px 18px, #fffefa;
}
/* The drawing surface stays light so the shared palette remains readable. */
:global(:root[data-theme="dark"] .draw-room-page .canvas-frame) { background-color: #e8eee6; }
:global(:root[data-theme="dark"] .draw-room-page .color-swatch::before) { border-color: var(--line-strong); }
.draw-canvas { display: block; width: 100%; height: 380px; }
.draw-canvas:focus-visible { outline-offset: -3px; }
.canvas-frame:not(.canvas-locked) .draw-canvas { touch-action: none; cursor: crosshair; }
.canvas-empty-hint {
  position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center;
  align-items: center; gap: 6px; padding: 12px; text-align: center; color: #1b2822;
}
.canvas-empty-hint img { width: min(62%, 248px); margin-bottom: 5px; }
.canvas-empty-hint b { font-size: var(--fs-h3); }
.canvas-empty-hint small { color: #526459; font-size: var(--fs-sm); }
.start-button, .composer-form button { background: var(--brand); color: var(--brand-ink); }
.start-button { margin-top: 12px; padding-inline: 24px; }
.start-button:not(:disabled):hover, .composer-form button:not(:disabled):hover { background: var(--brand-strong); color: var(--brand-ink); }
.board-footer, .room-footer, .chat-count, .message-body header { color: var(--ink-3); font-size: var(--fs-xs); }
.board-footer { padding: 3px 18px; min-height: 48px; border-top: 1px solid var(--line); flex-wrap: wrap; gap: 0 8px; }
.board-footer button { padding-inline: 0; font-size: inherit; }
.side-panel { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.players-panel, .chat-panel { padding: 16px 18px; }
.panel-heading h2 { font-size: 17px; }
.panel-heading h2 small, .player-score small { color: var(--ink-3); font: 500 var(--fs-xs) var(--font-sans); }
.player-list { margin-top: 8px; max-height: 216px; overflow: auto; }
.player-row { min-height: 50px; gap: 9px; }
.player-row + .player-row { border-top: 1px solid var(--line); }
.rank-number { text-align: center; flex: none; width: 20px; font-size: var(--fs-xs); color: var(--ink-3); }
.rank-number.winner { color: var(--gold-strong); background: var(--gold-soft); border-radius: 50%; font-weight: 700; }
.player-details { min-width: 0; flex: 1; gap: 5px; font-size: var(--fs-sm); }
.player-details b, .message-body header b { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 600; }
.player-details span { flex: none; border-radius: 5px; padding-inline: 4px; color: var(--brand); background: var(--brand-soft); font-size: var(--fs-cap); }
.player-details .away { color: var(--ink-3); background: var(--surface-2); }
.player-details .el-icon { flex: none; color: var(--gold-strong); font-size: 17px; }
.player-score { flex: none; color: var(--brand); }
.chat-panel { display: flex; flex-direction: column; }
.message-list { min-height: 140px; max-height: 212px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding-block: 12px; }
.chat-empty { margin: auto; text-align: center; font-size: var(--fs-sm); color: var(--ink-3); }
.chat-message { align-items: start; }
.message-body { flex: 1; min-width: 0; }
.message-body time { flex: none; font-size: var(--fs-cap); }
.message-body p { white-space: pre-wrap; overflow-wrap: anywhere; font-size: var(--fs-sm); }
.mine .message-body b { color: var(--brand); }
.correct .message-body p { padding: 2px 6px; display: inline-block; border-radius: 6px; color: var(--brand); background: var(--brand-soft); }
.chat-composer { border-top: 1px solid var(--line); }
.composer-modes { gap: 12px; margin-bottom: 4px; }
.composer-modes button { position: relative; padding: 0; min-width: var(--ui-touch); color: var(--ink-3); }
.composer-modes button.active { color: var(--brand); }
.composer-modes button.active::after { content: ''; position: absolute; bottom: 3px; background: currentColor; width: 27px; height: 5px; clip-path: var(--campus-scribble); }
.composer-form { gap: 7px; }
.composer-form input { min-width: 0; flex: 1; min-height: var(--ui-touch); border: 1px solid var(--line-strong); border-radius: var(--r-pill); font: inherit; background: var(--surface); color: var(--ink); padding-inline: 14px; }
.composer-help { margin-top: 7px; color: var(--ink-3); font-size: var(--fs-cap); }
.room-footer { margin-top: -6px; }
.leave-button { color: var(--error); padding-inline: 10px; }
@media (max-width: 1100px) {
  .room-layout { gap: 14px; }
  .board-toolbar { display: grid; grid-template-columns: auto auto auto 1fr; }
  .drawing-tools { display: contents; }
  .color-tools { grid-column: 1 / -1; }
}
@media (max-width: 860px) {
  .room-layout { grid-template-columns: minmax(0, 1fr); }
  .side-panel:not(.finished) .chat-panel { order: -1; }
  .room-page-head { flex-wrap: wrap; gap: 5px 12px; }
  .room-head-title { order: 2; flex-basis: 100%; }
  .draw-room-page { gap: 12px; }
  .room-status-bar { padding: 12px 15px; }
  .message-list { min-height: 68px; max-height: 150px; }
}
@media (max-width: 760px) {
  .draw-canvas { height: 360px; }
}
@media (max-width: 480px) {
  .draw-canvas { height: 300px; }
  .prompt-marker { display: none; }
  .board-toolbar { padding: 4px 8px; gap: 0; }
  .color-tools { justify-content: space-around; }
  .tool-button, .save-button { padding-inline: 7px; font-size: var(--fs-xs); }
  .room-invite { padding-inline: 10px; }
  .room-invite b { font-size: 15px; margin-inline: 2px; }
  .board-footer { padding: 5px 12px; font-size: var(--fs-cap); }
  .players-panel, .chat-panel { padding: 12px; }
  .round-status b { font-size: 16px; }
}
</style>
