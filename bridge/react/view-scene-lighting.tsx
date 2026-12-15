import type { QualitySettings, Site } from '../../core'
import type { FramedScene } from '../../engine'
import { SceneLighting } from './scene-lighting'
import { useFrontDirection } from './use-front-direction'
import type { SceneEnvironmentState } from './use-scene-environment'

interface ViewSceneLightingProps {
  viewEnvironment: SceneEnvironmentState
  site: Site | undefined
  bounds: FramedScene['bounds']
  backdrop: string | undefined
  qualitySettings: QualitySettings
  onReady: () => void
}

// Binds the scene lighting rig to the shared environment session. The daylight style
// follows the session style, and the observation instant, cloud cover, and color check
// flow straight through.
export function ViewSceneLighting({
  viewEnvironment,
  site,
  bounds,
  backdrop,
  qualitySettings,
  onReady,
}: ViewSceneLightingProps) {
  const { environment } = viewEnvironment
  const front = useFrontDirection()
  return (
    <SceneLighting
      bounds={bounds}
      qualitySettings={qualitySettings}
      realistic={environment.style === 'daylight'}
      site={site}
      front={front}
      observedAt={environment.observedAt}
      cloudCover={environment.cloudCover}
      colorCheck={environment.colorCheck}
      backdrop={backdrop}
      onReady={onReady}
    />
  )
}
