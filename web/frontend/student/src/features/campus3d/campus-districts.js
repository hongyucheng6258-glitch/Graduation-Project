// Each location has an individual architectural language without changing its business service IDs.
// All shapes, posters and PBR materials are generated locally.
export const DISTRICTS = Object.freeze({
  union: {
    shell: 0xd9a88f,
    trim: 0x9c5339,
    accent: 0xa64d32,
    metal: 0x343b3b,
    frontage: '学生活动中心',
    subtitle: '活动 · 动态 · 创意',
    bay: 4.15,
    programs: ['校园活动', '动态广场', '你画我猜'],
  },
  study: {
    shell: 0xe8e5da,
    trim: 0xc5d0d3,
    accent: 0x405566,
    metal: 0x34464f,
    frontage: '教学楼',
    subtitle: 'AI 学习 · 编程 · 复习',
    bay: 4.3,
    programs: ['AI 答疑', '代码纠错', '错题本'],
  },
  life: {
    shell: 0xe4ddc3,
    trim: 0xc7c6ac,
    accent: 0x376d5b,
    metal: 0x374b47,
    frontage: '生活服务中心',
    subtitle: '闲置互换 · 失物招领',
    bay: 4.0,
    programs: ['闲置互换', '物品登记', '失物招领'],
  },
  office: {
    shell: 0xe5d7be,
    trim: 0xc6b99f,
    accent: 0x4b666c,
    metal: 0x3e4544,
    frontage: '行政楼',
    subtitle: '通知公告 · 校园通信',
    bay: 3.9,
    programs: ['校园公告', '综合服务', '消息中心'],
  },
})

export function districtShell(art, id) {
  const p = DISTRICTS[id]
  return id === 'union' ? art.tiled('brick', 6, 3, 0xf3d9cd) : art.mat(p.shell, { roughness: 0.86 })
}

export function buildDistrictFront(art, p, facade, primary, detail, rearBox = primary.box) {
  const spec = DISTRICTS[p.id],
    { box } = primary,
    dbox = detail.box
  const w = p.width,
    h = p.floors * 3.6 + 1.9
  const frame = art.mat(spec.metal, { roughness: 0.35, metalness: 0.62 })
  const stone = art.mat(spec.trim, { roughness: 0.78 })
  const accent = art.mat(spec.accent, { roughness: 0.52, metalness: 0.12 })
  const glazing = art.glass(0.44)
  const pane = art.glass(1, 0.82)
  const dark = art.mat(0x4b514e, { roughness: 0.83 })
  const warm = art.mat(0xe7cc96, { emissive: 0xffd79a, emissiveIntensity: 0.5, roughness: 0.72 })
  const oak = art.tiled('wood', 2, 1, 0xefcea9)
  const signs = new Map()
  function sign(name, bg = '#324b4a', ink = '#fff3d6') {
    const key = name + bg + ink
    if (!signs.has(key)) signs.set(key, art.label(name, bg, ink))
    return signs.get(key)
  }
  const blind = art.mat(0x9bacad, { roughness: 0.64, metalness: 0.12 })
  const bays = Math.max(5, Math.round((w - 1.4) / spec.bay))
  const bay = (w - 1.1) / bays
  box(dark, 0, 2.62, 6.12, w - 0.7, 4.7, 0.16, 0, false)
  box(stone, 0, 0.43, 6.86, w - 0.7, 0.22, 1.6)
  box(stone, 0, 5.06, 6.9, w - 0.5, 0.31, 1.65)
  box(warm, 0, 4.77, 6.6, w - 1.4, 0.035, 0.09, 0, false)

  for (let n = 0; n < bays; n++) {
    const x = -w / 2 + 0.55 + (n + 0.5) * bay
    const entrance = Math.abs(x) < bay * 0.63
    // Deep window well: recessed real interior, transparent glass at the face, physical sill and jambs.
    if (!entrance) box(glazing, x, 2.65, 7.72, bay - 0.34, 4.1, 0.035, 0, false)
    else if (Math.abs(x) > 1) {
      const span = Math.abs(x) + bay / 2 - 2.69
      box(glazing, Math.sign(x) * (2.56 + span / 2), 2.65, 7.72, span, 4.1, 0.035, 0, false)
    }
    // Remove the opaque backing from the middle of the well.
    // The dark rear wall remains at z=6.12, and the visible interior is in front of it.
    // Rebuild a small perimeter frame rather than a full opaque panel.
    for (const side of [-1, 1]) {
      if (!entrance) box(frame, x + (side * (bay - 0.27)) / 2, 2.65, 7.79, 0.085, 4.23, 0.15, 0, false)
      if (!entrance) box(frame, x + side * bay * 0.24, 2.65, 7.78, 0.065, 4.12, 0.11, 0, false)
    }
    for (const y of [0.59, 4.72]) box(frame, x, y, 7.78, bay - 0.19, 0.09, 0.15, 0, false)
    if (!entrance) box(frame, x, 1.38, 7.78, bay - 0.2, 0.055, 0.1, 0, false)
    if (!entrance) {
      // Kiosk or display counter in the glazed ground floor.
      dbox(oak, x, 0.92, 6.64, bay * 0.82, 1.1, 0.45, 0, false)
      dbox(stone, x, 1.53, 6.7, bay * 0.86, 0.1, 0.62, 0, false)
      const program = spec.programs[(n + spec.programs.length) % spec.programs.length]
      dbox(sign(program), x, 3.13, 6.27, bay * 0.66, 0.5, 0.04, 0, false)
      if (p.id === 'union') {
        // Exhibition plinths and brightly coloured programme posters.
        for (let k = 0; k < 3; k++) {
          const shade = [0xc57c58, 0x63898d, 0xd9bc79][k]
          dbox(shade, x - bay * 0.24 + k * bay * 0.24, 2.24, 6.37, 0.68, 0.96, 0.07, 0, false)
          dbox(stone, x - bay * 0.24 + k * bay * 0.24, 2.44, 6.43, 0.46, 0.045, 0.027, 0, false)
        }
      } else if (p.id === 'study') {
        dbox(frame, x, 1.79, 6.92, 0.62, 0.46, 0.07, 0, false)
        dbox(pane, x, 1.8, 6.97, 0.51, 0.35, 0.02, 0, false)
        dbox(frame, x, 1.52, 6.76, 0.12, 0.18, 0.12, 0, false)
      } else if (p.id === 'life') {
        for (let k = 0; k < 4; k++) {
          const xx = x - bay * 0.27 + k * bay * 0.18
          dbox(k % 2 ? accent : stone, xx, 2.1, 6.3, 0.56, 0.92, 0.19, 0, false)
          dbox(frame, xx + 0.17, 2.1, 6.42, 0.045, 0.17, 0.035, 0, false)
        }
      } else {
        for (let k = 0; k < 4; k++) dbox(blind, x, 2.52 - k * 0.16, 6.32, bay * 0.57, 0.025, 0.025, 0, false)
        dbox(frame, x, 0.91, 6.7, bay * 0.68, 0.12, 0.48, 0, false)
      }
    } else {
      dbox(warm, x, 3.67, 6.52, bay * 0.74, 0.04, 0.28, 0, false)
      dbox(sign('欢迎进入', '#334645', '#f4edda'), x, 2.98, 6.27, bay * 0.73, 0.44, 0.035, 0, false)
    }
  }
  // Thin facade piers divide the daylight wells. Ground shopfront is never a flat picture.
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + 0.55 + i * bay
    if (Math.abs(x) > 2.63) box(facade, x, 2.68, 7.52, 0.36, 4.84, 0.58)
  }
  // Each upper room row is individually modelled with reflecting glass, reveals and shaded sills.
  for (let row = 1; row < p.floors; row++) {
    const y = 3.55 + row * 3.6,
      ht = p.id === 'office' ? 2.46 : 2.85
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + 0.55 + (i + 0.5) * bay
      box(frame, x, y, 7.23, bay - 0.31, ht + 0.22, 0.14, 0, false)
      box(pane, x, y, 7.38, bay - 0.48, ht - 0.02, 0.055, 0, false)
      box(frame, x, y, 7.44, 0.077, ht, 0.13, 0, false)
      box(frame, x, y + ht * 0.21, 7.44, bay - 0.41, 0.069, 0.11, 0, false)
      box(stone, x, y - ht / 2 - 0.12, 7.58, bay - 0.11, 0.16, 0.41)
      box(stone, x, y + ht / 2 + 0.12, 7.63, bay - 0.11, 0.18, 0.48)
      // A few rendered blind ribs catch light only on the near decorative tier.
      if ((row + i) % 3 !== 0)
        for (let j = 0; j < 3; j++)
          dbox(blind, x, y + ht * 0.35 - j * 0.13, 7.45, bay * 0.7, 0.018, 0.027, 0, false)
    }
    for (let i = 0; i <= bays; i++) box(facade, -w / 2 + 0.55 + i * bay, y, 7.5, 0.36, ht + 0.43, 0.42)
    box(stone, 0, y - ht / 2 - 0.34, 7.68, w + 0.1, 0.23, 0.54)
  }
  box(facade, 0, h - 0.36, 7.55, w, 0.72, 0.52)
  // Back and side elevations reuse the same glass and physical trim rather than billboard photos.
  for (let row = 0; row < p.floors; row++) {
    const y = row === 0 ? 2.7 : 3.55 + row * 3.6,
      ht = row === 0 ? 3.55 : 2.55
    for (let n = 0; n < bays; n++) {
      const x = -w / 2 + 0.55 + (n + 0.5) * bay
      rearBox(frame, x, y, -7.49, bay - 0.28, ht + 0.12, 0.12, 0, false)
      rearBox(pane, x, y, -7.57, bay - 0.46, ht - 0.1, 0.04, 0, false)
      rearBox(frame, x, y, -7.61, 0.075, ht, 0.06, 0, false)
    }
    for (const side of [-1, 1]) {
      for (const z of [-5.25, -1.75, 1.75, 5.25]) {
        rearBox(frame, side * (w / 2 + 0.015), y, z, 0.1, ht + 0.15, 3.08, 0, false)
        rearBox(pane, side * (w / 2 + 0.09), y, z, 0.045, ht - 0.05, 2.86, 0, false)
        rearBox(frame, side * (w / 2 + 0.14), y, z, 0.07, ht, 0.082, 0, false)
        rearBox(stone, side * (w / 2 + 0.18), y - ht / 2 - 0.09, z, 0.38, 0.14, 3.27, 0, false)
      }
    }
  }

  if (p.id === 'union') {
    // Warm terracotta art centre, double-height centre surround and copper shade.
    for (const s of [-1, 1]) {
      box(accent, s * 5.25, 5.28, 7.87, 0.6, h - 1.35, 0.66)
      box(accent, s * (w / 2 - 1.04), h * 0.52, 7.92, 1.4, h - 0.5, 0.55)
      for (let j = 0; j < 7; j++)
        dbox(stone, s * (w / 2 - 0.75 - j * 0.19), 7.15, 8.24, 0.035, 2.8, 0.15, 0, false)
    }
    box(accent, 0, h + 0.38, 1.2, w * 0.62, 0.58, 14.4)
    box(stone, 0, 5.14, 8.25, 12.4, 0.36, 1.11)
    box(accent, 0, 4.55, 8.89, 12.4, 0.3, 2.32)
  } else if (p.id === 'study') {
    // The blue vertical circulation spine and white brise-soleil identify the teaching building.
    const spine = art.glass(1, 0.36)
    box(accent, 0, (h + 5) / 2, 7.7, 5.4, h - 5, 0.2)
    for (let row = 1; row < p.floors; row++) {
      const y = 3.55 + row * 3.6
      box(spine, 0, y, 7.83, 4.86, 2.86, 0.05, 0, false)
      box(frame, 0, y, 7.89, 0.09, 2.86, 0.09, 0, false)
      box(stone, 0, y - 1.53, 8.05, 5.45, 0.16, 0.42)
    }
    for (const s of [-1, 1]) {
      box(stone, s * 3.01, (h + 5) / 2, 8.03, 0.46, h - 5, 0.67)
      for (let i = 0; i < 5; i++) {
        const x = s * (6 + i * 3.13)
        box(stone, x, (h + 4.7) / 2, 7.97, 0.19, h - 4.7, 0.84)
      }
    }
    box(accent, 0, h + 0.55, 0, 9.2, 1.1, 13.8)
    box(stone, 0, h + 1.2, 0, 10, 0.22, 14.5)
    box(accent, 0, 4.53, 8.8, 13, 0.26, 2.2)
  } else if (p.id === 'life') {
    // Low, human-scale service arcade: staggered sage green canopies and two readable service storefronts.
    for (const s of [-1, 1]) {
      box(accent, s * 8.1, 4.48, 8.49, 8.3, 0.36, 1.75)
      for (let j = 0; j < 4; j++) dbox(stone, s * 8.1 - 3.2 + j * 2.1, 4.52, 9.02, 0.15, 0.37, 1.04, 0, false)
      const text = s < 0 ? '闲置互换' : '失物招领'
      box(art.label(text, '#31594e', '#f3f0dc'), s * 8.1, 4.02, 7.91, 5.8, 0.55, 0.05, 0, false)
    }
    box(accent, 0, h + 0.25, -0.9, w * 0.68, 0.4, 13.8)
    box(stone, 0, 4.53, 8.83, 9.3, 0.22, 2.34)
  } else if (p.id === 'office') {
    // Symmetrical vertical stone pilasters, a civic cornice, and campus emblem.
    for (const x of [-w / 2 + 1.2, -5.9, 5.9, w / 2 - 1.2]) {
      box(stone, x, h / 2, 7.94, 0.64, h - 0.35, 0.67)
      box(stone, x, 5.3, 8.15, 0.87, 0.28, 1.02)
      box(stone, x, h - 0.48, 8.13, 0.9, 0.26, 1.02)
    }
    box(accent, 0, (h + 5) / 2, 7.72, 3.7, h - 5, 0.09, 0, false)
    const crest = art.paint(256, 256, (c, w, h) => {
      c.fillStyle = '#4b666c'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#ddca9d'
      c.lineWidth = 8
      c.beginPath()
      c.arc(128, 128, 100, 0, Math.PI * 2)
      c.stroke()
      c.fillStyle = '#e4d5a9'
      c.font = '600 86px "PingFang SC",sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('梧', 128, 123)
    })
    box(art.mat(0xffffff, { map: crest, toneMapped: false }, true), 0, h - 2.2, 7.85, 1.8, 1.8, 0.035, 0, false)
    box(stone, 0, h + 0.17, 0, w + 0.45, 0.32, 16.0)
    box(stone, 0, h + 0.48, 0, w + 0.1, 0.26, 15.6)
    box(stone, 0, 4.7, 8.75, 12, 0.3, 2.3)
  }

  // Real perimeter door frames and a common, legible address band; click target stays unchanged.
  const nameW = Math.min(11.1, w * 0.47)
  const signY = p.id === 'office' ? 5.27 : 5.02
  box(accent, 0, signY, 9.52, nameW, 0.67, 0.26)
  box(
    sign(spec.frontage, '#344b4b', '#fff2d9'),
    0,
    signY,
    9.67,
    Math.min(nameW - 0.7, 6.7),
    0.61,
    0.035,
    0,
    false,
  )
  box(sign(spec.subtitle, '#eee5d3', '#314746'), 0, 3.83, 8.2, 4.6, 0.43, 0.035, 0, false)
}
