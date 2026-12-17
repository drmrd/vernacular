import * as THREE from 'three'

import { rasterPattern, type Color, type PatternRaster, type SurfacePattern } from '../../core'

/** Wraps one repeat cell in a repeating, mipmapped sRGB texture set up like a decoded color image. */
function patternTexture(raster: PatternRaster): THREE.DataTexture {
  const texture = new THREE.DataTexture(
    raster.pixels,
    raster.size,
    raster.size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  )
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.flipY = false
  texture.needsUpdate = true
  return texture
}

/** The pattern textures one provider has drawn, shared by pattern id and colors. */
export class PatternTextureCache {
  private readonly textures = new Map<string, THREE.DataTexture>()

  get(
    patternId: string,
    motif: SurfacePattern['motif'],
    colors: readonly Color[],
  ): THREE.DataTexture {
    const key = `${patternId}:${colors.map((color) => color.srgbHex).join(',')}`
    let texture = this.textures.get(key)
    if (texture === undefined) {
      texture = patternTexture(rasterPattern(motif, colors))
      this.textures.set(key, texture)
    }
    return texture
  }
}
