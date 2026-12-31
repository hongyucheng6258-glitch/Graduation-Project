import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { kitPart, visibilityRange } from './detail.mjs'
import { masonry, glazing } from './finishes.js'
import { barkShader, smoothStemNormals, tunePalmFronds } from './plants.js'
import { elevation } from './layout.mjs'
import { bindCoordinates, loadDaylight } from './lightmaps.js'

const path = '/models/xmut/'
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const textures = new T.TextureLoader()

export async function readLayout(signal) {
  // Revalidate stable URLs across releases. Cached placements must match the GLB origins.
  const response = await fetch(path + 'layout.json', { signal, cache: 'no-cache' })
  if (!response.ok) throw new Error('布局读取失败')
  return response.json()
}

export async function loadStudio(signal, keep, limit, touch) {
  const [lightmaps, gateTitle] = await Promise.all([
    loadDaylight(signal, keep, limit, touch),
    readModel('cycles/gate-title', signal, keep).catch(() => null),
  ])
  const contactBake = lightmaps.terrain || signal.aborted
    ? null
    : await new T.ImageLoader().loadAsync(path + 'cycles/ground-ao.png').catch(() => null)
  return { lightmaps, gateTitle, contactBake }
}

export async function loadMaps(keep) {
  const entries = await Promise.all(
    ['grass', 'road', 'stone', 'sky', 'hill', 'camphor', 'grove'].map(async (key) => {
      const base = key === 'camphor' || key === 'grove' ? '/models/campus/' : path
      const map = keep(await textures.loadAsync(base + key + '.webp'))
      map.colorSpace = T.SRGBColorSpace
      if (key === 'sky') map.mapping = T.EquirectangularReflectionMapping
      else if (key === 'camphor') map.flipY = false
      else if (key !== 'grove') {
        map.wrapS = map.wrapT = T.RepeatWrapping
        map.anisotropy = 8
      }
      return [key, map]
    }),
  )
  return Object.fromEntries(entries)
}

export async function loadLettering() {
  try {
    const face = await new FontFace('XmutBrush', 'url(' + path + 'lettering.woff2)').load()
    document.fonts.add(face)
    return () => document.fonts.delete(face)
  } catch {
    return () => {}
  }
}

export async function readModel(key, signal, keep) {
  const url = key === 'Tree' ? '/models/campus/tree-camphor.glb' : path + key + '.glb'
  const response = await fetch(url, { signal, cache: 'no-cache' })
  if (!response.ok) throw new Error('模型读取失败')
  const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
  const parts = []
  scene.updateMatrixWorld()
  scene.traverse((obj) => {
    if (!obj.isMesh) return
    obj.name = kitPart(obj)
    keep(obj.geometry)
    obj.material.dispose()
    parts.push(obj)
  })
  return parts
}

function lettering(text, style, ratio) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = style === 'gold' ? 2048 : 768)
  const h = (canvas.height = Math.round(w / ratio))
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  function spaced(str, y, width) {
    const step = width / str.length
    Array.from(str).forEach((char, i) => ctx.fillText(char, (w - width) * 0.5 + (i + 0.5) * step, y))
  }
  const gold = style === 'gold'
  const brush = 'px XmutBrush, STKaiti, KaiTi, serif'
  if (style === 'seal') {
    ctx.fillStyle = '#ede3ce'
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, w * 0.493, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = ctx.fillStyle = '#8d2824'
    for (const r of [0.464, 0.355]) {
      ctx.lineWidth = 9
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, w * r, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.lineWidth = 13
    ctx.strokeRect(w * 0.27, w * 0.27, w * 0.46, w * 0.46)
    ctx.font = w * 0.224 + brush
    Array.from(text).forEach((ch, i) =>
      ctx.fillText(ch, w * (0.39 + 0.22 * (i % 2)), h * (0.39 + 0.22 * Math.floor(i / 2))),
    )
    ctx.font = 'bold 49px Georgia,serif'
    ctx.fillText('1981', w * 0.5, h * 0.909)
    ctx.font = 'bold 43px sans-serif'
    for (const [i, ch] of Array.from('XIAMEN UNIVERSITY OF TECHNOLOGY').entries()) {
      ctx.save()
      ctx.translate(w * 0.5, h * 0.5)
      ctx.rotate((i - 15) * 0.174)
      ctx.fillText(ch, 0, -w * 0.411)
      ctx.restore()
    }
  } else if (style === 'initials') {
    ctx.fillStyle = '#803328'
    ctx.font = 'bold ' + h * 0.89 + 'px Arial,sans-serif'
    spaced(text, h * 0.53, w * 0.98)
  } else if (gold) {
    ctx.font = h * 0.81 + brush
    ctx.fillStyle = '#643715'
    ctx.shadowColor = 'rgba(46,29,6,.6)'
    ctx.shadowOffsetX = 6
    ctx.shadowOffsetY = 7
    ctx.shadowBlur = 5
    spaced(text, h * 0.393, w * 0.985)
    ctx.shadowColor = 'transparent'
    const ink = ctx.createLinearGradient(0, 0, 0, h * 0.72)
    ink.addColorStop(0, '#ffe299')
    ink.addColorStop(0.55, '#be892d')
    ink.addColorStop(1, '#8e5518')
    ctx.fillStyle = ink
    spaced(text, h * 0.379, w * 0.985)
    ctx.font = 'bold ' + h * 0.17 + 'px Georgia, serif'
    ctx.fillStyle = '#72481f'
    spaced('XIAMEN UNIVERSITY OF TECHNOLOGY', h * 0.897, w * 0.937)
  } else {
    ctx.font = Math.min(h * 0.88, (w / text.length) * 0.99) + brush
    ctx.fillStyle =
      style === 'brass' ? '#f7cd70' : style === 'red' ? '#af2117' : style === 'light' ? '#fff2cd' : '#273939'
    spaced(text, h * 0.49, w * 0.98)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return new T.MeshBasicMaterial({
    map: tex,
    toneMapped: false,
    alphaTest: 0.04,
    transparent: true,
    depthWrite: false,
  })
}

// Origin is the same as the old sign plane. The letters are separate solids
// in its local XY plane, including their original extrusion and bevel.
export function raisedTitle(parts, sky) {
  if (!parts?.length) return null
  const group = new T.Group()
  group.name = '厦门理工学院 · 立体校名'
  for (const part of parts) {
    let name = part.name
    for (let p = part.parent; p; p = p.parent) name += ' ' + p.name
    const bronze = name.includes('GateBronze')
    const material = new T.MeshStandardMaterial({
      color: bronze ? 0x995226 : 0xe9ae49,
      roughness: bronze ? 0.37 : 0.28,
      metalness: bronze ? 0.46 : 0.68,
      envMap: sky || null,
      envMapIntensity: 0.52,
    })
    // Maintain legibility at night under the entrance lights.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight *= mix(vec3(.42,.47,.58),vec3(1.),climateDay.x);
        outgoingLight += diffuseColor.rgb * climateDay.w * vec3(.62,.40,.16);
        #include <opaque_fragment>`,
      )
    }
    const mesh = new T.Mesh(part.geometry, material)
    mesh.applyMatrix4(part.matrixWorld)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}

export function construct(scene, models, manifest, layout, maps) {
  // A shader with atlas attributes cannot be shared by a prop or a stale GLB.
  const walls = [], windows = []
  const frond = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  tunePalmFronds(frond)
  const roots = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  roots.onBeforeCompile = barkShader(maps.hill)
  const batches = [],
    signs = []
  for (const [key, parts] of models) {
    const places = layout.placements.filter((p) => p[0] === key)
    const placements = places.map(([, x, z, a, s = 1]) => {
      const obj = new T.Object3D()
      obj.position.set(x, manifest.radii[key] ? 0 : elevation(x, z), z)
      obj.rotation.y = a
      if (key === 'Banyan') obj.scale.set(s * 1.11, s * 0.91, s * 1.11)
      else obj.scale.setScalar(s)
      obj.updateMatrix()
      return obj
    })
    for (const part of parts) {
      const type = part.material.name
      const baked = Number(bindCoordinates(part, places, maps.lightmaps?.facades))
      const mat =
        type === 'MAT_frond'
          ? frond
          : type === 'MAT_glass'
            ? (windows[baked] ??= glazing(maps))
            : key === 'Banyan' || key === 'Palm'
              ? roots
              : (walls[baked] ??= masonry(maps))
      if (mat === roots) smoothStemNormals(part.geometry)
      const mesh = new T.InstancedMesh(part.geometry, mat, placements.length)
      mesh.castShadow = type !== 'MAT_glass' && !part.name.endsWith('LOD1') && !part.name.endsWith('LOD2')
      mesh.receiveShadow = mat !== frond
      mesh.name = part.name
      scene.add(mesh)
      const matrices = placements.map((p) => p.matrix.clone().multiply(part.matrixWorld))
      if (
        part.name.endsWith('_LOD0') &&
        (manifest.radii[key] || /^(Gate|Pavilion|Stop|Apartments|Third|PhaseSix|Shuttle)$/.test(key))
      ) {
        maps.shelter?.add(part.geometry, matrices)
      }
      const ranges = [0, 1, 2].map((i) =>
        visibilityRange(key, part.name, manifest.radii[key] || 0, i).map((n) => n * n),
      )
      batches.push({
        mesh,
        placements,
        matrices,
        key,
        places,
        ranges,
        active: new Int32Array(placements.length).fill(-1),
      })
    }
    for (const [name, text, x, y, z, w, h, a, style] of manifest.signs) {
      if (name !== key) continue
      const relief = name === 'Gate' && style === 'gold' ? raisedTitle(maps.gateTitle, maps.sky) : null
      const mat = relief ? null : lettering(text, style, w / h)
      const plane = relief ? null : new T.PlaneGeometry(w, h)
      for (const p of placements) {
        const obj = relief || new T.Mesh(plane, mat)
        obj.position.set(x, y, z).applyMatrix4(p.matrix)
        obj.rotation.y = a + p.rotation.y
        scene.add(obj)
        obj.userData.range = (style === 'red' || style === 'initials') && y > 28 ? 365 : 162
        signs.push(obj)
      }
    }
  }
  const painted = new T.Color(1.04, 0.98, 0.94),
    natural = new T.Color(0.94, 0.98, 0.94)
  return (person, level) => {
    for (const { mesh, placements, matrices, key, places, ranges, active } of batches) {
      const [min, max] = ranges[level]
      const site = mesh.geometry.attributes.campusSite
      let n = 0,
        changed = false
      for (let i = 0; i < placements.length; i++) {
        const { x, z } = placements[i].position
        const dist = (x - person.x) ** 2 + (z - person.z) ** 2
        if (dist >= min && dist < max) {
          // Static transforms only change when a different instance occupies the slot.
          if (active[n] !== i) {
            if (mesh.material === roots)
              mesh.setColorAt(n, key === 'Banyan' && places[i][5] ? painted : natural)
            mesh.setMatrixAt(n, matrices[i])
            site?.setX(n, i)
            active[n] = i
            changed = true
          }
          n++
        }
      }
      if (!changed && mesh.count === n && mesh.visible === n > 0) continue
      mesh.count = n
      mesh.visible = n > 0
      if (!n) continue
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor, site]) {
        if (!attr) continue
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, n * attr.itemSize)
        attr.needsUpdate = true
      }
      mesh.boundingSphere = null
    }
    for (const obj of signs)
      obj.visible = Math.hypot(obj.position.x - person.x, obj.position.z - person.z) < obj.userData.range
  }
}
