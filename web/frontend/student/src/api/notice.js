import request from './request'

/** 公告与首页聚合 API */
export function listNotice(params, config = {}) {
  return request.get('/notice/list', { ...config, params })
}

export function noticeDetail(id, config) {
  return request.get(`/notice/${id}`, config)
}

export function homeAggregate(params) {
  return request.get('/home/aggregate', { params })
}
