import * as THREE from 'three'

import {
  rasterPattern,
  shownColor,
  type Color,
  type PatternMotif,
  type PatternRaster,
} from '../../core'
import { markCacheHeld } from '../scene/dispose-object'

/**
 * Wraps one repeat cell in a repeating, mipmapped sRGB texture set up like a decoded color image.
 */
function patternTexture(raster: PatternRaster): THREE.DataTexture {
  const texture = new THREE.DataTexture(
    raster.pixels,
    raster.width,
    raster.height,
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

/**
 * The pattern textures one provider has drawn, shared by drawn motif and shown colors. Each
 * texture is marked held so a scene tree walk never frees it; only dispose() does, once, and a
 * second call finds nothing.
 */
export class PatternTextureCache {
  private readonly textures = new Map<string, THREE.DataTexture>()

  get(motif: PatternMotif, colors: readonly Color[]): THREE.DataTexture {
    const key = `${JSON.stringify(motif)}:${colors.map((color) => shownColor(color).srgbHex).join(',')}`
    let texture = this.textures.get(key)
    if (texture === undefined) {
      texture = patternTexture(rasterPattern(motif, colors))
      markCacheHeld(texture)
      this.textures.set(key, texture)
    }
    return texture
  }

  /** The textures the cache holds now, which dispose() frees. */
  heldTextures(): THREE.DataTexture[] {
    return [...this.textures.values()]
  }

  dispose(): void {
    for (const texture of this.textures.values()) texture.dispose()
    this.textures.clear()
  }
}
