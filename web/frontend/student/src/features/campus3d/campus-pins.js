import * as T from 'three'
import { approach, places, placeFor, offset, distance } from './campus-layout.js'
import { icon } from './campus-data.js'

// Keep the walking surface, object position and camera target separate, e.g. a bench is
// solid, but the player must be able to reach it and stand back up on a walkable spot.
export function buildAmenities(world, art, ground) {
  const list = [
    [-9, 18],
    [9, 18],
    [-10, -16],
    [10, -16],
    [7, 31],
    [7, 47],
  ].map(([x, z], i) => ({
    id: 'seat' + i,
    type: 'seat',
    name: '坐下休息',
    icon: 'leaf',
    x,
    z: z + 0.08,
    y: 1.12,
    radius: 2.5,
    reach: 7,
  }))
  // Reserve the occupied reading bays. Other positions face out from the trunk.
  for (const [index, angle] of [0.51, 1.85, 2.96, 4.03, 5.32].entries()) {
    list.push({
      id: 'grove-seat-' + index,
      type: 'seat',
      name: '树下小坐',
      icon: 'leaf',
      x: 4.16 * Math.sin(angle),
      z: 4.16 * Math.cos(angle),
      y: 1.12,
      yaw: Math.PI - angle,
      radius: 1.85,
      reach: 3.4,
    })
  }
  for (const id of ['library', 'union'])
    list.push({
      id: 'rack-' + id,
      type: 'bike',
      name: '骑自行车',
      icon: 'bike',
      ...offset(placeFor(id), id === 'library' ? 12.7 : -12.7, 10.6),
      y: 1.66,
      radius: 3.4,
      reach: 9,
    })
  const { box, flush } = art.batch(world)
  const x = -8.6,
    z = 10.2
  for (const d of [-1.26, 1.26]) {
    box(0x303632, x + d, 1.13, z, 0.1, 2.26, 0.11)
    ground.disks.push({ x: x + d, z, r: 0.52 })
  }
  ground.disks.push({ x, z, r: 0.97 })
  box(0x233f44, x, 1.47, z, 2.82, 1.76, 0.12)
  box(art.tiled('wood'), x, 2.41, z, 3.1, 0.13, 0.62)
  box(art.label('校园活动  ·  公告栏', '#233f44', '#f8eac7'), x, 2.13, z + 0.075, 2.22, 0.25, 0.024, 0, false)
  const poster = art.mat(0xffffff, { map: art.image('/images/generated-activity-campus.webp', 2.14) }, true)
  box(poster, x, 1.36, z + 0.074, 2.6, 1.2, 0.018, 0, false)
  flush()
  list.push({
    id: 'posters',
    type: 'board',
    name: '查看校园活动',
    icon: 'calendar',
    x,
    z,
    y: 2.7,
    radius: 3.4,
    reach: 11,
  })
  return list
}

// The building picking boxes are fixed in world space. Transform the sight line
// into each box's local coordinates, avoiding a mesh raycast per visible label.
export function createVisibilityTest(blockers) {
  const volumes = blockers.map((mesh) => {
    mesh.updateWorldMatrix(true, false)
    mesh.geometry.computeBoundingBox()
    return { box: mesh.geometry.boundingBox, inverse: mesh.matrixWorld.clone().invert() }
  })
  const ray = new T.Ray(),
    hit = new T.Vector3(),
    end = new T.Vector3()
  return (from, to) => {
    for (const { box, inverse } of volumes) {
      ray.origin.copy(from).applyMatrix4(inverse)
      end.copy(to).applyMatrix4(inverse)
      ray.direction.subVectors(end, ray.origin).normalize()
      if (ray.intersectBox(box, hit) && ray.origin.distanceToSquared(hit) < ray.origin.distanceToSquared(end))
        return false
    }
    return true
  }
}

export function campusPins(container, labels, amenities, act, blockers) {
  const visibleFrom = createVisibilityTest(blockers)
  const pins = []
  const shown = [],
    point = new T.Vector3(),
    projected = new T.Vector3()
  let sequence = 0
  function add(item) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = item.type === 'place' ? 'place-pin' : 'place-pin action-pin'
    const label = document.createElement('span'),
      meters = document.createElement('small')
    label.textContent = item.name
    btn.innerHTML = icon(item.icon || 'pin')
    btn.append(label, meters)
    btn.onclick = () => act(item)
    btn.hidden = true
    labels.append(btn)
    pins.push({ item, btn, meters })
  }
  for (const p of places) {
    const anchor = p.width ? offset(p, 0, 9) : p
    add({ ...p, ...anchor, type: 'place', y: p.width ? 6.65 : p.id === 'hub' ? 2.7 : 3, goal: approach(p) })
  }
  function attachPeople(npcs) {
    for (const npc of npcs)
      amenities.push({
        id: npc.id,
        x: npc.x,
        z: npc.z,
        type: 'npc',
        name: npc.role,
        icon: 'chat',
        y: 2.23,
        radius: 2.85,
        reach: npc.id === 'guide' ? 10 : 8,
        npc,
      })
    amenities.forEach(add)
  }
  // Test a capsule or a small box on the tap itself. This keeps thin geometry, such
  // as the guide's arms or a bench slat, easy to select without testing every mesh.
  const bounds = new T.Box3(),
    hit = new T.Vector3()
  function pick(ray, user) {
    let closest = Infinity,
      result
    for (const item of amenities) {
      const { type, x, z, reach } = item
      const range = distance(user, item)
      if (range > reach || range < 0.68) continue
      if (type === 'npc') {
        if (ray.distanceSqToSegment(point.set(x, 0.31, z), projected.set(x, 1.52, z), hit) > 0.1) continue
      } else if (type === 'seat' && item.yaw != null) {
        // The circular bench has no axis-aligned back. Test its curved top and outer lip.
        if (ray.distanceSqToSegment(point.set(x, 0.18, z), projected.set(x, 0.595, z), hit) > 0.79 * 0.79)
          continue
      } else {
        const width = type === 'board' ? 1.42 : type === 'seat' ? 1.27 : 1
        const depth = type === 'board' ? 0.13 : type === 'seat' ? 0.37 : 0.86
        bounds.min.set(x - width, type === 'board' ? 0.6 : 0, z - depth)
        bounds.max.set(x + width, type === 'board' ? 2.46 : type === 'seat' ? 1.05 : 1.3, z + depth)
        if (!ray.intersectBox(bounds, hit)) continue
      }
      const d = ray.origin.distanceToSquared(hit)
      if (d < closest && visibleFrom(ray.origin, hit)) {
        closest = d
        result = item
      }
    }
    return result
  }
  function hide() {
    for (const { btn } of pins) if (!btn.hidden) btn.hidden = true
  }
  function update(camera, user, aerial, { blocked, seated, riding }) {
    if (blocked) {
      hide()
      return
    }
    const width = container.clientWidth,
      height = container.clientHeight
    shown.length = 0
    sequence++
    const compact = height < 530
    const narrow = width < 680 || compact
    const top = compact ? 87 : width < 820 ? 146 : 99,
      bottom = height - (compact ? 62 : 86)
    const candidates = []
    for (const pin of pins) {
      const { item } = pin,
        isPlace = item.type === 'place'
      const d = distance(user, item.goal || item)
      if (!isPlace && (aerial || seated || riding || d > item.reach)) continue
      if (isPlace && !aerial && (d > (item.width ? 40 : 13) || d < 4)) continue
      // Float the plaza shortcut beside the tree rather than inside the trunk.
      if (!aerial && item.id === 'hub') point.set(2.68, 2.03, 1.57)
      else point.set(item.x, item.y, item.z)
      projected.copy(point).project(camera)
      let x = (projected.x + 1) * width * 0.5
      let y = (1 - projected.y) * height * 0.5
      const w =
        (aerial && compact ? 10 : aerial && narrow ? 19 : 26) +
        item.name.length * (narrow ? 5.8 : 6.6) +
        (isPlace && !aerial && !narrow ? 19 : 0)
      if (projected.z > 1 || projected.z < -1 || x < 0 || x > width || y < 0 || y > height) continue
      if (aerial) {
        x = Math.min(width - w - 6, Math.max(w + 6, x))
        y = Math.min(bottom, Math.max(top, y))
      } else if (x < w + 6 || x > width - w - 6 || y < top || y > bottom) continue
      if (!aerial && !visibleFrom(camera.position, point)) continue
      candidates.push({ pin, x, y, w, d })
    }
    candidates.sort((a, b) =>
      aerial ? Number(a.pin.item.id === 'hub') - Number(b.pin.item.id === 'hub') : a.d - b.d,
    )
    for (const { pin, x, y, w, d } of candidates) {
      const gap = narrow && aerial ? 38 : 49
      const lift = (aerial ? [0, -gap, gap, -gap * 1.35, gap * 1.5, gap * 2] : [0]).find(
        (delta) =>
          y - delta >= top &&
          y - delta <= bottom &&
          !shown.some((s) => Math.abs(s.x - x) < w + s.w + 4 && Math.abs(s.y - y + delta) < gap),
      )
      if (lift === undefined) continue
      shown.push({ x, y: y - lift, w })
      pin.sequence = sequence
      const { btn, item, meters } = pin
      const range = item.type === 'place' && !aerial && !narrow ? Math.round(d) + ' 米' : ''
      if (range !== meters.textContent) meters.textContent = range
      if (btn.hidden) btn.hidden = false
      if (pin.lift !== lift) {
        btn.classList.toggle('pin-below', lift < 0)
        btn.style.setProperty('--leader', (lift < 0 ? Math.max(9, -lift - 23) : lift + 18) + 'px')
        pin.lift = lift
      }
      btn.style.transform =
        'translate3d(' + Math.round(x) + 'px,' + Math.round(y - lift) + 'px,0) translate(-50%,-100%)'
    }
    for (const pin of pins) if (pin.sequence !== sequence && !pin.btn.hidden) pin.btn.hidden = true
  }
  return {
    attachPeople,
    update,
    hide,
    pick,
    visible() {
      return pins.filter((p) => !p.btn.hidden && p.item.type === 'place').map((p) => p.item.id)
    },
    dispose() {
      pins.forEach((p) => p.btn.remove())
    },
  }
}
