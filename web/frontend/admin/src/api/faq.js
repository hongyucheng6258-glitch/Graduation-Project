import request from './request'

/** 校园向导 FAQ 管理 API */
export function listFaqs(params) {
  return request.get('/ai/agent/faqs', { params })
}

export function createFaq(data) {
  return request.post('/ai/agent/faqs', data)
}

export function updateFaq(id, data) {
  return request.put(`/ai/agent/faqs/${id}`, data)
}

export function deleteFaq(id) {
  return request.delete(`/ai/agent/faqs/${id}`)
}

export function setFaqEnabled(id, enabled) {
  return request.patch(`/ai/agent/faqs/${id}/status`, { enabled })
}

export function reindexFaq(id) {
  return request.post(`/ai/agent/faqs/${id}/reindex`)
}

export function reindexAllFaqs() {
  return request.post('/ai/agent/faqs/reindex-all')
}
