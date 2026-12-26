// Only switch to the archive when the entire current feed is empty.
// A narrow filter with no matches should keep the selected scope.
export async function homeActivities(list, { categories, scope, includeFavorites }) {
  const fetchPage = (category, scope) => list({ category, scope, pageNum: 1, pageSize: 3, includeFavorites })
  const pages = await Promise.all((categories.length ? categories : [undefined]).map(c => fetchPage(c, scope)))
  const items = pages.flatMap(page => page.list || [])
  if (scope === 'current' && !categories.length && !items.length) {
    const archive = await fetchPage(undefined, 'past')
    if (archive.list?.length) return { scope: 'past', items: archive.list.slice(0, 3) }
  }
  if (pages.length > 1) items.sort((a, b) => Number(b.id) - Number(a.id))
  return { scope, items: items.slice(0, 3) }
}
