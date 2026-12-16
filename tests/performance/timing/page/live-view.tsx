import { Suspense, type ReactElement } from 'react'
import { SceneCanvas } from '../../../../bridge'
import type { QualityLevel } from '../../../../core'
import { ReferenceSceneProviders, type ReferenceSceneStores } from '../reference-scene-stage'

/**
 * The real live 3D view of the app inside the reference providers. As in the app's scene pane, the
 * canvas waits in `Suspense` while its renderer module loads.
 */
export function LiveView({
  stores,
  quality,
}: {
  stores: ReferenceSceneStores
  quality: QualityLevel
}): ReactElement {
  return (
    <ReferenceSceneProviders stores={stores} quality={quality}>
      <Suspense fallback={<p>Loading the 3D view</p>}>
        <SceneCanvas frameloop="always" />
      </Suspense>
    </ReferenceSceneProviders>
  )
}
