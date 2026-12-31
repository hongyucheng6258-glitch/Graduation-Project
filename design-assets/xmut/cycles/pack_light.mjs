// Package raw linear Cycles passes as WebGL data textures. Run from the
// repository root after all eight passes have completed.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { copyFileSync, existsSync, statSync } from 'node:fs'

const folder = join(process.env.XMUT_ART, 'work', 'light')
const publicDir = 'web/frontend/student/public/models/xmut/cycles'
const times = ['morning', 'noon', 'afternoon']
const files = ['facades-uv.bin']
function encode(args, file, quality) {
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', ...args, '-frames:v', '1', '-c:v', 'libwebp',
    '-quality', String(quality), '-compression_level', '5', file,
  ], { cwd: folder })
  files.push(file)
}

for (const surface of ['terrain', 'facades']) {
  const inputs = times.map((time) => surface + '-' + time + '.png')
  for (const name of [surface + '.png', ...inputs]) {
    const path = join(folder, name)
    if (!existsSync(path) || statSync(path).mtimeMs < statSync(join(folder, 'receivers.json')).mtimeMs)
      throw new Error('Missing or outdated Cycles pass: ' + path)
  }
  encode(['-i', surface + '.png'], surface + '.webp', surface === 'terrain' ? 92 : 91)
  // Preserve full-colour sky interreflection above. Pack the broader solar
  // lobe as three luminances in a single fetch. FFmpeg uses planar G,B,R order.
  const size = surface === 'terrain' ? 1536 : 2048
  const planes = inputs.map((_, i) =>
    '[' + i + ':v]format=gray,scale=' + size + ':' + size + ':flags=area[c' + i + ']',
  )
  const merge = '[c1][c2][c0]mergeplanes=0x001020:gbrp'
  encode([...inputs.flatMap((file) => ['-i', file]), '-filter_complex', [...planes, merge].join(';')],
    surface + '-sun.webp', 92)
}

for (const file of files) {
  const src = join(folder, file)
  copyFileSync(src, join(publicDir, file))
  console.log(file, statSync(src).size, 'bytes')
}
