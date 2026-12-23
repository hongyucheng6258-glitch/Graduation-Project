import request from './request'

/** 内容审核 API（D2） */
export function auditList(params) {
  return request.get('/audit/pending', { params })
}

export function auditAll(params) {
  return request.get('/audit/all', { params })
}

export function auditRecordDetail(type, id) {
  return request.get(`/audit/${type}/${encodeURIComponent(id)}`)
}

export function auditPass(type, id, pendingOnly = false) {
  return request.put(`/audit/${type}/${id}/pass`, null, { params: { pendingOnly } })
}

export function auditReject(type, id, reason, pendingOnly = false) {
  return request.put(`/audit/${type}/${id}/reject`, { reason }, { params: { pendingOnly } })
}

export function auditPicture(id) {
  return request.get(`/audit/picture/${id}`, { silent: true })
}
