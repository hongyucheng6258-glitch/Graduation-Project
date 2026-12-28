// Uploaded portraits always take priority. Stable defaults do not require network lookups.
export function campusAvatar(src, name = '') {
  if (src) return src
  let hash = 0
  for (const ch of String(name || '')) hash = (hash * 31 + ch.codePointAt(0)) >>> 0
  return `/images/campus/avatar-${hash % 8}.svg`
}
