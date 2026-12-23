export const MAX_IMAGE_BYTES = 3 * 1024 * 1024

// Base64 takes four bytes per three input bytes. Reserve space for headers and JSON.
export function imageLimitMessage(file, urls, limit) {
  if (file.size > MAX_IMAGE_BYTES) return '单张图片不能超过 3 MB'
  if (limit === 1) return ''
  if (urls.length >= limit) return `最多可上传 ${limit} 张图片`
  const remaining = limit * (4 * Math.ceil(MAX_IMAGE_BYTES / 3) + 128)
    - new TextEncoder().encode(JSON.stringify(urls)).length
  if (4 * Math.ceil(file.size / 3) + 64 > remaining) return '图片总量过大，请压缩后再提交'
  return ''
}
