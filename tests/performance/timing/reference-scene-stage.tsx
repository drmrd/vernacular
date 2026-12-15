import { useMemo, type ReactElement, type ReactNode } from 'react'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  EnvironmentSessionProvider,
  PerceivedColorProvider,
  SceneSessionProvider,
  QUALITY_SETTING,
  SelectionProvider,
  SettingsProvider,
  SurfaceSelectionProvider,
  createActiveFloorStore,
  createPerceivedColorStore,
  createSelectionStore,
  createSurfaceSelectionStore,
  type EditorSession,
  type EnvironmentSessionStore,
  type SceneSessionStore,
} from '../../../bridge'
import type { QualityLevel } from '../../../core'
import { createSettingsService } from '../../../session'

const ACTIVE_FLOOR_ID = 'floor-1'

/** The stores the timing page owns and the live view reads: it drives them between variants. */
export interface ReferenceSceneStores {
  readonly session: EditorSession
  readonly environment: EnvironmentSessionStore
  readonly sceneSession: SceneSessionStore
}

/** The props of {@link ReferenceSceneProviders}. */
export interface ReferenceSceneProvidersProps {
  readonly stores: ReferenceSceneStores
  /** The render quality the live view is pinned to; the automatic level when absent. */
  readonly quality?: QualityLevel
  readonly children: ReactNode
}

/**
 * The providers the live 3D view needs, fed by the given stores: the editor session, the
 * selection (empty), the active floor (`floor-1`), the surface selection (empty), the
 * environment session, the scene session, and the perceived color. The order follows the
 * app's stack. The asset providers are left out: the reference project has no model assets,
 * so the live view draws furniture as boxes. The entity surface bridge is left out too: it
 * only follows selection changes, and nothing selects here. The stage does not mount the 3D
 * canvas itself; the page puts it inside.
 */
export function ReferenceSceneProviders({
  stores,
  quality,
  children,
}: ReferenceSceneProvidersProps): ReactElement {
  const selection = useMemo(() => createSelectionStore(), [])
  const activeFloor = useMemo(() => createActiveFloorStore(ACTIVE_FLOOR_ID), [])
  const surfaceSelection = useMemo(() => createSurfaceSelectionStore(), [])
  const perceivedColor = useMemo(() => createPerceivedColorStore(), [])
  const settings = useMemo(() => {
    const service = createSettingsService()
    if (quality !== undefined) service.set(QUALITY_SETTING, quality)
    return service
  }, [quality])
  return (
    <SettingsProvider service={settings}>
      <EditorSessionProvider session={stores.session}>
        <SelectionProvider store={selection}>
          <ActiveFloorProvider store={activeFloor}>
            <SurfaceSelectionProvider store={surfaceSelection}>
              <PerceivedColorProvider store={perceivedColor}>
                <EnvironmentSessionProvider store={stores.environment}>
                  <SceneSessionProvider store={stores.sceneSession}>
                    {children}
                  </SceneSessionProvider>
                </EnvironmentSessionProvider>
              </PerceivedColorProvider>
            </SurfaceSelectionProvider>
          </ActiveFloorProvider>
        </SelectionProvider>
      </EditorSessionProvider>
    </SettingsProvider>
  )
}
