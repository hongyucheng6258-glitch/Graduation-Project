import * as T from 'three'
import {
  KHR_DF_TRANSFER_LINEAR,
  KHR_SUPERCOMPRESSION_NONE,
  VK_FORMAT_BC1_RGB_UNORM_BLOCK,
  read,
} from 'three/addons/libs/ktx-parse.module.js'

// This asset is GPU-native BC1, not a Basis payload. Ignore unsupported or
// partial downloads before Three can attempt to allocate incomplete mipmaps.
function parseMineral(bytes) {
  const file = read(bytes)
  const dfd = file.dataFormatDescriptor[0]
  if (
    file.vkFormat !== VK_FORMAT_BC1_RGB_UNORM_BLOCK ||
    file.supercompressionScheme !== KHR_SUPERCOMPRESSION_NONE ||
    file.typeSize !== 1 ||
    file.faceCount !== 1 ||
    file.layerCount ||
    file.pixelDepth ||
    file.pixelWidth !== 512 ||
    file.pixelHeight !== 512 ||
    file.levels.length !== 10 ||
    dfd.transferFunction !== KHR_DF_TRANSFER_LINEAR ||
    dfd.colorModel !== 128 ||
    dfd.bytesPlane[0] !== 8 ||
    dfd.texelBlockDimension[0] !== 3 ||
    dfd.texelBlockDimension[1] !== 3
  )
    return null
  const mips = []
  for (const [i, { levelData, uncompressedByteLength }] of file.levels.entries()) {
    const size = file.pixelWidth >> i
    const expected = 8 * Math.ceil(size / 4) ** 2
    if (levelData.byteLength !== expected || uncompressedByteLength !== expected) return null
    mips.push({ data: levelData, width: size, height: size })
  }
  return mips
}

export async function loadMineral(renderer, signal, keep) {
  if (signal.aborted || !renderer.extensions.has('WEBGL_compressed_texture_s3tc')) return null
  let levels
  try {
    const response = await fetch('/models/xmut/mineral.ktx2', { signal, cache: 'no-cache' })
    if (!response.ok) return null
    levels = parseMineral(new Uint8Array(await response.arrayBuffer()))
  } catch {
    return null
  }
  if (!levels || signal.aborted) return null
  const texture = new T.CompressedTexture(levels, 512, 512, T.RGB_S3TC_DXT1_Format)
  texture.name = 'Facade mineral grain'
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.anisotropy = 4
  texture.colorSpace = T.NoColorSpace
  texture.needsUpdate = true
  keep(texture)
  return texture
}
