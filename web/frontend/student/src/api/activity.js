import request from './request'

/** 活动组队 API */
export function publishActivity(data) {
  return request.post('/activity', data)
}

export function updateActivity(id, data) {
  return request.put(`/activity/${id}`, data)
}

export function listActivity(params) {
  return request.get('/activity/list', { params })
}

export function activityDetail(id, config) {
  return request.get(`/activity/${id}`, config)
}

export function signupActivity(id, data) {
  return request.post(`/activity/${id}/signup`, data)
}

export function cancelActivitySignup(id) {
  return request.delete(`/activity/${id}/signup`)
}

export function activityMembers(id, params) {
  return request.get(`/activity/${id}/members`, { params })
}

export function handleMember(id, approve) {
  return request.put(`/activity/member/${id}/handle`, { approve })
}

export function signinQrcode(id) {
  return request.get(`/activity/${id}/signin-qrcode`)
}

export function signinActivity(activityId, token) {
  return request.post('/activity/signin', { activityId, token })
}

export function myActivities(params, config = {}) {
  return request.get('/activity/my', { ...config, params })
}

export function mySignups(params, config = {}) {
  return request.get('/activity/my/signup', { ...config, params })
}

export function myActivitySchedule() {
  return request.get('/activity/my/schedule', { silent: true, skipMaintenanceRedirect: true })
}

export function signupConflicts(id, signal) {
  return request.get(`/activity/${id}/signup-conflicts`, { signal, silent: true, skipMaintenanceRedirect: true, timeout: 5000 })
}

/** 活动 AI 智能推荐 */
export function recommendActivity() {
  return request.post('/activity/recommend', {}, { silent: true, timeout: 120000 })
}

export function activityWaitlist(id) {
  return request.get(`/activity/${id}/waitlist`, { silent: true, skipMaintenanceRedirect: true })
}

export function myActivityWaitlist() {
  return request.get('/activity/my/waitlist', { silent: true, skipMaintenanceRedirect: true })
}

export function joinActivityWaitlist(id) {
  return request.post(`/activity/${id}/waitlist`)
}

export function leaveActivityWaitlist(id, entryId) {
  return request.delete(`/activity/${id}/waitlist/${entryId}`)
}

export function acceptActivityWaitlist(id, entryId, data) {
  return request.post(`/activity/${id}/waitlist/${entryId}/accept`, data)
}
