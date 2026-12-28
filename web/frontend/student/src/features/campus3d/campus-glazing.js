import * as T from 'three'
import { lightPalette } from './campus-rendering.js'

// A single local panorama is shared by all buildings. Glass orientation and
// occupancy are evaluated once per vertex, including the sliding door panels.
export function createGlazing(art) {
  const environment = art.image('/images/home-campus.webp')
  environment.wrapS = T.MirroredRepeatWrapping
  environment.wrapT = T.ClampToEdgeWrapping
  const cache = new Map()
  const atmosphere = {
    skyTint: { value: new T.Color() },
    reflectionTint: { value: new T.Color() },
    hazeTint: { value: new T.Color() },
    lamps: { value: 0 },
  }
  function setTimeOfDay(value) {
    const palette = lightPalette(value)
    atmosphere.lamps.value = palette.lamps
    atmosphere.skyTint.value.setHex(palette.altitude).lerp(new T.Color(palette.horizon), 0.5)
    atmosphere.hazeTint.value.setHex(palette.fog)
    atmosphere.reflectionTint.value.setRGB(1, 1, 1)
    if (palette.night) atmosphere.reflectionTint.value.setRGB(0.055, 0.088, 0.17)
    if (value === 'dusk') atmosphere.reflectionTint.value.setRGB(0.91, 0.57, 0.43)
    if (value === 'dawn') atmosphere.reflectionTint.value.setRGB(0.98, 0.83, 0.74)
  }
  function glass(opacity = 1, light = 1) {
    const key = [opacity, light].join('/')
    if (!cache.has(key)) {
      cache.set(
        key,
        art.keep(
          new T.ShaderMaterial({
            uniforms: {
              ...atmosphere,
              landscape: { value: environment },
              opacity: { value: opacity },
              light: { value: light },
            },
            depthWrite: opacity === 1,
            transparent: opacity < 1,
            vertexShader: `
            varying vec3 surface, facing;
            varying vec2 local;
            varying float room;
            #ifndef USE_INSTANCING
              attribute float occupancy;
            #endif
            void main(){
              mat4 world=modelMatrix;
              #ifdef USE_INSTANCING
                world*=instanceMatrix;
                room=fract(sin(dot(world[3].xyz,vec3(.127,3.17,13.1)))*814.);
              #else
                room=occupancy;
              #endif
              surface=(world*vec4(position,1.)).xyz;
              facing=normalize(mat3(world)*normal);
              local=uv;
              gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
            }`,
            fragmentShader: `
            varying vec3 surface, facing;
            varying vec2 local;
            varying float room;
            uniform sampler2D landscape;
            uniform float opacity,light,lamps;
            uniform vec3 skyTint,reflectionTint,hazeTint;
            void main(){
              vec3 viewer=normalize(cameraPosition-surface);
              vec3 ray=reflect(-viewer,facing);
              float grazing=pow(1.-clamp(dot(facing,viewer),0.,1.),3.);
              vec2 pane=local-.5;
              vec2 uv=vec2(.904+atan(ray.x,ray.z)*.276,.306+ray.y*.83);
              uv+=pane*dot(pane,pane)*.025;
              vec3 surroundings=texture2D(landscape,uv).rgb;
              surroundings=mix(surroundings*reflectionTint,skyTint,smoothstep(.82,1.21,uv.y));
              vec3 col=vec3(.014,.022,.028)*reflectionTint+surroundings*vec3(.28,.36,.42)*light;
              col*=.83+.17*smoothstep(0.,.13,1.-local.y);
              col*=.85+.29*room;
              // Behind the reflected trees, model a recessed ceiling and warm task lights.
              // The apparent height follows the viewing ray, independently of camera yaw.
              float recess = clamp(viewer.y*.36 / max(.3,dot(viewer,facing)),-.29,.32);
              float ceiling = local.y-recess;
              float halo = 1.-smoothstep(.0,.52,abs(ceiling-.86));
              float strip = 1.-smoothstep(.006,.022+min(.065,fwidth(ceiling)),abs(ceiling-.86));
              float presence = mix(.19,.96,smoothstep(.25,.83,room));
              vec3 warm = vec3(1.,.52,.174) * presence * (1.-grazing);
              col += warm * (halo*.098 + .48*strip*(1.-smoothstep(.31,.39,abs(pane.x))))*(1.-.55*lamps);
              if(lamps>.001){
                float lit=mix(.12,.74,smoothstep(.3,.65,room));
                float beam=1.-smoothstep(.005,.022,abs(local.y-.78));
                float fixture=beam*(1.-smoothstep(.27,.33,abs(pane.x)));
                float wash=smoothstep(.04,.9,local.y);
                float occupancy=mix(.36,lit,step(.75,opacity));
                col+=lamps*occupancy*vec3(1.,.52,.19)*(.18+.22*wash+1.03*fixture);
              }
              col=mix(col,skyTint,.28*grazing);
              col=mix(col,hazeTint,smoothstep(33.,135.,distance(surface,cameraPosition))*(.57-.4*smoothstep(12.,70.,cameraPosition.y)));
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
  setTimeOfDay('day')
  glass.setTimeOfDay = setTimeOfDay
  return glass
}
