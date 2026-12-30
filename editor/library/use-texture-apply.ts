import { useCallback, useMemo } from 'react'

import {
  useActiveSurface,
  useEditorSession,
  useProjectFinishRegions,
  useProjectPaint,
  useSceneGraph,
  useSelectionIds,
} from '../../bridge'
import {
  WALL_NODE_PREFIX,
  drawnIndoorFacesOfStory,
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
import { drawnGableWallOf, shownGableTreatment } from '../paint/shown-gable-treatment'
import { shownIndoorTreatment } from '../paint/shown-indoor-treatment'
import { shownOutdoorTreatment } from '../paint/shown-outdoor-treatment'
import { chooseTextureCommand, tiledTexture } from '../paint/texture-choice'

export interface TextureApply {
  canApply: boolean
  /** The image the active surface shows, its own or the one it takes from another surface, else null. */
  activeTexture: AssetReference | null
  apply: (item: TextureItem) => void
}

/** What a surface shows, its own finish or the one of its room, its story, or the wall under it. */
function shownTreatment(
  surface: SurfaceRef,
  paint: Project['paint'],
  graph: SceneGraph,
): SurfaceTreatment | undefined {
  const treatmentFor = (ref: SurfaceRef) => paint?.[shownSurfaceKey(paint, ref)]
  if (surface.kind === 'gable-wall') {
    const fallbacks = drawnGableWallOf(surface, graph)?.outsideFallbacks ?? []
    return shownGableTreatment(surface, fallbacks, treatmentFor)
  }
  if (surface.kind !== 'wall-face') return treatmentFor(surface)
  const { wallId, side } = surface
  const wall = graph.walls.find((candidate) => candidate.id === `${WALL_NODE_PREFIX}${wallId}`)
  if (wall === undefined) return treatmentFor(surface)
  const { floorId } = wall
  if (takesCladding(surface)) return shownOutdoorTreatment({ wallId, side, floorId }, treatmentFor)
  const faces = drawnIndoorFacesOfStory(graph, floorId, paint)
  return shownIndoorTreatment({ wallId, side }, faces, treatmentFor)
}

export function useTextureApply(): TextureApply {
  const activeSurface = useActiveSurface()
  const selectedIds = useSelectionIds()
  const sceneGraph = useSceneGraph()
  const session = useEditorSession()
  const finishRegions = useProjectFinishRegions()
  const surface =
    activeSurface !== null &&
    isSurfaceOfSelection(activeSurface, selectedIds, { ...sceneGraph, finishRegions })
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
