export function frameStats(times) {
  if (times.length < 2) return null
  const elapsed = times.at(-1)-times[0]
  if (!(elapsed > 0)) return null
  const gaps = times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
  const round = v => Math.round(v*10)/10
  return {
    seconds:round(elapsed/1000),frames:gaps.length,fps:round(gaps.length*1000/elapsed),
    p95Ms:round(gaps[Math.ceil(gaps.length*.95)-1]),worstMs:round(gaps.at(-1)),
    over50ms:gaps.filter(t=>t>50).length
  }
}
