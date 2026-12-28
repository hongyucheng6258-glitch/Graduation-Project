import * as T from 'three'
import { landmarkMeshes } from './campus-landmarks.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const files = {
  denimDetail: 'atelier-denim',
  denimMid: 'atelier-denim-mid',
  creamDetail: 'atelier-cream',
  creamMid: 'atelier-cream-mid',
  studentDetail: 'atelier-student',
  studentMid: 'atelier-student-mid',
  style: 'campus-style',
  garden: 'campus-garden',
  borders: 'campus-borders',
  study: 'campus-study',
  union: 'campus-union',
  life: 'campus-life',
  office: 'campus-office',
  kit: 'study-kit',
  wutong: 'tree-plane',
  camphor: 'tree-camphor',
  ginkgo: 'tree-ginkgo',
  court: 'tree-court',
  libraryHall: 'library-hall',
  plane: 'plane-tree-0',
  avenue: 'plane-tree-2',
  beech: 'european-beech-2',
  student: 'man-with-backpack',
  denim: 'woman-in-denim-jacket',
  cream: 'woman-in-oversized-sweater',
  hoodie: 'casual-walker-1',
}

// Meshes in the same GLB can share skeletons, texture sources and materials.
function resources(scene) {
  const all = new Set(),
    bitmaps = new Set()
  scene.traverse((node) => {
    if (!node.isMesh) return
    all.add(node.geometry)
    if (node.skeleton) all.add(node.skeleton)
    for (const material of [node.material].flat()) {
      all.add(material)
      for (const map of Object.values(material)) {
        if (!map?.isTexture) continue
        all.add(map)
        if (map.image?.close) bitmaps.add(map.image)
      }
    }
  })
  for (const bitmap of bitmaps) all.add({ dispose: () => bitmap.close() })
  return all
}

export async function loadCampusModels(art, deferPortraits) {
  if (art.image && art.maps) {
    const atlas = art.image('/models/campus/grove.webp')
    atlas.anisotropy = 1
    atlas.wrapS = atlas.wrapT = T.ClampToEdgeWrapping
    art.maps.grove = atlas
    for (const key of ['camphor', 'ginkgo']) {
      const map = art.image('/models/campus/' + key + '.webp')
      map.anisotropy = 2
      art.maps[key] = map
    }
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const controller = new AbortController()
  const { signal } = controller
  art.keep({ dispose: () => controller.abort() })
  const models = {}
  async function load([key, file]) {
    const path = '/models/campus/' + file + '.glb'
    const request = new AbortController()
    const timeout = setTimeout(() => request.abort(), 12000)
    const cancel = () => request.abort()
    signal.addEventListener('abort', cancel)
    try {
      const response = await fetch(path, { signal: request.signal })
      if (!response.ok) throw new Error(String(response.status))
      const data = await response.arrayBuffer()
      if (signal.aborted) return
      const model = await loader.parseAsync(data, '')
      let valid = true
      model.scene.traverse((node) => {
        if (node.material?.name?.includes('leaves') && !node.material.map) valid = false
      })
      for (const resource of resources(model.scene)) {
        if (signal.aborted || !valid) resource.dispose()
        else art.keep(resource)
      }
      if (!valid) throw new Error('缺少树叶贴图')
      if (!signal.aborted) models[key] = model
    } catch (error) {
      if (!signal.aborted) console.warn('校园模型加载失败', file, error)
    } finally {
      clearTimeout(timeout)
      signal.removeEventListener('abort', cancel)
    }
  }
  // The mid meshes keep the complete skeleton and every outfit. A missing
  // mid mesh still needs a synchronous fallback before the crowd can be built.
  const pending = Object.entries(files).filter(([key]) => key.endsWith('Detail'))
  await Promise.all(
    Object.entries(files)
      .filter(([key]) => !deferPortraits || !key.endsWith('Detail'))
      .map(load),
  )
  if (deferPortraits && !signal.aborted) {
    const background = []
    await Promise.all(
      pending.map((entry) => {
        if (models[entry[0].replace('Detail', 'Mid')]) background.push(entry)
        else return load(entry)
      }),
    )
    // Decode one pack at a time, after the first frame. Let the browser present
    // between parses even if all three responses came from its memory cache.
    deferPortraits(async (deliver) => {
      for (const entry of background) {
        if (signal.aborted) return
        await load(entry)
        if (signal.aborted) return
        const key = entry[0]
        if (models[key]) deliver(key, models[key])
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
    })
  }
  if (!signal.aborted)
    await Promise.all(
      ['denim', 'cream', 'student'].map((kind) => {
        if (!models[kind + 'Detail'] && !models[kind + 'Mid'])
          return load([kind + 'Detail', 'cast-' + kind]).then(() => {
            if (!signal.aborted && !models[kind + 'Detail']) return load([kind + 'Detail', 'people-' + kind])
          })
      }),
    )
  if (!signal.aborted && !landmarkMeshes(models.wutong, ['Platanus', 'Crownplane'])) {
    await load(['wutong', 'wutong'])
  }
  return models
}

// The main tree grows out of the raised bed. Bend all three parts in the same
// space so the lowest branches stay joined to the trunk.
function broadenTrunk(part) {
  const local = part.matrixWorld.clone().invert()
  const geo = part.geometry
  const pos = geo.attributes.position
  const points = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
  const point = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld)
    const y = point.y
    const spread = 1 + 0.47 * Math.exp(-y * 0.45) + 0.24 * Math.exp(-Math.pow((y - 4.8) * 0.51, 2))
    point.x = point.x * spread + 0.39 * Math.sin(y * 0.65)
    point.z = point.z * spread + 0.15 * Math.sin(y * 0.87)
    point.y += 0.31 * Math.sin(point.z * 1.04) * Math.min(1, y / 6)
    point.applyMatrix4(local)
    points.setXYZ(i, point.x, point.y, point.z)
  }
  geo.setAttribute('position', points)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
}

// Backlighting at the edges, cooler green in the shade. Evaluate sunlight per
// vertex to keep the fragment cost down where many layers of leaves overlap.
function foliage(art, source, time, uplight, crown) {
  const mat = art.keep(
    new T.MeshBasicMaterial({
      map: source.map,
      vertexColors: crown,
      alphaTest: crown ? 0.51 : 0.59,
      side: T.DoubleSide,
    }),
  )
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.campusTime = time
    shader.uniforms.uplight = uplight
    shader.vertexShader =
      'uniform float campusTime,uplight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      float spread=length(position.xz);
      float mottling=sin(dot(p,vec3(2.1,3.,.74)))+sin(dot(p,vec3(4.61,.4,2.3)))+.7*sin(dot(p,vec3(-7.,6.,4.)));
      #ifdef USE_COLOR
      float sunlit=smoothstep(-.78,1.63,mottling*.69+.068*spread-.081*position.x-.045*position.z);
      float upper=smoothstep(2.,11.,p.y);
      sunlit*=.65+.35*upper;
      vColor.rgb*=mix(vec3(.24,.34,.43),vec3(5.8,4.26,2.66),sunlit);
      #else
      float sunlit=smoothstep(-.55,1.7,mottling*.73+spread*1.35-position.x*.47);
      vColor*=mix(vec3(.37,.54,.49),vec3(3.57,2.48,1.34),sunlit);
      #endif
      float pool=1.-smoothstep(2.,11.5,distance(p,vec3(1.5,3.45,4.3)));
      vColor.rgb*=1.+uplight*pool*vec3(8.,2.68,.38);
      float gust=sin(p.x*.48+campusTime*1.14)+.42*sin(p.z*1.02+campusTime*1.94);
      transformed.x+=gust*.0049*spread;
      #ifdef USE_COLOR
       float sway=smoothstep(.08,.88,1.-fract(uv.y*3.));
       transformed.z+=sway*(.024*gust+.011*sin(dot(p,vec3(1.8,2.9,1.2))+campusTime*3.6));
      #endif
    `,
      )
  }
  return mat
}

function outskirts() {
  let seed = 2733
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const trees = []
  function put(x, z, r) {
    const size = (0.79 + random() * 0.5) * r
    trees.push({
      bounds: new T.Sphere(new T.Vector3(x, 4.8 * size, z), 9 * size),
      width: size * 0.45,
      height: size * 0.41,
      angle: random() * Math.PI * 2,
      beech: random() < 0.4,
      tone: new T.Color(0xb9c69a).multiplyScalar(0.58 + 0.48 * random()),
    })
  }
  // The access street, treelined edge of the playing field and outer woodland.
  for (const side of [-1, 1]) {
    for (let x = -77; x < 80; x += 7) if (Math.abs(x) > 7 || side === 1) put(x, 81 + side * 10.8, 1.26)
    for (let z = -68; z < 65; z += 8) put(side === 1 ? 69 : -91, z, 1.4)
    for (let x = -72; x < 70; x += 7) put(x, -82 + side * 3 + random() * 3, 1.5)
  }
  for (let i = 0; i < 236; i++) {
    const a = i * 2.4,
      r = 85 + random() * 23
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    if ((z > 69 && z < 92) || (x < -33 && x > -87 && z < -29 && z > -77)) continue
    put(x, z, 1.6)
  }
  return trees
}

// Pre-rendered views of both local models. Rows are plane and beech, seen from the path and from the air.
function distantGrove(world, art, count) {
  const atlas = art.maps?.grove
  if (!atlas) return
  const edge = outskirts()
  count += edge.length
  const geometry = art.keep(new T.PlaneGeometry(1, 1))
  const tiles = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2)
  geometry.setAttribute('tile', tiles)
  const material = art.keep(new T.MeshBasicMaterial({ map: atlas, alphaTest: 0.36 }))
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 tile;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n vMapUv = (vMapUv + tile)*.25;',
      )
  }
  const cards = art.keep(new T.InstancedMesh(geometry, material, count))
  cards.frustumCulled = false
  cards.count = 0
  world.add(cards)
  const basis = new T.Object3D()
  return {
    material,
    begin() {
      cards.count = 0
      return Boolean(atlas.image?.width)
    },
    push(tree, camera) {
      const { center } = tree.bounds
      const dx = camera.position.x - center.x,
        dz = camera.position.z - center.z
      const elevation = Math.atan2(camera.position.y - center.y, Math.hypot(dx, dz))
      const heading = Math.atan2(dx, dz)
      const aerial = elevation > 0.49
      const col = Math.round((heading - tree.angle) / (Math.PI / 2)) & 3
      basis.position.copy(center)
      basis.rotation.set(aerial ? -elevation : 0, heading, 0, 'YXZ')
      basis.scale.set(tree.width * 28, tree.height * 28, 1)
      basis.updateMatrix()
      const i = cards.count++
      cards.setMatrixAt(i, basis.matrix)
      cards.setColorAt(i, tree.farTone || tree.tone)
      tiles.setXY(i, col, 3 - (tree.beech ? 2 : 0) - (aerial ? 1 : 0))
    },
    flush(camera, aerial, frustum) {
      if (aerial && atlas.image?.width)
        for (const tree of edge) if (frustum.intersectsSphere(tree.bounds)) this.push(tree, camera)
      cards.visible = cards.count > 0
      if (!cards.visible) return
      cards.instanceMatrix.needsUpdate = true
      cards.instanceColor.needsUpdate = true
      tiles.needsUpdate = true
    },
  }
}

const treeRadius = { low: 16, balanced: 25, high: 33, ultra: 46 }

export function plantTrees(world, art, trees, models) {
  const time = { value: 0 },
    uplight = { value: 0 }
  const avenue = models.avenue || models.beech || models.plane
  if (!avenue) return false
  // The Blender tree shares the local atlas and normal map with the old tree.
  const atlas = {}
  models.plane?.scene.traverse((node) => {
    if (node.material?.map) atlas[node.material.name] = node.material
  })
  const hero =
    atlas.plane_bark &&
    atlas.plane_leaves &&
    (landmarkMeshes(models.wutong, ['Platanus', 'Crownplane']) ||
      landmarkMeshes(models.wutong, ['Platanus', 'Crown']))
      ? models.wutong
      : null
  const specimens = {}
  for (const key of ['camphor', 'ginkgo']) {
    if (atlas.plane_bark && atlas.plane_leaves && landmarkMeshes(models[key], ['Platanus', 'Crown' + key]))
      specimens[key] = models[key]
  }
  const groups = new Map()
  const cards = distantGrove(world, art, trees.length)
  const leaves = cards ? [cards.material] : []
  const transform = new T.Object3D()
  for (const { x, z, size, main, angle, species } of trees) {
    const specimen = specimens[species]
    const model = main
      ? hero || models.plane || avenue
      : specimen
        ? specimen
        : models.beech && Math.sin(angle * 7) > 0.33
          ? models.beech
          : avenue
    const beech = model === models.beech
    const width = main ? 1.19 : (0.44 + 0.045 * Math.cos(angle * 5)) * size
    const height = main
      ? 0.73
      : (specimen ? (species === 'ginkgo' ? 0.62 : 0.465) : beech ? 0.39 : 0.43) * size
    transform.scale.set(width, height, width * 0.96)
    transform.rotation.y = main ? 2.1 : angle
    transform.position.set(x, main ? 0.39 : -0.045, z)
    transform.updateMatrix()
    if (main && hero) transform.matrix.identity()
    if (specimen) {
      // Give the avenue a clear sight line, including the low aerial view.
      const avenue = z > 20 && Math.abs(x) < 9
      const spread = avenue ? (species === 'ginkgo' ? 0.69 : 0.84) : 1
      const r = size * spread * (0.94 + 0.07 * Math.cos(angle * 3))
      transform.scale.set(
        r,
        size * (0.94 + 0.06 * Math.sin(5 * angle)) * (avenue ? 0.84 : 1),
        size * spread * 1.015,
      )
      transform.updateMatrix()
    }
    const tone = new T.Color(main ? 0xffe1a1 : 0xeff2e8)
    tone.multiplyScalar(main ? 1.09 : 0.72 + 0.21 * Math.sin(angle * 4))
    if (!main && angle < 1.1) tone.multiply(new T.Color(0xffcb72))
    const center = new T.Vector3(x, transform.position.y + (beech ? 12.5 : 11) * height, z)
    const bounds = new T.Sphere(center, Math.max(14 * height, 12 * width))
    if (specimen)
      tone
        .setHex(species === 'ginkgo' ? 0xe9f7bb : 0xfff0d6)
        .multiplyScalar(0.71 + 0.145 * Math.sin(angle * 4))
    if (!groups.has(model)) groups.set(model, { items: [], parts: [] })
    groups.get(model).items.push({
      main,
      specimen: !!specimen,
      angle: transform.rotation.y,
      farTone: specimen && species === 'ginkgo' ? tone.clone().multiply(new T.Color(1.88, 0.92, 0.42)) : null,
      width,
      height,
      beech,
      bounds,
      tone,
      matrix: transform.matrix.clone(),
      detailed: true,
    })
  }
  const leafDepth = art.keep(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))
  leafDepth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      'if (diffuseColor.a < .955) discard;',
    )
  }
  // A folded leaf cluster represents many small leaves. Thin the overlapping
  // layers only in the cached depth pass so gaps admit shafts of sunlight.
  const canopyDepth = art.keep(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))
  canopyDepth.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 branchPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbranchPoint=position;')
    shader.fragmentShader =
      'varying vec3 branchPoint;\n' +
      shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
      vec3 patchCoord=branchPoint*vec3(6.,4.,7.);
      float cluster=sin(patchCoord.x+patchCoord.z)+sin(patchCoord.y-patchCoord.x*.8)+.7*sin(patchCoord.z*2.-patchCoord.y);
      if (diffuseColor.a < .96 || cluster < .22) discard;
    `,
      )
  }
  const matrix = new T.Matrix4()
  // Visible trees occupy a contiguous prefix in each instance buffer. The
  // cached sun shadow still sees the entire grove, even behind the camera.
  function compact(group) {
    const { items, parts } = group
    for (const { mesh, local, leaf } of parts) {
      let n = 0,
        end = items.length
      for (const tree of items) {
        const i = tree.detailed ? n++ : --end
        mesh.setMatrixAt(i, matrix.multiplyMatrices(tree.matrix, local))
        if (leaf) mesh.setColorAt(i, tree.tone)
      }
      mesh.count = group.count = n
      mesh.instanceMatrix.needsUpdate = true
      if (leaf) mesh.instanceColor.needsUpdate = true
    }
  }
  for (const [model, group] of groups) {
    model.scene.updateMatrixWorld(true)
    model.scene.traverse((part) => {
      if (!part.isMesh) return
      const planted = part.material.name.startsWith('Crown')
      const custom = model === hero || model === specimens.camphor || model === specimens.ginkgo
      const leaf = custom ? planted : part.material.name.includes('leaves')
      const source = custom ? (leaf ? atlas.plane_leaves : atlas.plane_bark) : part.material
      const material = leaf ? foliage(art, source, time, uplight, custom) : art.keep(source.clone())
      if (leaf) {
        const key = part.material.name.slice(5)
        if (art.maps?.[key] && (key === 'camphor' || key === 'ginkgo')) {
          const map = art.maps[key]
          if (map.image?.width) material.map = map
          else
            material.onBeforeRender = () => {
              if (map.image?.width) material.map = map
            }
        }
        leaves.push(material)
      } else {
        material.envMapIntensity = 0.78
        if (custom) {
          material.vertexColors = true
          if (model === hero) {
            material.color.setRGB(1.55, 1.24, 0.92)
            material.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <map_fragment>',
                `
                #include <map_fragment>
                vec3 vein=texture2D(map,vMapUv*vec2(5.7,2.8)).rgb;
                diffuseColor.rgb*=vec3(.64,.63,.6)+vein*1.15;
              `,
              )
            }
          } else {
            material.map = art.maps?.bark || source.map
            material.color.setHex(0x99867a)
          }
        } else material.color.setRGB(1.49, 1.19, 0.92)
      }
      if (model === models.plane && group.items.length === 1 && group.items[0].main) broadenTrunk(part)
      const mesh = art.keep(new T.InstancedMesh(part.geometry, material, group.items.length))
      mesh.castShadow = true
      mesh.receiveShadow = !leaf
      mesh.frustumCulled = false
      if (leaf) mesh.customDepthMaterial = model === hero ? canopyDepth : leafDepth
      mesh.onBeforeShadow = () => {
        mesh.count = group.items.length
      }
      mesh.onAfterShadow = () => {
        mesh.count = group.count
      }
      group.parts.push({ mesh, local: part.matrixWorld, leaf })
      world.add(mesh)
    })
    compact(group)
  }
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    lastProjection = new T.Matrix4()
  let lastQuality, lastMode, lastLoaded
  function update(seconds, camera, aerial = false, quality = 'balanced') {
    time.value = seconds
    if (!camera) return
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const loaded = Boolean(art.maps?.grove?.image?.width)
    if (
      lastProjection.equals(projection) &&
      lastQuality === quality &&
      lastMode === aerial &&
      lastLoaded === loaded
    )
      return
    lastProjection.copy(projection)
    lastQuality = quality
    lastMode = aerial
    lastLoaded = loaded
    frustum.setFromProjectionMatrix(projection)
    const useCards = cards?.begin()
    const radius = treeRadius[quality] ?? treeRadius.balanced
    const lowPass = aerial && camera.position.y < 38 && quality !== 'low'
    for (const group of groups.values()) {
      let dirty = false
      for (const tree of group.items) {
        const visible = frustum.intersectsSphere(tree.bounds)
        const limit =
          (tree.main
            ? 80
            : tree.specimen
              ? radius * (aerial ? 1.42 : 1.55)
              : lowPass
                ? radius * 1.18
                : radius) + (tree.detailed ? 2 : 0)
        const detailed =
          visible &&
          (!useCards ||
            (tree.main && aerial && quality !== 'low') ||
            ((!aerial || lowPass) && tree.bounds.center.distanceToSquared(camera.position) < limit * limit))
        if (detailed !== tree.detailed) {
          tree.detailed = detailed
          dirty = true
        }
        if (visible && !detailed) cards.push(tree, camera)
      }
      if (dirty) compact(group)
    }
    cards?.flush(camera, aerial, frustum)
  }
  update.setTimeOfDay = (mode) => {
    uplight.value = mode === 'night' ? 1 : 0
    for (const material of leaves) {
      if (mode === 'night') material.color.setRGB(0.087, 0.14, 0.25)
      else if (mode === 'dawn') material.color.setRGB(0.96, 0.87, 0.79)
      else if (mode === 'dusk') material.color.setRGB(0.88, 0.53, 0.4)
      else material.color.setRGB(1, 1, 1)
    }
  }
  return update
}
