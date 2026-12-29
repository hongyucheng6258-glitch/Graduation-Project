// Time is compressed for walking tours. Lighting, airborne precipitation,
// saturated surfaces and snow on the ground respond on different timescales.
export const weatherTypes = {
  clear: { name: '晴天', cloud: 0, mist: 0 },
  cloudy: { name: '多云', cloud: 0.5, mist: 0.055 },
  overcast: { name: '阴天', cloud: 0.95, mist: 0.14 },
  rain: { name: '小雨', cloud: 0.988, mist: 0.35, rain: 1, wet: 0.95, water: 0.65 },
  downpour: { name: '大雨', cloud: 1, mist: 0.52, rain: 1, wet: 1, water: 1, storm: 1 },
  after: { name: '雨后初晴', cloud: 0.19, mist: 0.048, wet: 0.89, water: 0.74, rainbow: 1 },
  fog: { name: '晨雾', cloud: 0.66, mist: 1, wet: 0.24 },
  snow: { name: '小雪', cloud: 0.86, mist: 0.19, snow: 0.54, pack: 0.49, wet: 0.26 },
  heavySnow: { name: '大雪', cloud: 1, mist: 0.35, snow: 1, pack: 1, wet: 0.37 },
}

// Describe the actual simulated surface, including residual water after
// the user has picked a different weather preset.
export function surfaceLabel(u, preset) {
  const { y: pack, z: water } = u.climateSurface.value
  const wet = u.climateWeather.value.z
  if (pack > 0.06) {
    if (pack > (preset.pack ?? 0) + 0.03) return '积雪融化中'
    if (pack < (preset.pack ?? 0) - 0.08) return '正在积雪'
    return pack > 0.6 ? '积雪较厚' : '薄层积雪'
  }
  if (water > 0.39)
    return water > (preset.water ?? 0) + 0.05 ? '积水消退中' : water > 0.84 ? '多处积水' : '局部积水'
  if (wet > 0.065) return wet > (preset.wet ?? 0) + 0.05 ? '路面渐干' : '路面湿润'
  return '路面干燥'
}

function toward(value, target, dt, rate) {
  const result = target + (value - target) * Math.exp(-dt * rate)
  return Math.abs(result - target) < 0.001 ? target : result
}

export function advanceWeather(u, preset, dt, snap = false) {
  const sky = u.climateWeather.value
  const layer = u.climateSurface.value
  const { cloud, mist, rain = 0, wet = 0, water = 0, snow = 0, pack = 0, storm = 0, rainbow = 0 } = preset
  if (snap) {
    sky.set(cloud, rain, wet, mist)
    layer.set(snow, pack, water, storm)
    u.climateRainbow.value = rainbow
    return
  }
  sky.x = toward(sky.x, cloud, dt, 2.15)
  sky.y = toward(sky.y, rain, dt, 2.55)
  sky.w = toward(sky.w, mist, dt, 1.8)
  u.climateRainbow.value = toward(u.climateRainbow.value, rainbow, dt, 1.9)
  layer.w = toward(layer.w, storm, dt, 2.15)
  layer.x = toward(layer.x, snow, dt, 2.1)
  // Melting snow leaves a wet film and small puddles. Rain accelerates thaw.
  const thaw = Math.max(0, layer.y - pack)
  layer.y = toward(layer.y, pack, dt, thaw ? 0.46 + rain * 0.64 : 0.56)
  const waterTarget = Math.max(water, thaw * 0.49)
  layer.z = toward(layer.z, waterTarget, dt, waterTarget > layer.z ? 0.93 : 0.39 + snow * 0.46)
  const wetTarget = Math.max(wet, thaw * 0.96, layer.z)
  sky.z = toward(sky.z, wetTarget, dt, wetTarget > sky.z ? 1.72 : 0.32)
}
