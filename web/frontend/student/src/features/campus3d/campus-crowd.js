import * as T from 'three'

// Reduce material-separated figures to one continuous skinned draw at street
// distance. Preserve the original rig, including rotations at knees and ankles.
// The source assets all bind their skin sections in the same coordinate frame.
function crowdGeometry(parts) {
  const position = [],
    skinIndex = [],
    skinWeight = [],
    colors = [],
    indices = []
  const skin = parts.find((part) => part.material.name.startsWith('Skin_'))?.material.color
  const hoodie = {
    hair: new T.Color(0x312922),
    skin: new T.Color(0xdcac90),
    jacket: new T.Color(0x99979d),
    jeans: new T.Color(0x374c78),
    shoe: new T.Color(0xd7d8dd),
  }
  for (const part of parts) {
    const { position: p, skinIndex: joints, skinWeight: weights } = part.geometry.attributes
    const index = part.geometry.index
    const { name, color } = part.material
    const cell = name.includes('Hair') || name.startsWith('Face_') ? 0.039 : 0.055
    const tint = name.startsWith('Face_') ? skin : color
    const cells = new Map(),
      remap = new Uint16Array(p.count)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const key = Math.round(x / cell) + 128 * (Math.round(y / cell) + 128 * Math.round(z / cell))
      let target = cells.get(key)
      if (target === undefined) {
        target = position.length / 3
        cells.set(key, target)
        position.push(x, y, z)
        skinWeight.push(weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i))
        skinIndex.push(joints.getX(i), joints.getY(i), joints.getZ(i), joints.getW(i))
        if (name.startsWith('casual-walker')) {
          const bone = part.skeleton.bones[joints.getX(i)].name
          const material =
            bone.startsWith('foot') || bone.startsWith('toe')
              ? hoodie.shoe
              : /thigh|hips|calf/.test(bone)
                ? hoodie.jeans
                : /head|jaw|neck|eye/.test(bone)
                  ? y > 0.85
                    ? hoodie.hair
                    : hoodie.skin
                  : /hand|index|pinky|ring|thumb|middle/.test(bone)
                    ? hoodie.skin
                    : hoodie.jacket
          material.toArray(colors, target * 3)
        } else (tint || color).toArray(colors, target * 3)
      }
      remap[i] = target
    }
    for (let i = 0; i < index.count; i += 3) {
      const a = remap[index.getX(i)],
        b = remap[index.getX(i + 1)],
        c = remap[index.getX(i + 2)]
      if (a !== b && b !== c && a !== c) indices.push(a, b, c)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndex, 4))
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(skinWeight, 4))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function createCrowdLod(art) {
  const cache = new Map()
  const material = art.keep(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  return function attach(actor, extras, portrait) {
    const parts = []
    actor.traverse((node) => {
      if (node.isSkinnedMesh) parts.push(node)
    })
    const first = parts[0]
    if (!first || parts.some((part) => part.skeleton !== first.skeleton)) return () => {}
    const key = parts.map((part) => part.geometry.id + '-' + part.material.color.getHexString()).join('/')
    if (!cache.has(key)) cache.set(key, art.keep(crowdGeometry(parts)))
    const distant = new T.SkinnedMesh(cache.get(key), material)
    distant.frustumCulled = false
    distant.receiveShadow = true
    distant.bind(first.skeleton, first.bindMatrix)
    first.parent.add(distant)
    if (portrait) {
      first.parent.add(portrait)
      if (portrait.middle) first.parent.add(portrait.middle)
      for (const p of parts) p.removeFromParent()
      parts.length = 0
      parts.push(portrait)
    }
    parts.push(...extras.filter(Boolean))
    let last
    return (detailed, close = true) => {
      const level = detailed ? (close || !portrait?.middle ? 2 : 1) : 0
      if (level === last) return
      last = level
      distant.visible = !detailed
      for (const mesh of parts) mesh.visible = detailed
      if (portrait?.middle) {
        portrait.middle.visible = level === 1
        portrait.visible = level === 2
      }
    }
  }
}

// Signed clearance in the walker's local frame. Both moving pedestrians share
// the correction. A visitor or a seated reader always keeps their position.
export function passingOffset(self, other) {
  const x = other.x - self.x,
    z = other.z - self.z
  if (x * x + z * z > 6.4) return 0
  const ahead = x * self.dx + z * self.dz
  if (ahead < -0.62 || ahead > 2.4) return 0
  const side = x * self.dz - z * self.dx
  const gap = 0.72 - Math.abs(side)
  if (gap <= 0) return 0
  const sign =
    Math.abs(side) > 0.035
      ? side > 0
        ? -1
        : 1
      : other.speed && self.dx * other.dx + self.dz * other.dz > 0 && self.index < other.index
        ? -1
        : 1
  return sign * gap * (other.speed ? 0.5 : 1) * Math.min(1, (ahead + 0.62) / 0.5, (2.4 - ahead) / 1.45)
}
