import { computed, ref } from 'vue'
import * as api from '../../api/ai'

// Each view owns one polling chain. Switching documents invalidates any late responses.
export function usePdfSession({ capabilities, currentSession, sessions, messages, beginUpload }) {
  const pdfUploading = ref(false)
  const pdfDoc = ref(null)
  const pdfIndex = ref(null)
  let generation = 0
  let timer
  const pdfIndexLabel = computed(() => {
    const doc = pdfDoc.value
    const index = pdfIndex.value
    if (index?.state === 'PAUSED') return index.error
    if (doc?.status === 2) return doc.error || '解析失败，请重新上传文本型 PDF'
    if (doc?.status === 0) return doc.state === 'RUNNING' ? '正在解析' : '等待解析'
    if (!capabilities.value.ragEnabled) return '已解析'
    if (index?.state === 'READY') return '可问答'
    if (index?.state === 'FAILED') return index.error || '索引失败'
    return '正在建立索引'
  })

  function resetPdf() {
    generation++
    clearTimeout(timer)
    pdfUploading.value = false
    pdfDoc.value = null
    pdfIndex.value = null
  }

  function pause(error) {
    pdfIndex.value = { state: 'PAUSED', error: error || '后台仍在处理，可稍后刷新' }
  }

  function schedule(ticket, count, callback) {
    if (ticket !== generation) return
    if (count >= 90) return pause()
    timer = setTimeout(() => {
      if (ticket === generation) callback()
    }, count < 10 ? 1200 : 3000)
  }

  async function pollIndex(request, ticket, count = 0) {
    try {
      const status = await request()
      if (ticket !== generation) return
      pdfIndex.value = status
      if (['READY', 'FAILED'].includes(status.state)) return
      schedule(ticket, count, () => pollIndex(() => api.knowledgeStatus(status.id), ticket, count + 1))
    } catch (error) {
      if (ticket === generation) pdfIndex.value = { state: 'FAILED', error: error.message }
    }
  }

  function startPdfIndex(doc, rebuild = false) {
    if (!capabilities.value.ragEnabled || doc?.status !== 1) return
    pdfIndex.value = null
    pollIndex(() => api.indexPdf(doc.docId, rebuild), ++generation)
  }

  async function track(request, ticket, count = 0) {
    try {
      const doc = await request()
      if (ticket !== generation) return
      pdfDoc.value = doc
      pdfIndex.value = null
      if (doc.status === 1) startPdfIndex(doc)
      if (doc.status === 0) {
        schedule(ticket, count, () => track(() => api.pdfDoc(doc.docId), ticket, count + 1))
      }
    } catch (error) {
      if (ticket === generation) pause(error.message || '暂时无法获取解析状态')
    }
  }

  function restorePdfDoc(id) {
    pdfDoc.value = { docId: id, fileName: 'PDF 文档', status: 0 }
    track(() => api.pdfDoc(id), ++generation)
  }

  function retryParse() {
    const id = pdfDoc.value.docId
    pdfDoc.value = { ...pdfDoc.value, status: 0, state: 'QUEUED' }
    track(() => api.retryPdf(id), ++generation)
  }

  function refreshPdf() {
    track(() => api.pdfDoc(pdfDoc.value.docId), ++generation)
  }

  async function doPdfUpload({ file }) {
    if (pdfUploading.value) return
    beginUpload()
    resetPdf()
    const ticket = generation
    pdfUploading.value = true
    try {
      const doc = await api.pdfUpload(file)
      if (ticket !== generation) return
      const session = await api.createSession({ scene: 'pdf', docId: doc.docId, title: doc.fileName.slice(0, 48) })
      if (ticket !== generation) return
      sessions.value.unshift(session)
      currentSession.value = session
      messages.value = []
      pdfUploading.value = false
      track(() => doc, ticket)
    } catch (error) {
      if (ticket === generation) ElMessage.error(error.message || 'PDF 上传或绑定失败')
    } finally {
      if (ticket === generation) pdfUploading.value = false
    }
  }

  return { pdfUploading, pdfDoc, pdfIndex, pdfIndexLabel, resetPdf, restorePdfDoc,
    startPdfIndex, retryParse, refreshPdf, doPdfUpload }
}
