import * as T from 'three'

export function buildLibraryFront(art, box, p, facade, wood, detailBox) {
  const w = p.width,
    h = p.floors * 3.6 + 1.9
  const frame = art.mat(0x2b3031, { roughness: 0.37, metalness: 0.48 })
  const bronze = art.mat(0x76543b, { roughness: 0.32, metalness: 0.35 })
  const inner = art.mat(0x362e26, { roughness: 0.88 })
  const light = art.mat(0xffdf9b, { emissive: 0xffba55, emissiveIntensity: 2.4 })
  const glass = art.glass(0.39, 0.87),
    upper = art.glass(0.81, 0.93)
  // The inset shelves sit behind several layers of glass. Bake the spines
  // into a shelf atlas instead of submitting thousands of nearly invisible boxes.
  const bookMap = art.paint(512, 256, (ctx, w, h) => {
    const colours = ['#865942', '#425153', '#bf995d', '#655a49', '#574637', '#53635e']
    for (let row = 0; row < 4; row++) {
      const edge = ((row + 1) * h) / 4
      for (let i = 0; i < 31; i++) {
        const x = (i * w) / 31
        const height = 32 + ((i * 23 + row * 13) % 26)
        ctx.fillStyle = colours[(i * 7 + row * 3) % colours.length]
        ctx.fillRect(x, edge - height, 14, height)
        ctx.fillStyle = '#e3cd9359'
        ctx.fillRect(x + 2, edge - height + 6, 10, 3)
      }
    }
  })
  const shelf = art.mat(0xd2b287, { map: bookMap, alphaTest: 0.36 })
  box(inner, 0, h / 2, 6.03, w - 0.5, h - 0.28, 0.18)
  // Recess the two reading rooms behind the ground-floor posts and glazing.
  const reading = art.mat(0xffe3bf, { map: art.maps.library }, true)
  const readingReverse = art.keep(reading.clone())
  readingReverse.map = art.keep(reading.map.clone())
  readingReverse.map.repeat.x = -1
  const bay = (w - 1.2) / 20
  for (const s of [-1, 1]) {
    const cx = s * (bay * 6)
    box(s < 0 ? reading : readingReverse, cx, 2.59, 6.18, bay * 8, 4.96, 0.055, 0, false)
    for (let i = 0; i < 4; i++) {
      const x = s * (i + 1.5) * bay * 2
      box(wood, x, 1.05, 6.84, 2.68, 0.086, 0.56, 0, false)
      for (const dx of [-1.08, 1.08]) {
        box(frame, x + dx, 0.6, 6.84, 0.07, 0.92, 0.43, 0, false)
        detailBox(light, x + dx, 1.44, 6.74, 0.33, 0.13, 0.16, 0, false)
        detailBox(bronze, x + dx, 1.25, 6.74, 0.035, 0.34, 0.035, 0, false)
      }
    }
    for (const k of [2, 6, 10]) {
      const x = s * k * bay
      box(frame, x, 2.59, 7.57, 0.64, 5.17, 0.68)
      detailBox(bronze, x, 2.55, 7.93, 0.064, 5, 0.04, 0, false)
    }
  }

  for (let row = 0; row < p.floors; row++) {
    const bottom = row === 0 ? 0.04 : 5.48 + (row - 1) * 3.35
    const top = row === 0 ? 5.04 : Math.min(bottom + 3.35, h - 0.8)
    const height = top - bottom,
      y = (top + bottom) / 2
    box(inner, 0, top - 0.09, 6.84, w - 0.64, 0.18, 1.5)
    box(frame, 0, top - 0.04, 7.68, w - 0.8, 0.13, 0.19, 0, false)
    box(frame, 0, bottom + 0.07, 7.68, w - 0.8, 0.15, 0.19, 0, false)
    for (let i = -10; i < 10; i++) {
      const x = (i + 0.5) * bay
      if (row || Math.abs(i) >= 2) box(frame, x - bay / 2, y, 7.69, 0.088, height, 0.18, 0, false)
      if (!row && Math.abs(x) < bay * 2) continue
      box(row ? upper : glass, x, y, 7.6, bay - 0.055, height - 0.12, 0.03, 0, false)
      box(frame, x, top - 0.99, 7.68, bay, 0.067, 0.11, 0, false)
      if ((i + row * 2) % 3 !== 1) box(light, x, top - 0.49, 6.64, bay * 0.83, 0.044, 0.089, 0, false)
      if (!row) continue
      if ((i + 2 * row) % 4 === 0 || Math.abs(x) < bay * 1.7) {
        box(wood, x, bottom + 0.88, 6.95, bay - 0.2, 0.087, 0.58, 0, false)
        box(frame, x, bottom + 0.48, 6.95, 0.09, 0.85, 0.36, 0, false)
        continue
      }
      for (let j = 0; j < 5; j++) {
        const sy = bottom + 0.19 + j * 0.414
        box(wood, x, sy, 6.48, bay, 0.054, 0.49, 0, false)
        if (j === 0) detailBox(shelf, x, sy + 0.87, 6.65, bay - 0.1, 1.69, 0.11, 0, false)
      }
    }
  }

  // The occupied entrance level is one metre above the square, flush with the top tread.
  box(inner, 0, 2.51, 6.25, 8.2, 3.06, 0.2, 0, false)
  box(light, 0, 3.86, 6.48, 7.74, 0.054, 0.37, 0, false)
  for (let i = -4; i <= 4; i++) box(bronze, i * 0.86, 2.5, 6.42, 0.044, 2.77, 0.1, 0, false)
  for (let i = -1; i <= 1; i++) box(light, i * 2.36, 3.44, 6.69, 1.97, 0.053, 0.12, 0, false)
  box(art.label('图书馆 · 服务大厅', '#413b31', '#fff0ce'), 0, 2.54, 6.54, 3.87, 0.41, 0.065, 0, false)
  box(bronze, 0, 1.47, 6.78, 3.9, 0.93, 0.46, 0, false)
  box(facade, 0, 1.97, 6.78, 4.02, 0.07, 0.56, 0, false)
  box(frame, 0, 4.47, 8.56, 12.2, 0.72, 1.92)
  box(light, 0, 4.09, 8.77, 10.7, 0.035, 0.083, 0, false)
  box(art.label('图 书 馆', '#222e32', '#fff0cf', 6.83), 0, 4.46, 9.54, 4.3, 0.63, 0.035, 0, false)

  // Pale limestone margins and continuous bent oak sun screens, with a glazed central atrium.
  const coping = art.tiled('stone', 7, 0.13, 0xfff6ea)
  for (const s of [-1, 1]) box(facade, s * (w / 2 - 0.4), h / 2, 7.83, 0.84, h, 0.89)
  box(coping, 0, h - 0.43, 8, w, 0.92, 1.1)
  box(coping, 0, 5.26, 8.1, w, 0.55, 1.36)
  box(bronze, 0, 5.55, 8.26, w - 0.96, 0.06, 0.86)
  const oak = art.tiled('wood', 0.5, 1.5, 0xffe7be)
  oak.map.center.set(0.5, 0.5)
  oak.map.rotation = Math.PI / 2
  oak.color.multiplyScalar(1.83)
  for (let s of [-1, 1])
    for (let i = 0; i < 19; i++) {
      const x = s * (3.42 + i * 0.907)
      const bend = 9.22 + 0.38 * Math.sin(x * 0.26)
      const dz = 0.51,
        rise = 1.08
      const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(dz, rise))
      box(oak, x, (5.55 + bend) / 2, 8.11, 0.219, bend - 5.55, 0.72)
      box(oak, x, bend + rise / 2, 8.11 + dz / 2, 0.219, Math.hypot(dz, rise) + 0.16, 0.67, tilt)
      box(oak, x, (bend + rise + h - 0.81) / 2, 8.11 + dz, 0.219, h - 0.81 - bend - rise, 0.72)
      detailBox(bronze, x, bend - 0.1, 8.1, 0.23, 0.028, 0.75, 0, false)
    }
}
