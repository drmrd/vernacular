export type QualityLevel = 'full' | 'plain'

/** A backend the live preview renders through; 'unsupported' has no quality level. */
export type WorkingRenderBackend = 'webgpu' | 'webgl2'

export interface QualityLevelInput {
  readonly backend: WorkingRenderBackend
  readonly pinned: QualityLevel | undefined
  /** Reserved for the automatic step-down after the scene stage (#689); not read yet. */
  readonly frameTimeMs: number | undefined
}

export interface QualitySettings {
  readonly occlusionGather: boolean
  readonly shadowMapSize: number
  /** `undefined` means no cap on the pixel ratio. */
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
