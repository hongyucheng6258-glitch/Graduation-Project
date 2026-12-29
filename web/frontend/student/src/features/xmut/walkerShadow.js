import * as T from 'three'

// Project the animated joints onto a small, slope-aligned contact patch.
// The campus shadow maps can keep their much slower spatial refresh cycle.
export function walkerShadow(scene, layout, u, keep) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')
  const map = keep(new T.CanvasTexture(canvas))
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const mesh = new T.Mesh(
    keep(new T.PlaneGeometry(6.6, 6.6).rotateX(-Math.PI / 2)),
    keep(
      new T.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  )
  mesh.name = 'Walker contact'
  mesh.layers.set(1)
  mesh.visible = false
  scene.add(mesh)
  const pos = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    slope = new T.Vector3()
  let last = -1
  function paint(root, bones, time, shade, umbrella) {
    const { x, y, z } = root.position
    const h = layout.floorHeight
    mesh.visible = true
    mesh.position.copy(root.position)
    slope.set(h(x - 0.38, z) - h(x + 0.38, z), 0.76, h(x, z - 0.38) - h(x, z + 0.38)).normalize()
    mesh.quaternion.setFromUnitVectors(up, slope)
    if (time >= last && time - last < 0.034) return
    last = time
    const sun = u.towardSun.value
    const length = 1 / Math.max(0.7, sun.y)
    const dx = -length * sun.x,
      dz = -length * sun.z
    const strength = u.climateDay.value.x * (1 - u.climateWeather.value.x) * shade
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, 192, 192)
    ctx.setTransform(29, 0, 0, 29, 96, 96)
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = ctx.fillStyle = '#11191b'
    function stroke(width, ...list) {
      ctx.beginPath()
      for (const b of list) {
        bones[b].getWorldPosition(pos)
        ctx.lineTo(pos.x - x + dx * (pos.y - y), pos.z - z + dz * (pos.y - y))
      }
      ctx.lineWidth = width
      ctx.stroke()
    }
    if (strength > 0.03) {
      stroke(0.37, 'Hips', 'Chest')
      stroke(0.23, 'Chest', 'Neck', 'Head')
      for (const k of ['_L', '_R']) {
        stroke(0.151, 'UpperLeg' + k, 'LowerLeg' + k, 'Foot' + k)
        stroke(0.11, 'Neck', 'UpperArm' + k, 'LowerArm' + k, 'Hand' + k)
      }
      if (umbrella.visible) {
        umbrella.getWorldPosition(pos)
        ctx.beginPath()
        ctx.arc(pos.x - x + dx * 1.98, pos.z - z + dz * 1.98, 0.625, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'destination-in'
      ctx.globalAlpha = 0.39 * strength
      ctx.fillRect(-4, -4, 8, 8)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = 1
    function contact(x, z, width, depth, alpha) {
      ctx.save()
      ctx.translate(x, z)
      ctx.scale(width, depth)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, 'rgba(17,20,24,' + alpha + ')')
      g.addColorStop(1, 'rgba(17,20,24,0)')
      ctx.fillStyle = g
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
    contact(0, 0, 0.56, 0.53, 0.21)
    for (const key of ['Foot_L', 'Foot_R']) {
      bones[key].getWorldPosition(pos)
      contact(pos.x - x, pos.z - z, 0.16, 0.18, 0.7 * Math.max(0, 1 - 2.75 * (pos.y - y - 0.09)))
    }
    map.needsUpdate = true
  }
  return { mesh, paint }
}
