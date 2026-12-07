import { getChatWsTicket } from '../api/chat'
import { buildWsUrl, createRequestId, parseChatEvent, reconnectDelay } from './chatSocketCore.mjs'

export class ChatSocket {
  constructor({ onEvent, onState }) {
    this.onEvent = onEvent
    this.onState = onState
    this.socket = null
    this.heartbeat = null
    this.reconnectTimer = null
    this.attempt = 0
    this.closedByUser = false
    this.generation = 0
    this.connecting = false
    this.suspended = false
    // 页面进出 BFCache 时浏览器会强杀 WebSocket 并打一条 Connection failed，
    // 这里主动挂起/恢复，避免控制台噪音和无谓的重连风暴
    this.onPageHide = () => this.suspend()
    this.onPageShow = (event) => { if (event?.persisted) this.resume() }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pagehide', this.onPageHide)
      window.addEventListener('pageshow', this.onPageShow)
    }
  }

  get connected() {
    return this.socket?.readyState === WebSocket.OPEN
  }

  async connect() {
    if (this.connecting || this.connected || this.socket?.readyState === WebSocket.CONNECTING) return
    clearTimeout(this.reconnectTimer)
    this.closedByUser = false
    this.connecting = true
    const generation = ++this.generation
    const isCurrent = () => !this.closedByUser && generation === this.generation
    this.onState?.('connecting')
    try {
      const { ticket } = await getChatWsTicket()
      if (!isCurrent()) return
      const socket = new WebSocket(buildWsUrl(ticket))
      this.socket = socket
      socket.onopen = () => {
        if (!isCurrent()) return
        this.attempt = 0
        this.onState?.('connected')
        this.startHeartbeat()
      }
      socket.onmessage = ({ data }) => {
        if (!isCurrent()) return
        const event = parseChatEvent(data)
        if (event) this.onEvent?.(event)
      }
      socket.onerror = () => { if (isCurrent()) this.onState?.('error') }
      socket.onclose = () => {
        if (!isCurrent()) return
        this.stopHeartbeat()
        this.socket = null
        this.onState?.('disconnected')
        if (!this.closedByUser) this.scheduleReconnect()
      }
    } catch {
      if (!isCurrent()) return
      this.onState?.('disconnected')
      this.scheduleReconnect()
    } finally {
      if (generation === this.generation) this.connecting = false
    }
  }

  scheduleReconnect() {
    if (this.closedByUser) return
    clearTimeout(this.reconnectTimer)
    const generation = this.generation
    const delay = reconnectDelay(this.attempt++)
    this.reconnectTimer = setTimeout(() => {
      if (!this.closedByUser && generation === this.generation) this.connect()
    }, delay)
  }

  startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeat = setInterval(() => this.send({ type: 'ping' }), 25000)
  }

  stopHeartbeat() {
    clearInterval(this.heartbeat)
    this.heartbeat = null
  }

  send(payload) {
    if (!this.connected) return false
    this.socket.send(JSON.stringify(payload))
    return true
  }

  sendMessage(payload) {
    const requestId = createRequestId('send')
    return { requestId, sent: this.send({ type: 'chat.send', requestId, ...payload }) }
  }

  markRead(conversationId, lastReadMessageId) {
    return this.send({ type: 'chat.read', requestId: createRequestId('read'), conversationId, lastReadMessageId })
  }

  // 进入 BFCache：静默断开，不触发断线重连，也不把状态改成 disconnected
  suspend() {
    if (this.closedByUser) return
    this.suspended = true
    this.generation++
    this.connecting = false
    clearTimeout(this.reconnectTimer)
    this.stopHeartbeat()
    if (this.socket) {
      this.socket.onclose = null
      this.socket.onmessage = null
      this.socket.close()
      this.socket = null
    }
  }

  // 从 BFCache 恢复：socket 已失效，重新取 ticket 建连
  resume() {
    if (!this.suspended || this.closedByUser) return
    this.suspended = false
    this.connect()
  }

  close() {
    this.closedByUser = true
    this.suspended = false
    this.generation++
    this.connecting = false
    clearTimeout(this.reconnectTimer)
    this.stopHeartbeat()
    this.socket?.close()
    this.socket = null
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('pagehide', this.onPageHide)
      window.removeEventListener('pageshow', this.onPageShow)
    }
  }
}
