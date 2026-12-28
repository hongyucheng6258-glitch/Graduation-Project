import * as T from 'three'
import { landmarkMeshes } from './campus-landmarks.js'
import { terrace } from './campus-layout.js'
import { DISTRICTS } from './campus-districts.js'

// UVs in the Blender source cover one four-metre square. All three stone buildings share one atlas.
function facing(art, brick) {
  let state = 902
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const map = art.paint(512, 512, (ctx, w, h) => {
    ctx.fillStyle = brick ? '#b9b2a5' : '#a09d92'
    ctx.fillRect(0, 0, w, h)
    const rows = brick ? 40 : 6,
      cols = brick ? 12 : 4,
      sx = w / cols,
      sy = h / rows
    for (let j = 0; j < rows; j++)
      for (let i = -1; i < cols; i++) {
        const light = brick ? 78 + random() * 21 : 93 + random() * 6
        const x = (i + (brick ? (j % 2) * 0.5 : 0)) * sx,
          y = j * sy
        ctx.fillStyle = 'hsl(35,17%,' + light + '%)'
        ctx.fillRect(x, y, sx - (brick ? 1.4 : 1), sy - (brick ? 1.6 : 1))
        ctx.fillStyle = '#fffbde69'
        ctx.fillRect(x, y, sx - 1, 0.98)
      }
    const pixels = ctx.getImageData(0, 0, w, h)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = (random() - 0.5) * (brick ? 41 : 21)
      for (let k = 0; k < 3; k++) pixels.data[i + k] += v
    }
    ctx.putImageData(pixels, 0, 0)
  })
  return map
}

export function clockHands(art, parent) {
  const material = art.mat(0x253c41, { roughness: 0.43, metalness: 0.34 })
  const hands = [1.04, 1.51].map((height, i) => {
    const geo = new T.BoxGeometry(i ? 0.086 : 0.125, height, 0.044)
    geo.translate(0, height * 0.38, 0)
    return art.mesh(parent, geo, material, 0, 11.83, 8.26 + i * 0.064)
  })
  let lastMinute
  return function updateClock(ms = Date.now()) {
    const minute = Math.floor(ms / 60000)
    if (minute === lastMinute) return
    lastMinute = minute
    const now = new Date(ms)
    hands[0].rotation.z = (-((now.getHours() % 12) + now.getMinutes() / 60) * Math.PI) / 6
    hands[1].rotation.z = (-now.getMinutes() * Math.PI) / 30
  }
}

export function installArchitecture(world, art, models, districts, ground) {
  const maps = new Map(),
    lights = []
  let tick,
    hasTerrace = false
  for (const district of districts) {
    const { p, anchor, primary, near, backup } = district
    if (!backup) continue
    const model = models[p.id]
    const nodes = landmarkMeshes(model, ['Facing', 'Envelope', 'Alloy', 'Lobby', 'Pane', 'Return', 'Lit'])
    if (!nodes) {
      backup()
      continue
    }
    const brick = p.id === 'union'
    if (!maps.has(brick)) maps.set(brick, facing(art, brick))
    const close = [],
      back = [],
      roof = []
    for (const node of nodes) {
      const m = node.material
      const name = m.name
      if (node.name.endsWith('-near')) close.push(node)
      if (node.name.endsWith('-back') || name === 'Return') back.push(node)
      if (node.name.endsWith('-roof')) roof.push(node)
      if (name === 'Return' || name === 'Pane' || name === 'Lobby') {
        node.geometry.setAttribute('occupancy', node.geometry.attributes.color)
        node.material =
          name === 'Return'
            ? art.glass(1, 0.82)
            : name === 'Lobby'
              ? art.glass(0.34, 0.89)
              : art.glass(0.67, 0.97)
        continue
      }
      if (name === 'Lit') {
        m.emissive.setHex(0xffc169)
        lights.push(m)
        continue
      }
      if (name === 'Facing') {
        m.map = maps.get(brick)
        m.color.setScalar(brick ? 1.39 : 1.07)
      }
      m.envMapIntensity = 0.69
      node.receiveShadow = true
      node.castShadow =
        ['Facing', 'Envelope', 'Alloy'].includes(name) &&
        !node.name.endsWith('-near') &&
        !node.name.endsWith('-back') &&
        !node.name.endsWith('-roof')
    }
    world.add(model.scene)
    const spec = DISTRICTS[p.id]
    primary.box(
      art.label(spec.frontage.split('').join(' '), '#25383a', '#fff1ce', 7.5),
      0,
      4.92,
      9.95,
      4.88,
      0.65,
      0.037,
      0,
      false,
    )
    near.box(art.label(spec.subtitle, '#3a423d', '#ffe9b9', 8), 0, 2.73, 6.36, 3.7, 0.46, 0.038, 0, false)
    if (p.id === 'office') tick = clockHands(art, anchor)
    if (p.id === 'life')
      for (const side of [-1, 1]) {
        primary.box(
          art.label(side < 0 ? '闲置互换' : '失物招领', '#324f45', '#fcf0d8'),
          side * 9.28,
          5.18,
          9.05,
          3.12,
          0.56,
          0.042,
          0,
          false,
        )
      }
    if (brick) {
      hasTerrace = true
      const contact = art.mat(
        0x1e1a17,
        {
          transparent: true,
          depthWrite: false,
          opacity: 0.55,
          map: art.paint(96, 96, (c) => {
            const gradient = c.createRadialGradient(48, 48, 2, 48, 48, 46)
            gradient.addColorStop(0, '#fff')
            gradient.addColorStop(1, '#fff0')
            c.fillStyle = gradient
            c.fillRect(0, 0, 96, 96)
          }),
        },
        true,
      )
      const batch = art.batch(world)
      const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
      for (const { x, z, chairs } of terrace) {
        ground.disks.push({ x, z, r: 1.41 })
        for (const spot of [{ x, z }, ...chairs]) {
          const span = spot.x === x ? 2.68 : 1.16
          batch.put(
            'terrace-contact',
            () => new T.PlaneGeometry(),
            contact,
            spot.x,
            0.087,
            spot.z,
            span,
            span,
            1,
            flat,
            false,
          )
        }
      }
      batch.flush()
    }
    primary.flush()
    near.flush()
    district.update = (detailed, reverse, high) => {
      for (const n of close) n.visible = detailed
      for (const n of back) n.visible = reverse
      for (const n of roof) n.visible = high
    }
  }
  return {
    tick,
    hasTerrace,
    power(value) {
      for (const m of lights) m.emissiveIntensity = 1.58 + value * 1.98
    },
  }
}
