// gltfpack keeps the Blender name on the quantisation parent when the mesh
// itself needs a scale and translation. Unpacked GLBs use the mesh name.
export function kitPart(node) {
  for (let part = node; part; part = part.parent) {
    if (/^SM_.+_LOD[012]$/.test(part.name)) return part.name
  }
  return node.name
}

export function visibilityRange(key, part, radius, level) {
  const trim = part.endsWith('_LOD1')
  if (key === 'Palm') {
    const split = [48, 76, 108][level]
    return part.endsWith('_LOD2') ? [split, 316] : [0, split]
  }
  if (trim) return [0, radius + [45, 72, 109][level]]
  const range = {
    Lamp: 155,
    Tower: 651,
    PhaseSix: 650,
    Gate: 651,
    Library: 651,
    Office: 651,
    Museum: 540,
    Banyan: [32, 50, 65][level],
    Bike: 68,
    Streetlight: 192,
    Bench: 93,
    Bin: 81,
  }
  return [0, radius + (range[key] ?? [198, 292, 392][level])]
}
