// A failed, partial or stale export should never hide the procedural building or bench.
export function landmarkMeshes(model, required) {
  const meshes = []
  const names = new Set()
  let valid = true
  model?.scene.traverse((node) => {
    if (!node.isMesh) return
    const { position, normal, uv, color } = node.geometry.attributes
    if (!position?.count || !normal || !uv || !color || !node.material?.name) {
      valid = false
      return
    }
    names.add(node.material.name)
    meshes.push(node)
  })
  return valid && required.every((name) => names.has(name)) ? meshes : null
}

export function installLandmarks(parent, art, models) {
  const court = landmarkMeshes(models.court, ['Teak', 'SeatBase', 'Inlay'])
  const hall = landmarkMeshes(models.libraryHall, [
    'Limestone',
    'Mullion',
    'HoneyOak',
    'Joinery',
    'Luminaire',
    'Reading',
    'LobbyGlass',
    'UpperGlass',
  ])
  const lights = []
  const detail = []
  const roof = []
  if (court) {
    for (const node of court) {
      const mat = node.material
      if (mat.name === 'Teak') {
        mat.map = art.maps.wood
        mat.color.setRGB(2.48, 3.17, 3.81)
      }
      node.receiveShadow = true
      node.castShadow = mat.name !== 'Inlay'
    }
    parent.add(models.court.scene)
  }
  if (hall) {
    for (const node of hall) {
      const mat = node.material
      const name = mat.name
      if (node.name.endsWith('-detail')) detail.push(node)
      if (node.name.endsWith('-roof')) roof.push(node)
      if (name === 'LobbyGlass' || name === 'UpperGlass') {
        node.geometry.setAttribute('occupancy', node.geometry.attributes.color)
        node.material = name === 'LobbyGlass' ? art.glass(0.26, 0.84) : art.glass(0.53, 0.92)
        continue
      }
      if (name === 'Reading') {
        node.material = art.mat(0xffe6c4, { map: art.maps.library }, true)
        continue
      }
      if (name === 'Luminaire') {
        mat.emissive.setHex(0xffb757)
        lights.push(mat)
        continue
      }
      if (name === 'HoneyOak') {
        mat.map = art.keep(art.maps.wood.clone())
        mat.map.center.set(0.5, 0.5)
        mat.map.rotation = Math.PI / 2
        mat.map.repeat.set(2.8, 1)
        mat.color.setRGB(2.87, 1.81, 0.92)
      }
      node.receiveShadow = true
      node.castShadow = name !== 'Joinery' && !node.name.endsWith('-detail')
    }
    parent.add(models.libraryHall.scene)
  }
  return {
    court: !!court,
    hall: !!hall,
    update(close, elevated) {
      for (const mesh of detail) mesh.visible = close
      for (const mesh of roof) mesh.visible = elevated
    },
    setPower(power) {
      for (const light of lights) light.emissiveIntensity = 2.65 + power * 1.29
    },
  }
}

// Props are displayed on the bench in Blender. At runtime their local origins line up
// with the animation rig. Only the fabric colour varies between wearers.
export function studyKit(model, art) {
  const meshes = landmarkMeshes(model, ['Canvas', 'Harness', 'Volume', 'Frames'])
  if (!meshes) return null
  const templates = new Map(meshes.map((part) => [part.material.name, part]))
  function attach(name, parent) {
    const obj = templates.get(name).clone()
    obj.position.set(0, 0, 0)
    obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  return {
    backpack(parent, tint) {
      const pack = attach('Canvas', parent)
      pack.material = art.keep(pack.material.clone())
      pack.material.color.setHex(tint)
      attach('Harness', pack)
      return pack
    },
    frames: (parent) => attach('Frames', parent),
    book: (parent) => attach('Volume', parent),
  }
}
