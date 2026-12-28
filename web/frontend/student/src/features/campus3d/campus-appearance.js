import { landmarkMeshes } from './campus-landmarks.js'

// Head-local prototypes are independent of the body mesh. One shared copy of each
// geometry and material is sufficient even when people use different skeletons.
export function wardrobe(model) {
  const items = landmarkMeshes(model, ['Cap', 'Wave', 'Cans', 'Scarf']) || []
  const masters = new Map(items.map((node) => [node.material.name, node]))
  return function fit(head, key) {
    if (!head || !masters.has(key)) return
    const part = masters.get(key).clone()
    part.position.set(0, 0, 0)
    part.receiveShadow = true
    head.add(part)
    return part
  }
}

// Face_D, Face_I and Face_F share the same eye and mouth layout in the supplied atlas.
// Compress only the eyelids. Brows, nostrils and the outside of the head stay fixed.
export function facialMaterial(art, source, blink) {
  const mat = art.keep(source.clone())
  mat.roughness = 0.77
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lid = blink
    shader.fragmentShader =
      'uniform float lid;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 face=vMapUv;
      vec2 eye=vec2(abs(face.x-.5)-.055,face.y-.493);
      float lids=(1.-smoothstep(.021,.039,abs(eye.x)))*(1.-smoothstep(.017,.036,abs(eye.y)));
      face.y+=lid*lids*clamp(eye.y*6.,-.019,.019);
      vec3 skin=texture2D(map,face).rgb;
      float cheeks=1.-smoothstep(.005,.062,length(vec2(eye.x-.013,(face.y-.575)*.58)));
      skin*=mix(vec3(1.),vec3(1.06,.78,.74),.54*cheeks);
      float rim=smoothstep(.115,.24,length((face-vec2(.5,.54))*vec2(1.47,.67)));
      diffuseColor.rgb*=skin*(1.-.27*rim);
    `,
      )
  }
  return mat
}

export function clothMaterial(art, source, color) {
  const mat = art.keep(source.clone())
  mat.color.setHex(color)
  mat.roughness = 0.86
  // Keep denim weave and seams when dyeing the blue jacket in another colour.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 cloth=texture2D(map,vMapUv).rgb;
      float yarn=dot(cloth,vec3(.22,.67,.11));
      diffuseColor.rgb*=mix(vec3(yarn*3.14),cloth,.13);
    `,
    )
  }
  return mat
}
