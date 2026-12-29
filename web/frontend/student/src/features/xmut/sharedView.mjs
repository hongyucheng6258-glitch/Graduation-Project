// Route parameters describe the virtual camera only.
export function encodeView(p, lens) {
  return [p.x,p.y,p.z,p.yaw,p.pitch,p.air ? 1:0,lens.focal,lens.ev,lens.focus,lens.blur]
    .map(v => +Number(v).toFixed(5)).join(',')
}
export function decodeView(text) {
  if (typeof text !== 'string' || text.length>160 || !/^-?[\d.]+(,-?[\d.]+){9}$/.test(text)) return null
  const values = text.split(',').map(Number)
  if (!values.every(Number.isFinite)) return null
  const [x,y,z,yaw,pitch,air,focal,ev,focus,blur] = values
  if (Math.abs(x)>=1200 || Math.abs(z)>=1200 || Math.abs(yaw)>10000 || y< -6 || y>860 ||
      Math.abs(pitch)>Math.PI/2 || ![0,1].includes(air) || focal<14 || focal>100 ||
      Math.abs(ev)>2 || focus<1 || focus>300 || blur<0 || blur>1) return null
  return { x,y,z,yaw,pitch,air:!!air,lens:{ focal,ev,focus,blur } }
}
