import { qualityLevelFor, qualitySettingsFor, type QualitySettings } from '../../core'
import { detectRenderBackend } from '../../engine'
import { QUALITY_SETTING } from './quality-setting'
import { useSetting } from './settings-context'

/**
 * The quality settings the live view renders with: the stored quality when it is pinned, and
 * otherwise the level that the render backend supports.
 */
export function useQualitySettings(): QualitySettings {
  const [quality] = useSetting(QUALITY_SETTING)
  const backend = detectRenderBackend() === 'webgpu' ? 'webgpu' : 'webgl2'
  return qualitySettingsFor(
    qualityLevelFor({
      backend,
      pinned: quality === 'automatic' ? undefined : quality,
      frameTimeMs: undefined,
    }),
  )
}

/** The canvas pixel-ratio range these settings allow, or undefined to keep the canvas default. */
export function canvasPixelRatioFor(settings: QualitySettings): [number, number] | undefined {
  return settings.maxPixelRatio === undefined ? undefined : [1, settings.maxPixelRatio]
}
