import { useCallback, useMemo } from 'react'

import {
  useActiveSurface,
  useEditorSession,
  useProjectPaint,
  useSceneGraph,
  useSelectionIds,
} from '../../bridge'
import {
  WALL_NODE_PREFIX,
  drawnIndoorFaces,
  shownSurfaceKey,
  takesCladding,
  type AssetReference,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import type { TextureItem } from '../../session'
import { isSurfaceOfSelection } from '../paint/entity-surface'
import { shownIndoorTreatment } from '../paint/shown-indoor-treatment'
import { shownOutdoorTreatment } from '../paint/shown-outdoor-treatment'
import { chooseTextureCommand, tiledTexture } from '../paint/texture-choice'

export interface TextureApply {
  canApply: boolean
  /** The image the active surface shows, its own or the one of its room or story, else null. */
  activeTexture: AssetReference | null
  apply: (item: TextureItem) => void
}

/** What a surface shows, its own finish or the one of its room or story. */
function shownTreatment(
  surface: SurfaceRef,
  paint: Project['paint'],
  { walls, planGeometry }: SceneGraph,
): SurfaceTreatment | undefined {
  const treatmentFor = (ref: SurfaceRef) => paint?.[shownSurfaceKey(paint, ref)]
  if (surface.kind !== 'wall-face') return treatmentFor(surface)
  const { wallId, side } = surface
  const wall = walls.find((candidate) => candidate.id === `${WALL_NODE_PREFIX}${wallId}`)
  if (wall === undefined) return treatmentFor(surface)
  const { floorId } = wall
  if (takesCladding(surface)) return shownOutdoorTreatment({ wallId, side, floorId }, treatmentFor)
  const geometry = planGeometry?.find((candidate) => candidate.floorId === floorId)
  const faces = geometry ? drawnIndoorFaces(geometry, paint) : []
  return shownIndoorTreatment({ wallId, side }, faces, treatmentFor)
}

export function useTextureApply(): TextureApply {
  const activeSurface = useActiveSurface()
  const selectedIds = useSelectionIds()
  const sceneGraph = useSceneGraph()
  const session = useEditorSession()
  const surface =
    activeSurface !== null && isSurfaceOfSelection(activeSurface, selectedIds, sceneGraph)
      ? activeSurface
      : null
  const paint = useProjectPaint()
  const current = useMemo(
    () => (surface === null ? undefined : shownTreatment(surface, paint, sceneGraph)),
    [surface, paint, sceneGraph],
  )
  const activeTexture = tiledTexture(current)?.texture ?? null

  const apply = useCallback(
    (item: TextureItem) => {
      if (surface === null) return
      const command = chooseTextureCommand(
        surface,
        shownTreatment(surface, session.getProject().paint, sceneGraph),
        item.reference,
      )
      if (command !== undefined) session.dispatch(command)
    },
    [surface, session, sceneGraph],
  )

  return { canApply: surface !== null, activeTexture, apply }
}
