import { places, searchPlaces, placeById } from '../features/xmut/places.mjs'

// Longest match wins ("综合体育馆" before "体育馆"). Generic terms such as "湖边" are ambiguous.
const words = places.flatMap(p => [p.name, ...p.aliases].map(name => ({ name, p })))
  .filter(({ name }) => /[\u3400-\u9fff]/.test(name) && name.length >= 3)
  .sort((a,b) => b.name.length - a.name.length)
export function resolvePlace(value) {
  const q = String(value || '').normalize('NFKC').trim()
  if (!q) return null
  if (placeById(q)) return placeById(q)
  const exact = places.find(p => p.name === q || p.aliases.includes(q))
  if (exact) return exact
  const hits = words.filter(({name}) => q.includes(name))
  if (!hits.length) return null
  const first = hits[0]
  if (hits.some(({name,p}) => p !== first.p && !first.name.includes(name))) return null
  return first.p
}
export function lookupPlaces(query) {
  const result = searchPlaces(query)
  if (result.length) return result
  const point = resolvePlace(query)
  return point ? [point] : []
}
export function mapRoute(p) {
  return { path: '/campus-3d', query: { place: p.id } }
}
