export type QualityLevel = 'full' | 'plain'

export type RenderBackend = 'webgpu' | 'webgl2'

export interface QualityLevelInput {
  readonly backend: RenderBackend
  readonly pinned: QualityLevel | undefined
  readonly frameTimeMs: number | undefined
}

export interface QualitySettings {
  readonly occlusionGather: boolean
  readonly shadowMapSize: number
  readonly maxPixelRatio: number | undefined
}

const FULL_SHADOW_MAP_SIZE = 2048
const PLAIN_SHADOW_MAP_SIZE = 1024
const PLAIN_MAX_PIXEL_RATIO = 1

export function qualityLevelFor(input: QualityLevelInput): QualityLevel {
  if (input.pinned !== undefined) return input.pinned
  return input.backend === 'webgpu' ? 'full' : 'plain'
}

export function qualitySettingsFor(level: QualityLevel): QualitySettings {
  if (level === 'full') {
    return {
      occlusionGather: true,
      shadowMapSize: FULL_SHADOW_MAP_SIZE,
      maxPixelRatio: undefined,
    }
  }
  return {
    occlusionGather: false,
    shadowMapSize: PLAIN_SHADOW_MAP_SIZE,
    maxPixelRatio: PLAIN_MAX_PIXEL_RATIO,
  }
}
