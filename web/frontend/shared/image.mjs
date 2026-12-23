/**
 * 图片字段解析共享逻辑（学生端 / 管理端共用）。
 * 兼容：imageList 数组 / images 的 JSON 数组字符串 / 单 URL / 逗号分隔字符串 / data URI / blob URL。
 */
function isValidImage(value) {
  if (typeof value !== 'string') return false
  const url = value.trim()
  return /^(https?:\/\/|\/|data:image\/|blob:)/i.test(url)
}

function cleanImages(values) {
  return values
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(isValidImage)
}

function parseImageValue(value) {
  if (Array.isArray(value)) return cleanImages(value)
  if (typeof value !== 'string' || !value.trim()) return []

  const text = value.trim()
  if (/^data:/i.test(text)) return cleanImages([text])
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) return cleanImages(parsed)
    if (typeof parsed === 'string') return cleanImages([parsed])
  } catch (e) {
    // 非 JSON 字符串继续按普通 URL / 逗号分隔处理
  }

  return cleanImages(text.split(','))
}

/**
 * 将站内相对路径图片（如 /images/a.jpg）解析为当前应用 base 下的完整路径。
 * 管理端 base 为 /admin/，数据库返回的 /images/... 若不补前缀将 404。
 * 上传图片走站点根路径的 /api/assets/，静态图片使用当前应用的 base。
 * 学生端 base 为 / 时原样返回，不改变任何地址。
 */
export function resolveAssetUrl(url, base = import.meta.env?.BASE_URL || '/') {
  if (typeof url !== 'string') return url
  const value = url.trim()
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/api/')) return value
  if (!base.endsWith('/')) base += '/'
  if (value.startsWith(base)) return value
  return base + value.replace(/^\//, '')
}

export function normalizeImages(item) {
  if (!item || typeof item !== 'object') return []
  const imageList = parseImageValue(item.imageList)
  const list = imageList.length ? imageList : parseImageValue(item.images)
  return list.map((url) => resolveAssetUrl(url))
}

export function firstValidImage(item) {
  return normalizeImages(item)[0] || ''
}

export function pictureId(url) {
  return /^\/api\/media\/picture\/([1-9]\d*)\/0$/.exec(url)?.[1]
}
