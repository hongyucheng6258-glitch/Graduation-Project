import * as T from 'three'

// Reproject a local campus panorama using the reflected view ray. A single image
// is shared by all buildings, with separate transmission for the occupied floors.
export function createGlazing(art) {
  const environment = art.image('/images/home-campus.webp')
  environment.wrapS = T.MirroredRepeatWrapping
  environment.wrapT = T.ClampToEdgeWrapping
  const cache = new Map()
  return function glass(opacity = 1, light = 1) {
    const key = [opacity, light].join('/')
    if (!cache.has(key)) {
      cache.set(
        key,
        art.keep(
          new T.ShaderMaterial({
            uniforms: {
              landscape: { value: environment },
              opacity: { value: opacity },
              light: { value: light },
            },
            depthWrite: opacity === 1,
            transparent: opacity < 1,
            vertexShader: `
          varying vec3 surface, facing;
          varying vec2 local;
          void main(){
            mat4 world=modelMatrix*instanceMatrix;
            surface=(world*vec4(position,1.)).xyz;
            facing=normalize(mat3(world)*normal);
            local=uv;
            gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
          }`,
            fragmentShader: `
          varying vec3 surface, facing;
          varying vec2 local;
          uniform sampler2D landscape;
          uniform float opacity,light;
          void main(){
            vec3 viewer=normalize(cameraPosition-surface);
            vec3 ray=reflect(-viewer,facing);
            float grazing=pow(1.-clamp(dot(facing,viewer),0.,1.),3.);
            vec2 pane=local-.5;
            vec2 uv=vec2(.904+atan(ray.x,ray.z)*.276,.306+ray.y*.83);
            uv+=pane*dot(pane,pane)*.032;
            vec3 surroundings=texture2D(landscape,uv).rgb;
            vec3 sky=vec3(.40,.58,.74);
            surroundings=mix(surroundings,sky,smoothstep(.81,1.23,uv.y));
            vec3 col=vec3(.014,.022,.028)+surroundings*vec3(.28,.36,.42)*light;
            col*=.83+.17*smoothstep(0.,.13,1.-local.y);
            col=mix(col,vec3(.48,.61,.69),.28*grazing);
            col=mix(col,vec3(.62,.72,.75),smoothstep(33.,135.,distance(surface,cameraPosition))*.57);
            gl_FragColor=vec4(col,mix(opacity,1.,grazing));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
          }),
        ),
      )
    }
    return cache.get(key)
  }
}
