import { stairGardens, elevation } from './grounds.mjs'
import * as T from 'three'
import { TAU, randomSequence } from './layout.mjs'
import { nearby } from './site.js'
import { roseGarden } from './gardenAreas.mjs'
import { canopy, waterline, woodlandFloor, shoreStones } from './planting.mjs'

// Additional atlas cells share the bed-flower material. Petals are painted
// neutral so that each instance can have its own colour without tinting leaves.
function blossomTile(ctx, tile, rand) {
  const cherry = tile === 1,
    camellia = tile === 2
  ctx.save()
  ctx.translate(384 * tile, 0)
  ctx.beginPath()
  ctx.rect(0, 0, 384, 384)
  ctx.clip()
  for (let i = 0; i < (cherry ? 82 : 57); i++) {
    const a = i * 2.4,
      r = Math.sqrt(rand())
    const x = 192 + Math.cos(a) * 132 * r,
      y = 201 + Math.sin(a) * 121 * r
    for (let j = 0; j < (cherry ? 7 : 23); j++) {
      const u = x + rand() * 62 - 31,
        v = y + rand() * 59 - 29,
        angle = a + rand() * 2
      const size = (camellia ? 13 : 8) + rand() * 8
      const light = Math.floor(42 + rand() * 51 + (310 - v) * 0.21)
      ctx.fillStyle =
        'rgb(' +
        Math.floor(light * (camellia ? 0.46 : 0.63)) +
        ',' +
        light +
        ',' +
        Math.floor(light * (camellia ? 0.54 : 0.34)) +
        ')'
      ctx.beginPath()
      ctx.ellipse(u, v, size, size * 0.48, angle, 0, TAU)
      ctx.fill()
      if (camellia) {
        ctx.fillStyle = 'rgba(222,239,181,.24)'
        ctx.beginPath()
        ctx.ellipse(u, v, size * 0.85, 1.1, angle, 0, TAU)
        ctx.fill()
      }
    }
    if (y > (cherry ? 298 : 257) || (!cherry && rand() < 0.6)) continue
    for (let j = 0; j < (cherry ? 8 : 1); j++) {
      const u = x + rand() * 53 - 26,
        v = y + rand() * 51 - 26
      const size = (cherry ? 3.3 : camellia ? 7.1 : 10.5) * (1 + rand() * 0.6)
      const n = cherry ? 5 : camellia ? 12 : 19
      for (let k = 0; k < n; k++) {
        const angle = a + k * 2.4,
          radial = cherry ? 0.87 : 1 - k / n
        const q = u + Math.cos(angle) * size * radial,
          t = v + Math.sin(angle) * size * radial
        const light = Math.floor(175 + rand() * 65 + 15 * radial)
        ctx.fillStyle = 'rgb(' + light + ',' + (light - 11) + ',' + (light - 6) + ')'
        ctx.beginPath()
        ctx.ellipse(
          q,
          t,
          size * (cherry ? 1 : 0.77),
          size * (cherry ? 0.69 : 0.35),
          angle + (cherry ? 0 : 1.57),
          0,
          TAU,
        )
        ctx.fill()
      }
      ctx.fillStyle = tile === 3 ? '#ad5435' : '#ffcd57'
      ctx.beginPath()
      ctx.arc(u, v, size * (camellia ? 0.39 : 0.23), 0, TAU)
      ctx.fill()
    }
  }
  ctx.restore()
}

function flowerMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 4 * 384
  canvas.height = 384
  const ctx = canvas.getContext('2d')
  const rand = randomSequence(218)
  for (let i = 0; i < 1150; i++) {
    const a = rand() * TAU,
      r = Math.sqrt(rand())
    const x = 192 + Math.cos(a) * 164 * r,
      y = 206 + Math.sin(a) * 127 * r
    const bloom = rand() > 0.43 && i > 620 && y < 283
    const color = bloom
      ? ['#fff3ef', '#ddc1ba', '#c5b6b3', '#fff5f3', '#e1d3c9']
      : ['#809738', '#435222', '#647a25', '#324919', '#566a21']
    ctx.fillStyle = color[Math.floor(rand() * color.length)]
    ctx.beginPath()
    if (bloom) {
      const size = 3 + rand() * 4.5
      for (let j = 0; j < 5; j++) {
        const angle = a + (j * TAU) / 5
        const u = x + Math.cos(angle) * size,
          v = y + Math.sin(angle) * size
        ctx.moveTo(u, v)
        ctx.ellipse(u, v, size, size * 0.71, angle, 0, TAU)
      }
      ctx.fill()
      ctx.fillStyle = '#dec67c'
      ctx.beginPath()
      ctx.arc(x, y, size * 0.53, 0, TAU)
    } else ctx.ellipse(x, y, 7 + rand() * 10, 5 + rand() * 4, rand() * TAU, 0, TAU)
    ctx.fill()
  }
  for (const tile of [1, 2, 3]) blossomTile(ctx, tile, rand)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// One atlas for woody shrubs. Draw the back leaves first so the perimeter
// stays irregular while the lower and interior branches remain in shade.
function shrubMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const ctx = canvas.getContext('2d')
  const random = randomSequence(695)
  for (let i = 0; i < 1900; i++) {
    const a = random() * TAU
    const r = Math.sqrt(random()) * (0.87 + 0.061 * Math.cos(a * 8) + 0.06 * Math.sin(a * 5))
    const x = 192 + Math.cos(a) * r * 182,
      y = 211 + Math.sin(a) * r * 155
    const l = Math.floor(48 + random() * 68 + (300 - y) * 0.29 + i * 0.021)
    ctx.fillStyle = 'rgb(' + l + ',' + Math.floor(l * 1.12) + ',' + Math.floor(l * 0.67) + ')'
    ctx.beginPath()
    ctx.ellipse(x, y, 4 + random() * 6, 2 + random() * 2.7, a + (random() - 0.5) * 2.7, 0, TAU)
    ctx.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Handfuls of curved leaves growing around shrub margins at walking distance.
function groundCover(reed = false) {
  const rand = randomSequence(124)
  const geo = new T.BufferGeometry()
  const v = [],
    colors = []
  for (let i = 0; i < (reed ? 14 : 17); i++) {
    const a = i * 2.4,
      r = 0.11 + 0.31 * rand(),
      h = (reed ? 0.55 : 0.16) + 0.39 * rand(),
      width = reed ? 0.025 : 0.038
    const root = [r * 0.32 * Math.cos(a), 0, r * 0.32 * Math.sin(a)]
    const mid = (w) => [r * Math.cos(a) - w * Math.sin(a), h * 0.81, r * Math.sin(a) + w * Math.cos(a)]
    const tip = [r * 1.42 * Math.cos(a), h * (reed ? 1.12 : 0.74), r * 1.42 * Math.sin(a)]
    v.push(...root, ...mid(-width), ...mid(width), ...mid(width), ...mid(-width), ...tip)
    colors.push(
      0.043,
      0.082,
      0.016,
      0.21,
      0.36,
      0.064,
      0.136,
      0.24,
      0.042,
      0.136,
      0.24,
      0.042,
      0.21,
      0.36,
      0.064,
      0.37,
      0.51,
      0.12,
    )
    if (reed && i % 5 === 0) {
      const [x, y, z] = tip
      const u = 0.029 * Math.sin(a),
        w = 0.029 * Math.cos(a)
      v.push(x - u, y, z + w, x + u, y, z - w, x + 0.07, y + 0.16, z)
      colors.push(0.42, 0.4, 0.16, 0.75, 0.64, 0.29, 0.91, 0.81, 0.59)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const up = new Float32Array(v.length)
  for (let i = 1; i < up.length; i += 3) up[i] = 1
  geo.setAttribute('normal', new T.BufferAttribute(up, 3))
  return geo
}

// Cards use an upright tuft normal on both sides, so the grass receives tree
// shadows without a striped black backside when viewed from the other bank.
// Leaf cards retain their dark undersides. The height within the plant and
// the atlas luminance pick out the outer sprays that collect fresh snow.
function frostLeaves(shader, height) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <alphatest_fragment>',
    `
    #include <alphatest_fragment>
    if (climateSurface.y>.01) {
      float value=dot(diffuseColor.rgb,vec3(.26,.64,.10));
      float top=smoothstep(.08,.94,${height});
      float rim=smoothstep(.035,.26,value);
      float snow=smoothstep(.52,1.16,.56*top+.49*rim+.41*climateSurface.y);
      vec3 frost=vec3(.61,.732,.85)*(.37+.39*top+.38*rim);
      diffuseColor.rgb=mix(diffuseColor.rgb,frost,snow*climateSurface.y*.94);
    }
  `,
  )
}

function grassMaterial() {
  const material = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      vColor.rgb=mix(vColor.rgb,vec3(.57,.69,.78),climateSurface.y*smoothstep(.08,.98,position.y));
      vec2 base=instanceMatrix[3].xz;
      float sway=sin(dot(base,vec2(.85,.52))-climateWind.x*2.16);
      float bend=climateWind.y*max(position.y,0.)*max(position.y,0.)*(.17+.32*sway);
      gl_Position+=projectionMatrix*viewMatrix*vec4(bend,-.14*abs(bend),bend*.33,0.);
    `,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;',
    )
  }
  return material
}

// A sparse forked stem with a shared root pivot. Crown spray cards overlap
// the tips and use the same node pattern, even on the smaller potted plants.
const forks = Array.from({ length: 9 }, (_, i) => {
  const a = 2.4 * i,
    r = 0.37 - 0.031 * i
  return [r * Math.sin(a), 0.56 + 0.038 * i + 0.038 * Math.sin(5 * i), r * Math.cos(a)]
})
function shrubFrame() {
  const coords = []
  function limb(start, end, base, top) {
    const delta = end.clone().sub(start).normalize()
    const u = new T.Vector3(1, 0, 0).cross(delta).normalize(),
      v = delta.clone().cross(u)
    function rim(center, r, i) {
      const a = (i * TAU) / 5
      return center
        .clone()
        .addScaledVector(u, Math.cos(a) * r)
        .addScaledVector(v, Math.sin(a) * r)
        .toArray()
    }
    for (let i = 0; i < 5; i++) {
      const a = rim(start, base, i),
        b = rim(start, base, i + 1)
      const c = rim(end, top, i),
        d = rim(end, top, i + 1)
      coords.push(...a, ...b, ...c, ...c, ...b, ...d)
    }
  }
  const trunk = (y) => new T.Vector3(y * 0.065, y, -y * 0.032)
  limb(trunk(-0.032), trunk(0.59), 0.036, 0.012)
  for (const [x, y, z] of forks) {
    const elbow = new T.Vector3(0.6 * x, y * 0.62, 0.74 * z)
    limb(trunk(y * 0.37), elbow, 0.014, 0.009)
    limb(elbow, new T.Vector3(x, y, z), 0.009, 0.004)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.computeVertexNormals()
  return geo
}

// Small papery bracts in threes on an irregular leaf silhouette. One shared
// texture and varied instance colours avoid assigning a material per flower.
function bractMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d'),
    rand = randomSequence(578)
  function pointed(x, y, a, size, fill) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(size * 0.28, -size * 0.55, size, 0)
    ctx.quadraticCurveTo(size * 0.38, size * 0.73, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  for (let i = 0; i < 54; i++) {
    const a = 2.4 * i,
      r = 96 * Math.sqrt(rand())
    const X = 128 + Math.cos(a) * r,
      Y = 125 + Math.sin(a) * r * 0.83
    for (let j = 0; j < 14; j++) {
      const x = X + rand() * 34 - 17,
        y = Y + rand() * 34 - 17
      const l = Math.round(69 + rand() * 81 + (160 - y) * 0.34)
      pointed(
        x,
        y,
        a + rand() * 4,
        11 + rand() * 14,
        'rgb(' + Math.round(0.66 * l) + ',' + l + ',' + Math.round(0.31 * l) + ')',
      )
    }
    if (rand() < 0.22 || Y > 183) continue
    for (let j = 0; j < 7; j++) {
      const x = X + rand() * 34 - 17,
        y = Y + rand() * 34 - 17
      const s = 7 + rand() * 11
      for (let k = 0; k < 3; k++) {
        const l = Math.floor(153 + rand() * 102)
        pointed(x, y, a + j + (k * TAU) / 3, s, 'rgb(' + l + ',' + l + ',' + l + ')')
      }
      ctx.fillStyle = '#fff6bc'
      ctx.fillRect(x - 1, y - 1, 2.3, 2.3)
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Align the local X axis uphill. The Y scale of a flat shadow plane is
// otherwise unused, so it can carry the grade in the existing shadow batch.
function hillsideShadow(x, y, z, width) {
  const dx = elevation(x + 0.5, z) - elevation(x - 0.5, z)
  const dz = elevation(x, z + 0.5) - elevation(x, z - 0.5)
  return [x, y + 0.036, z, width, 1 + Math.hypot(dx, dz), width * 0.93, Math.atan2(-dz, dx)]
}

function floweringShrubs(group, sites, clumps, leaves, shadows, cluster) {
  const frames = [],
    pots = [],
    flowers = [],
    rand = randomSequence(1097)
  const tints = [0xd72562, 0xda2982, 0xec587f, 0xb52867, 0xea578d]
  const camellias = [0xe45265, 0xc52c41, 0xffc7bd, 0xe2819a]
  const roses = [0xffbf55, 0xd9344a, 0xe76e83, 0xe33852, 0xff9d72]
  for (const { x, y, z, height, a, pot, species } of sites) {
    const base = y + (pot ? 0.45 : 0)
    const h = height
    if (species === 'camellia' || species === 'rose') {
      const rose = species === 'rose'
      const colors = rose ? roses : camellias
      const tint = colors[Math.floor(rand() * colors.length)]
      const w = h * (rose ? 1.05 : 1.19)
      clumps.push([x, y + 0.39 * h, z, w * 0.255, h * 0.28, w * 0.237, a, rose ? 0x446135 : 0x35583a])
      cluster(x, z, y + 0.5 * h, w * 1.13, tint, 1.22 * h, rose ? 3 : 2)
      for (const side of [-1, 1]) {
        const dx = Math.sin(a) * side * 0.27 * w
        const dz = Math.cos(a) * side * 0.27 * w
        const scale = 0.54 + 0.14 * Math.sin(30 * a + side)
        cluster(x + dx, z + dz, y + (0.31 + scale * 0.2) * h, w * 0.71, tint, scale * h, rose ? 3 : 2)
      }
      if (!rose) shadows.push(hillsideShadow(x, y, z, 1.75 * w))
      continue
    }
    if (pot) pots.push([x, y + 0.21, z, 1, 1, 1, a, 0xa1937c])
    frames.push([x, base, z, h, h, h, a])
    if (species === 'cherry') shadows.push(hillsideShadow(x, y, z, 1.17 * h))
    else shadows.push([x, y + 0.043, z, 1.65 * h, 1, 1.5 * h, a])
    const tint = tints[Math.floor(rand() * tints.length)]
    for (const [u, v, d] of forks) {
      const X = x + h * (u * Math.cos(a) + d * Math.sin(a)),
        Z = z + h * (d * Math.cos(a) - u * Math.sin(a))
      const Y = base + h * v,
        size = h * (0.42 + rand() * 0.25),
        twist = rand() * TAU
      if (species === 'cherry') {
        cluster(X, Z, Y, size * 1.13, rand() < 0.4 ? 0xeaa2b8 : 0xffd8dc, size * 0.93, 1)
        // Stagger smaller sprays at the tips. A solid fill reads as fruit
        // against a light, backlit crown.
        cluster(X + u * size * 0.84, Z + d * size * 0.84, Y - h * 0.06, size * 0.71, 0xfccbd6, size * 0.55, 1)
        leaves.push([X, Y - 0.06 * h, Z, size * 0.91, size * 0.64, 1, twist, 0x868b42])
        continue
      }
      clumps.push([X, Y - 0.055 * h, Z, size * 0.29, size * 0.24, size * 0.32, a, 0x537432])
      leaves.push([X, Y - 0.05 * h, Z, size * 1.25, size, 1, twist + 0.5, 0x739841])
      for (let i = 0; i < 3; i++)
        flowers.push([
          X,
          Y + 0.017 * h,
          Z,
          size,
          size * 0.94,
          1,
          twist + (i * Math.PI) / 3,
          rand() < 0.21 ? 0xf581ad : tint,
        ])
    }
  }
  const petals = new T.MeshBasicMaterial({ map: bractMap(), side: T.DoubleSide, alphaTest: 0.41 })
  petals.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      'if(abs(diffuseColor.r-diffuseColor.b)<.05) diffuseColor.rgb*=vColor.rgb;',
    )
    frostLeaves(shader, 'vMapUv.y')
  }
  const range = [72, 110, 156]
  const wood = nearby(group, shrubFrame(), new T.MeshLambertMaterial({ color: 0x745337 }), frames, range)
  const potsBatch = nearby(
    group,
    new T.CylinderGeometry(0.49, 0.32, 0.51, 12),
    new T.MeshLambertMaterial(),
    pots,
    range,
    true,
  )
  const flowersBatch = nearby(group, new T.PlaneGeometry(), petals, flowers, range, true)
  return (person, level) => {
    wood(person, level)
    potsBatch(person, level)
    flowersBatch(person, level)
  }
}

export function garden(group, layout, maps) {
  const flowers = [],
    shadows = []
  const rand = randomSequence(917)
  function cluster(x, z, y, size, tint, height = size * 0.78, tile = 0) {
    const a = rand() * TAU
    for (let i = 0; i < 3; i++) flowers.push([x, y, z, size, height, tile + 1, a + (i * Math.PI) / 3, tint])
  }
  for (const [x, z] of layout.urns ?? []) {
    cluster(x, z, 1.06, 1.2, Math.sin(x * 3.6 + z) < 0 ? 0xcd2137 : 0xee3046, 0.64)
    shadows.push([x, 0.082, z, 1.9, 1, 1.6, 0])
  }
  // Low foliage uses shaded clumps and cutout leaves along their outline.
  const clumps = [],
    leaves = [],
    blades = woodlandFloor(layout.trees, layout.pits).concat(layout.bankGrass)
  for (const [x, y, z, w, h, d, a, t] of layout.bushes) {
    // The red tips on the evergreen hedges continue across adjacent plants.
    const bronze = z < -80 && Math.sin(x * 0.17 + z * 0.26) + Math.cos(x * 0.29 - z * 0.13) > 1.16
    const color = bronze ? 0x735032 : [0x687b42, 0x4e693c, 0x788643, 0x465e38][Math.floor(t * 4)]
    clumps.push([x, y, z, w * 0.3, h * 0.255, d * 0.31, a, color])
    for (let i = 0; i < 3; i++)
      leaves.push([
        x,
        y + 0.096,
        z,
        w * 1.57,
        h * 1.51,
        1,
        a + (i * Math.PI) / 3,
        bronze ? 0xd8865c : [0x92ae67, 0x6b9954, 0xb2be65, 0x639151][Math.floor(t * 4)],
      ])
    if (t > 0.27)
      blades.push([
        x + Math.sin(a) * w * 0.56,
        y - 0.36 * d + 0.018,
        z + Math.cos(a) * w * 0.56,
        d,
        1.08 * d,
        d,
        a,
        0xffffff,
      ])
    if (y < 1.04) shadows.push([x, 0.067, z, w * 1.9, 1, d * 1.85, a])
  }
  // Fine stipple breaks up the silhouette and colour of the leaf clusters.
  const brush = new T.MeshLambertMaterial()
  brush.onBeforeCompile = (shader) => {
    shader.uniforms.leafNoise = { value: maps.hill }
    shader.vertexShader =
      'varying vec3 leafPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      leafPos=position;
      transformed*=1.+.077*sin(position.x*136.+position.y*193.+position.z*82.);
    `,
      )
    shader.fragmentShader =
      'varying vec3 leafPos;uniform sampler2D leafNoise;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float pat=texture2D(leafNoise,vec2(leafPos.x+.62*leafPos.z,leafPos.y-.32*leafPos.z)*.21).r;
      diffuseColor.rgb*=clamp(.26+3.8*pat,.24,1.22)*(.67+.36*leafPos.y);
      float snow=climateSurface.y*smoothstep(.34,1.14,leafPos.y+.37*climateSurface.y+pat-.3);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.70,.78)*(.68+pat),snow);
    `,
      )
  }
  // A small amount of leaf litter gathers inside tree rings. Reuse one
  // curled leaf and keep a single batch for the whole walk.
  const litterRand = randomSequence(830)
  const fallen = []
  for (const [x, z, a, size] of layout.pits) {
    const start = a + litterRand() * TAU
    for (let i = 0; i < 8; i++) {
      const ang = start + litterRand() * 3.42
      const radius = size * (0.43 + litterRand() * 0.18)
      const len = 0.084 + litterRand() * 0.086
      fallen.push([
        x + radius * Math.sin(ang),
        elevation(x, z) + 0.25,
        z + radius * Math.cos(ang),
        len,
        0.011,
        len,
        ang + litterRand() * TAU,
        [0x94683e, 0xa0804b, 0x817739, 0xb88554][i % 4],
      ])
    }
  }
  const litter = new T.BufferGeometry()
  litter.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, -0.5, 0.17, 0.23, -0.08, 0.12, 0.33, 0.23, 0, 0.74, 0.5, -0.15, 0.2, 0.16, -0.17, 0.28, -0.12,
        0, 0.8, 0.0,
      ],
      3,
    ),
  )
  litter.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0])
  litter.computeVertexNormals()
  const litterBatch = nearby(group, litter, new T.MeshLambertMaterial(), fallen, [4, 9, 17])
  const bladeBatch = nearby(group, groundCover(), grassMaterial(), blades, [9, 19, 33])
  const reedBatch = nearby(group, groundCover(true), grassMaterial(), waterline(), [28, 46, 70])
  // Populate the raised beds before nearby() indexes the final instance arrays.
  for (const { x, z, w, d, a, y } of stairGardens) {
    for (let i = 0; i < 13; i++) {
      const u = (rand() - 0.5) * (w - 0.24),
        v = (rand() - 0.5) * (d - 0.26)
      const X = x + u * Math.cos(a) + v * Math.sin(a),
        Z = z + v * Math.cos(a) - u * Math.sin(a)
      clumps.push([X, y + 0.24, Z, 0.51, 0.35, 0.43, a, i % 3 === 0 ? 0x568039 : 0x709438])
      for (const turn of [0, 2.1, 4.2])
        leaves.push([X, y + 0.32, Z, 1.38, 1.08, 1, a + turn, i % 3 === 0 ? 0x88a455 : 0x9fc24f])
    }
  }
  const { blocks, roses } = roseGarden(layout.roseWall)
  const wallBatch = nearby(
    group,
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ map: maps.stone }),
    blocks,
    [73, 101, 147],
    true,
  )
  const shrubBatch = floweringShrubs(group, [...layout.blooms, ...roses], clumps, leaves, shadows, cluster)
  const stoneBatch = nearby(
    group,
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ map: maps.stone }),
    shoreStones(),
    [30, 58, 89],
  )
  // The finer leaf cards carry the silhouette. The dense, shaded interior
  // uses only twenty triangles per plant, including in the near field.
  const clump = new T.IcosahedronGeometry(1, 0)
  // Project the light over the canopy, independent of the coarse facets.
  clump.setAttribute('normal', clump.attributes.position.clone())
  const clumpBatch = nearby(group, clump, brush, clumps, [66, 94, 135])
  const shoots = new T.MeshBasicMaterial({ map: shrubMap(), side: T.DoubleSide, alphaTest: 0.38 })
  shoots.onBeforeCompile = (shader) => frostLeaves(shader, 'vMapUv.y')
  const leafBatch = nearby(group, new T.PlaneGeometry(), shoots, leaves, [45, 88, 132])
  for (const { x, z, w, d, a } of layout.beds) {
    for (let i = -w / 2 + 0.45; i < w / 2; i += 0.66)
      for (let j = -d / 2 + 0.42; j < d / 2; j += 0.71) {
        cluster(
          x + i * Math.cos(a) + j * Math.sin(a),
          z + j * Math.cos(a) - i * Math.sin(a),
          0.51 + rand() * 0.13,
          0.85 + rand() * 0.4,
          z < 100 ? (Math.abs(i) < w * 0.25 ? 0xffda28 : 0xf22474) : 0xe62e43,
        )
      }
    shadows.push([x, 0.079, z, w * 1.7, 1, d * 1.7, a])
  }
  const petals = new T.MeshBasicMaterial({ map: flowerMap(), alphaTest: 0.47, side: T.DoubleSide })
  petals.onBeforeCompile = (shader) => {
    // Plane vertices have z=0. Store the atlas column in their unused depth
    // scale so nearby() can move complete cells without a second attribute.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
       float tile = floor(length(instanceMatrix[2].xyz)+0.5)-1.;
       vMapUv.x = (vMapUv.x + tile)*0.25;`,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      'if (diffuseColor.r > diffuseColor.g && diffuseColor.b > .31) diffuseColor.rgb *= vColor.rgb;',
    )
    frostLeaves(shader, 'vMapUv.y')
  }
  const flowerBatch = nearby(group, new T.PlaneGeometry(), petals, flowers, [73, 101, 147])
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(64, 64, 1, 64, 64, 63)
  shade.addColorStop(0, 'rgba(36,26,12,.52)')
  shade.addColorStop(0.55, 'rgba(45,39,18,.21)')
  shade.addColorStop(1, 'rgba(54,41,14,0)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 128, 128)
  for (const [key, x, z, a] of layout.placements) {
    if (key === 'Palm' || key === 'Lamp')
      shadows.push([x, 0.082, z, key === 'Palm' ? 5 : 2, 1, key === 'Palm' ? 5 : 2, a])
    else if (key === 'Bench' || key === 'Bin')
      shadows.push([x, 0.096, z, key === 'Bench' ? 3.8 : 1.55, 1, 1.55, a])
    else if (key === 'Gate')
      for (const s of [-1, 1]) for (const u of [11.9, 19.3]) shadows.push([s * u, 0.079, z, 8, 1, 15, a])
    else if (key === 'Motto') shadows.push([x, 0.081, z, 19, 1, 7, a])
    else if (key === 'Shuttle' || key === 'Stop') shadows.push([x, 0.081, z, 14, 1, 9, a])
  }
  for (const { x, z, y, scale, outer } of layout.trees) {
    if (!outer && y === 0)
      shadows.push([x, 0.224, z, 10 * scale, 1, 10 * scale, 0], [x, 0.224, z, 3.5 * scale, 1, 3.5 * scale, 0])
  }
  for (const pad of layout.pads) shadows.push([pad.x, 0.088, pad.z, pad.w * 1.8, 1, pad.d * 1.72, pad.a])
  const contact = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  })
  contact.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float grade = instanceMatrix[1].y;
       transformed.y += position.x*length(instanceMatrix[0].xyz)*(grade-1.)/grade;`,
    )
  }
  const shadowBatch = nearby(
    group,
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    contact,
    shadows,
    [54, 86, 111],
  )
  return (person, level) => {
    shrubBatch(person, level)
    wallBatch(person, level)
    stoneBatch(person, level)
    litterBatch(person, level)
    bladeBatch(person, level)
    reedBatch(person, level)
    flowerBatch(person, level)
    clumpBatch(person, level)
    leafBatch(person, level)
    shadowBatch(person, level)
  }
}

// Blender exports a new corner for every face color and AO value. Smooth only
// coincident stem normals, leaving those corner colors and all UV seams intact.
// Both integer Meshopt coordinates and the original metre mesh are supported.
export function smoothStemNormals(geometry) {
  const { position, normal } = geometry.attributes
  if (!normal || !position) return
  const sums = new Map()
  const corners = []
  const n = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    const key = position.getX(i) + ',' + position.getY(i) + ',' + position.getZ(i)
    if (!sums.has(key)) sums.set(key, new T.Vector3())
    corners.push(sums.get(key).add(n.fromBufferAttribute(normal, i)))
  }
  for (const sum of sums.values()) sum.normalize()
  for (let i = 0; i < corners.length; i++) {
    const sum = corners[i]
    if (sum.lengthSq() > 0.9) normal.setXYZ(i, sum.x, sum.y, sum.z)
  }
  normal.needsUpdate = true
}

// Catch a little sunlight on the underside of palm leaves. Lambert normals
// point at the viewer on double-sided blades, the sun direction is view-space.
export function tunePalmFronds(material) {
  material.userData.windFrond = true
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float frondWeight; varying float frondSnow;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vec3 worldLeaf=(instanceMatrix*vec4(position,1.)).xyz;
      float air=sin(climateWind.x*1.41-dot(worldLeaf,vec3(.44,.23,.29)));
      float lift=sin(climateWind.x*2.03-dot(worldLeaf,vec3(.28,.1,.57)));
      frondSnow=climateSurface.y*smoothstep(0.,.38,frondWeight)*(.78-.46*frondWeight);
      vec3 delta=frondWeight*climateWind.y*vec3(.14+.18*air,.24*lift+.18*air,.135*air);
      gl_Position+=projectionMatrix*viewMatrix*vec4(delta,0.);
    `,
      )
    shader.fragmentShader =
      'varying float frondSnow;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.68,.75),frondSnow);',
        )
        .replace(
          '#include <opaque_fragment>',
          `#if NUM_DIR_LIGHTS > 0
        vec3 sunDir = directionalLights[0].direction;
        float transmission = max(0.,-dot(normal,sunDir));
        float towardLight = max(0.,dot(sunDir,-normalize(vViewPosition)));
        outgoingLight += diffuseColor.rgb * vec3(.52,.56,.21) * transmission *
          (.58+.75*towardLight*towardLight)*climateDay.x*(1.-climateWeather.x);
      #endif
      #include <opaque_fragment>`,
        )
  }
}

// The bark and the separately modelled buttress roots share world-space grain
// and the same irregular paint line. Only street trees are whitewashed.
export function barkShader(map) {
  return (shader) => {
    shader.uniforms.roughBark = { value: map }
    shader.vertexShader =
      'varying vec4 barkPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      barkPos.xyz=(instanceMatrix*vec4(position,1.)).xyz;
      barkPos.y-=instanceMatrix[3].y;
      barkPos.w=instanceColor.r;
    `,
      )
    shader.fragmentShader =
      'varying vec4 barkPos;uniform sampler2D roughBark;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      // Two orthogonal grain projections keep the ridges from stretching
      // when the view passes either side of a trunk.
      vec2 axis = barkPos.xz + .022*sin(barkPos.y * vec2(2.54,3.93) + barkPos.zx);
      vec2 grainUV = vec2(axis.x*1.3 + axis.y*.52, barkPos.y*.26);
      vec2 crossUV = vec2(axis.y*1.6 - axis.x*.73, barkPos.y*.39);
      float bark = texture2D(roughBark,grainUV).r;
      float grain = texture2D(roughBark,crossUV).g;
      float fissures = texture2D(roughBark,grainUV*vec2(5.7,1.3)).g;
      float flakes = texture2D(roughBark,crossUV*vec2(2.3,3.4)).r;
      float creases = smoothstep(.044,.142,fissures);
      float wear = smoothstep(.032,.21,bark+.27*grain+.41*flakes);
      float paintTop=1.07+.041*sin(axis.x*3.6 + axis.y*2.56) + .21*(grain-.1);
      float wash=step(1.,barkPos.w)*(1.-smoothstep(paintTop-.023,paintTop+.023,barkPos.y));
      float rootShade=.44+.56*smoothstep(.11,.86,barkPos.y);
      float lichen = smoothstep(.17,.36,grain + flakes*.42)*.28;
      vec3 wood=mix(diffuseColor.rgb*vec3(.77,.89,.92),vec3(.21,.23,.129),lichen);
      if(cinema>.5) {
        float seam=smoothstep(.16,.38,texture2D(roughBark,grainUV*vec2(13.,2.1)).g);
        float moss=(1.-smoothstep(.1,1.95,barkPos.y))*smoothstep(.06,.16,flakes+grain*.37);
        wood=mix(wood*vec3(.89,.96,1.07),vec3(.058,.092,.035),moss*.44);
        wood*=.89+.29*wear-.26*seam;
        wash*=1.-.27*seam;
      }
      vec3 paint=mix(wood,vec3(.57,.56,.53),.47+.47*wear);
      diffuseColor.rgb=mix(wood,paint,wash)*rootShade*mix(.65,1.16,wear)*mix(.67,1.04,creases);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          // Surface gradient of the same height field, with no extra bump map.
          float relief = (.011 * creases + .012 * wear + .014 * flakes) *
            (1.-smoothstep(5.,21.,length(vViewPosition)));
          vec3 du = dFdx(-vViewPosition);
          vec3 dv = dFdy(-vViewPosition);
          vec3 tx = cross(dv,normal), ty = cross(normal,du);
          float det = dot(du,tx);
          vec3 slope = (dFdx(relief)*tx+dFdy(relief)*ty) * sign(det)/max(1.e-6,abs(det));
          normal = normalize(normal-clamp(slope,vec3(-.38),vec3(.38)));
    `,
        )
  }
}

export function woodland(group, trees, parts, maps, clock) {
  const meshes = parts.map((part) => {
    const crown = part.material.name.startsWith('Crown')
    const mat = crown
      ? new T.MeshBasicMaterial({
          map: maps.camphor,
          vertexColors: true,
          alphaTest: 0.45,
          side: T.DoubleSide,
        })
      : new T.MeshLambertMaterial({ color: 0x957662, vertexColors: true })
    if (crown)
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.wind = clock
        shader.vertexShader =
          'uniform float wind; varying float crownTop;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
        #include <begin_vertex>
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        // Estimate light through the whole crown, independently of leaf card
        // normals, so turning the camera doesn't flip individual bright spots.
        vec3 sun = towardSun;
        vec3 fromCore = p-instanceMatrix[3].xyz-7.1*instanceMatrix[1].xyz;
        float rim = smoothstep(-3.35,4.,dot(fromCore,sun));
        float tips = smoothstep(3.42,9.7,position.y);
        float openSky = .28+.72*tips;
        float scatter = .23*sin(dot(p,vec3(1.27,.81,-1.68)))+.19*cos(2.94*p.z+2.11*p.y);
        crownTop=.15+.85*tips+.55*scatter;
        float directSun = smoothstep(.22,.93,.62*rim+.31*tips+scatter);
        vec3 ambient = mix(vec3(.31,.44,.56),vec3(.65,.78,.95),openSky);
        float viewSun = max(dot(normalize(p-cameraPosition),sun),0.);
        float translucency = viewSun*viewSun*viewSun*viewSun;
        vec3 light = ambient + directSun*vec3(1.56,1.29,.92)*(1.-climateWeather.x*.79);
        light += vec3(.79,.66,.17)*translucency*(.22+.78*rim)*(1.-climateWeather.x);
        if(cinema>.5) {
          float transmitted=translucency*translucency*openSky*(1.-climateWeather.x)*climateDay.x;
          light*=mix(vec3(.63,.78,.91),vec3(1.05,1.,.94),directSun);
          light+=vec3(1.56,1.08,.21)*transmitted*(.54+.46*rim);
        }
        vColor.rgb*=light;
        float sway = smoothstep(2.95,9.,position.y)*climateWind.y*2.86;
        float gust = sin(wind*.98+.36*p.z-.21*p.x);
        transformed.x+=(.061*gust+.019*cos(p.x*1.78+wind*1.76))*sway;
        transformed.z+=(.034*gust+.014*cos(p.y*1.22+wind*1.93))*sway;
      `,
          )
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          // Pull a little cyan skylight into the shadows of the atlas.
          float leafValue = dot(diffuseColor.rgb,vec3(.25,.65,.10));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(leafValue),.105) * vec3(.91,.92,1.17);
      `,
        )
        shader.fragmentShader = 'varying float crownTop;\n' + shader.fragmentShader
        frostLeaves(shader, 'crownTop')
      }
    if (!crown) {
      smoothStemNormals(part.geometry)
      mat.onBeforeCompile = barkShader(maps.hill)
    }
    const mesh = new T.InstancedMesh(part.geometry, mat, trees.length)
    mesh.castShadow = true
    mesh.receiveShadow = !crown
    group.add(mesh)
    return mesh
  })
  // The outer fifth of every atlas cell is empty. Clip transparent margins
  // before rasterisation, while keeping the calibrated trunk centre and foot.
  const geo = new T.PlaneGeometry(0.8, 1)
  const tile = new T.InstancedBufferAttribute(new Float32Array(trees.length * 2), 2)
  geo.setAttribute('tile', tile)
  const mat = new T.MeshBasicMaterial({ map: maps.grove, alphaTest: 0.32, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 tile; varying float crownTop;\n' +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
          vMapUv.x=.1+.8*vMapUv.x;
          vMapUv=(vMapUv+tile)*.25;
        `,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec2 toEye = cameraPosition.xz-instanceMatrix[3].xz;
          vec2 right=vec2(toEye.y,-toEye.x)*inversesqrt(max(dot(toEye,toEye),.00001));
          transformed.xz=right*position.x;
          float broadLight = .79+.26*smoothstep(-.38,.27,position.y);
          float exposure = .14*dot(right,towardSun.xz)*position.x;
          crownTop=position.y+.6;
          vColor.rgb *= broadLight+exposure;
        `,
        )
    shader.fragmentShader = 'varying float crownTop;\n' + shader.fragmentShader
    frostLeaves(shader, 'crownTop')
  }
  const far = new T.InstancedMesh(geo, mat, trees.length)
  group.add(far)

  // The growth habit, colour and transforms are static. Rotate distant cards
  // on the GPU and only upload changed slots as trees enter or leave a batch.
  const bark = [new T.Color(0.94, 0.98, 0.94), new T.Color(1.04, 0.98, 0.94)]
  const info = trees.map((tree) => {
    const { x, z, a, y, street } = tree
    const { row, warmth, width, height, depth, lean, cardWidth, cardHeight, cardY } = canopy(tree)
    const near = new T.Matrix4().makeRotationY(a).scale(new T.Vector3(width, height, depth))
    near.elements[4] = lean * height
    near.setPosition(x, y, z)
    return {
      near,
      far: new T.Matrix4().makeScale(cardWidth, cardHeight, cardWidth).setPosition(x, cardY, z),
      crown: new T.Color(0.65 + warmth * 0.61, 0.8 + warmth * 0.21, 1.36 - warmth * 0.53),
      trunk: bark[street ? 1 : 0],
      distant: new T.Color(0.41 + warmth * 0.4, 0.61 + warmth * 0.18, 1.03 - warmth * 0.32),
      column: Math.floor((a * 4) / TAU),
      row,
      // Smaller saplings can switch first. Vary the radius along a street
      // so that a whole row of trees never changes mesh at the same time.
      range: Math.min(1.07, 0.59 + height * 0.36) ** 2,
    }
  })
  const nearIds = new Int32Array(trees.length).fill(-1)
  const farIds = new Int32Array(trees.length).fill(-1)
  const all = [...meshes, far]
  for (const mesh of all) {
    mesh.setColorAt(0, bark[0])
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  }
  tile.setUsage(T.DynamicDrawUsage)
  function update(attr, first, last) {
    attr.clearUpdateRanges()
    attr.addUpdateRange(first * attr.itemSize, (last - first + 1) * attr.itemSize)
    attr.needsUpdate = true
  }
  return (person, level) => {
    const radius2 = [39, 59, 78][level] ** 2
    let n = 0,
      m = 0,
      startNear = trees.length,
      startFar = trees.length,
      endNear = -1,
      endFar = -1
    for (let i = 0; i < trees.length; i++) {
      const { x, z, outer } = trees[i]
      const dx = person.x - x,
        dz = person.z - z
      const d2 = dx * dx + dz * dz
      if (d2 > 430 ** 2) continue
      const t = info[i]
      if (!outer && d2 < radius2 * t.range) {
        if (nearIds[n] !== i) {
          nearIds[n] = i
          startNear = Math.min(startNear, n)
          endNear = n
          for (const mesh of meshes) {
            mesh.setMatrixAt(n, t.near)
            mesh.setColorAt(n, mesh.receiveShadow ? t.trunk : t.crown)
          }
        }
        n++
      } else {
        if (farIds[m] !== i) {
          farIds[m] = i
          startFar = Math.min(startFar, m)
          endFar = m
          far.setMatrixAt(m, t.far)
          far.setColorAt(m, t.distant)
          tile.setXY(m, t.column, t.row)
        }
        m++
      }
    }
    for (const mesh of all) {
      const isFar = mesh === far
      const first = isFar ? startFar : startNear,
        last = isFar ? endFar : endNear
      const count = isFar ? m : n
      if (mesh.count !== count || last >= first) mesh.boundingSphere = null
      mesh.count = count
      mesh.visible = count > 0
      if (last < first) continue
      update(mesh.instanceMatrix, first, last)
      update(mesh.instanceColor, first, last)
      if (isFar) update(tile, first, last)
    }
  }
}
