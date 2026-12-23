import request from './request'

/** 用户与上传 API */
export function getUserInfo() {
  return request.get('/user/info')
}

export function updateProfile(data) {
  return request.put('/user/profile', data)
}

export function updatePassword(data) {
  return request.put('/user/password', data)
}

/** 图片上传（FormData） */
export function picturePreview(id) {
  return request.get(`/upload/picture/${id}`, { silent: true })
}

export function uploadImage(file, reference = false) {
  const form = new FormData()
  form.append('file', file)
  return request.post('/upload/image', form, {
    params: reference ? { reference: true } : undefined,
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

/** 文件上传（PDF） */
export function uploadFile(file) {
  const form = new FormData()
  form.append('file', file)
  return request.post('/upload/file', form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

/* ---------- 他人主页（公开只读） ---------- */
export function userProfile(id, config) {
  return request.get(`/user/profile/${id}`, config)
}

export function userIdles(id) {
  return request.get(`/user/${id}/idles`)
}

export function userPosts(id) {
  return request.get(`/user/${id}/posts`)
}

export function userActivities(id) {
  return request.get(`/user/${id}/activities`)
}

export function userLostfounds(id) {
  return request.get(`/user/${id}/lostfounds`)
}

export function userReviews(id) {
  return request.get(`/user/${id}/reviews`)
}
