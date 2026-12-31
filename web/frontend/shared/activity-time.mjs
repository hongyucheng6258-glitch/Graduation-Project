const MAX_TIMEOUT = 2147483647

// LocalDateTime in campus responses is Beijing time, regardless of the browser's time zone.
export function nextTransition(rows, now = Date.now()) {
  let next = Infinity
  for (const row of rows) {
    for (const value of [row?.signupDeadline, row?.startTime, row?.endTime]) {
      if (!value) continue
      const iso = String(value).replace(' ', 'T')
      const at = Date.parse(/^\d{4}-\d\d-\d\dT[\d:.]+$/.test(iso) ? iso + '+08:00' : iso)
      if (at > now) next = Math.min(next, at)
    }
  }
  return Number.isFinite(next) ? next - now : null
}

// Re-query the server at the next boundary instead of predicting capacity or approval locally.
export function scheduleTransition(rows, refresh) {
  const delay = nextTransition(rows)
  if (delay === null) return () => {}
  const timer = setTimeout(refresh, Math.min(MAX_TIMEOUT, delay + 700))
  return () => clearTimeout(timer)
}
