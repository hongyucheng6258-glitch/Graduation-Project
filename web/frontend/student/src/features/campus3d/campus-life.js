import * as T from 'three'

// Local body coordinates face +Z. Shared instanced parts allow the whole crowd to draw in one call.
export function campusLife(parent, art) {
  const paths = [
    [-1.7, 56, -1.7, 7],
    [-0.8, 56, -0.8, 7],
    [2.6, 7, 2.6, 58],
    [5, 6, 20, 2],
    [5, 7, 20, 3],
    [15, -1, 5, -4],
    [-5, -4, -21, 0],
    [-5, -5, -21, -1],
    [-18, 3, -5, 5],
    [0.8, -7, 0.8, -37],
    [-1, -38, -1, -8],
    [-2, -38, -2, -8],
    [14, 34, 1, 31],
    [-49, -37, -29, -24],
  ]
  const shirts = [0xdcc6a9, 0xeef1ea, 0x345169, 0xd4dce1, 0x899d87, 0x9a5941, 0x455270]
  const trousers = [0x3c597b, 0x343740, 0x8298a7, 0x353a44]
  const people = art.keep(
    new T.InstancedMesh(art.keep(new T.SphereGeometry(1, 7, 5)), art.mat(0xffffff), paths.length * 32),
  )
  people.frustumCulled = false
  parent.add(people)
  const body = new T.Object3D(),
    joint = new T.Object3D(),
    matrix = new T.Matrix4(),
    color = new T.Color()
  const shadow = art.mat(0x362c1a, { transparent: true, opacity: 0.27, depthWrite: false })
  const shadows = art.keep(new T.InstancedMesh(art.keep(new T.CircleGeometry(1, 12)), shadow, paths.length))
  shadows.frustumCulled = false
  parent.add(shadows)
  let index = 0
  function piece(x, y, z, rx, ry, rz, tint, tilt = 0) {
    joint.position.set(x, y, z)
    joint.scale.set(rx, ry, rz)
    joint.rotation.x = tilt
    joint.updateMatrix()
    people.setMatrixAt(index, matrix.multiplyMatrices(body.matrix, joint.matrix))
    people.setColorAt(index++, color.setHex(tint))
  }
  function update(time) {
    index = 0
    paths.forEach(([x, z, tx, tz], i) => {
      const length = Math.hypot(tx - x, tz - z),
        step = time * (i % 2 ? 1.12 : 1.18)
      const phase = (step / length + 0.35 + (i % 3) * 0.071) % 2
      const t = phase <= 1 ? phase : 2 - phase
      const size = 0.94 + 0.035 * (i % 4)
      const stride = step * 4.7 + i * 1.45
      body.position.set(x + (tx - x) * t, 0.06, z + (tz - z) * t)
      body.rotation.y = Math.atan2(tx - x, tz - z) + (phase > 1 ? Math.PI : 0)
      body.scale.setScalar(size)
      body.updateMatrix()
      joint.position.set(0, 0.018, 0)
      joint.rotation.x = -Math.PI / 2
      joint.scale.set(0.33, 0.49, 1)
      joint.updateMatrix()
      shadows.setMatrixAt(i, matrix.multiplyMatrices(body.matrix, joint.matrix))
      const skin = 0xd69c75,
        hair = 0x292221,
        shirt = shirts[i % shirts.length],
        pants = trousers[i % 4]
      const y = Math.abs(Math.sin(stride)) * 0.022
      piece(0, 1.14 + y, 0, 0.218, 0.34, 0.147, shirt, 0.05)
      piece(0, 0.96 + y, 0, 0.206, 0.16, 0.151, shirt)
      piece(0, 1.48 + y, 0.02, 0.074, 0.11, 0.075, skin)
      piece(0, 1.62 + y, 0.036, 0.116, 0.151, 0.127, skin)
      piece(0, 1.68 + y, -0.002, 0.13, 0.134, 0.144, hair)
      if (i % 3 === 1) piece(0, 1.52 + y, -0.09, 0.144, 0.21, 0.086, hair)
      piece(0, 1.17 + y, -0.146, 0.17, 0.25, 0.104, 0x23313f)
      piece(0, 1.09 + y, -0.225, 0.146, 0.107, 0.051, 0x424f5d)
      for (const side of [-1, 1]) {
        const swing = Math.cos(stride) * side
        const lift = Math.max(0, Math.sin(stride) * side)
        const thigh = 0.36 * swing + 0.14 * lift
        const shin = 0.36 * swing - 0.47 * lift
        const knee = 0.43 * Math.sin(thigh),
          heel = knee + 0.405 * Math.sin(shin)
        const ankle = 0.09 + lift * 0.115
        piece(side * 0.103, 0.68 + y, knee / 2, 0.105, 0.273, 0.104, pants, -thigh)
        piece(side * 0.103, 0.235 + ankle, (knee + heel) / 2, 0.082, 0.261, 0.085, pants, -shin)
        piece(side * 0.103, ankle - 0.027, heel + 0.043, 0.087, 0.064, 0.149, 0xf4f0e5)
        piece(side * 0.148, 1.35 + y, 0.067, 0.025, 0.143, 0.09, 0x354250, -0.43)
        piece(side * 0.227, 1.243 + y, -swing * 0.047, 0.079, 0.196, 0.084, shirt, swing * 0.28)
        piece(side * 0.239, 0.983 + y, -swing * 0.138 + 0.037, 0.057, 0.17, 0.063, skin, swing * 0.33 - 0.22)
        piece(side * 0.239, 0.84 + y, -swing * 0.196 + 0.082, 0.052, 0.081, 0.062, skin)
      }
    })
    people.count = index
    shadows.instanceMatrix.needsUpdate = true
    people.instanceMatrix.needsUpdate = true
    people.instanceColor.needsUpdate = true
  }
  update(0)
  return update
}
