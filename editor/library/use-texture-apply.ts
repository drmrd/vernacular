import { useCallback } from 'react'

import {
  useActiveSurface,
  useEditorSession,
  useProjectPaint,
  useSceneGraph,
  useSelectionIds,
} from '../../bridge'
import {
  WALL_NODE_PREFIX,
  shownSurfaceKey,
  takesCladding,
  type AssetReference,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallSceneNode,
} from '../../core'
import type { TextureItem } from '../../session'
import { isSurfaceOfSelection } from '../paint/entity-surface'
import { shownOutdoorTreatment, type OutdoorWallSide } from '../paint/shown-outdoor-treatment'
import { chooseTextureCommand, tiledTexture } from '../paint/texture-choice'

export interface TextureApply {
  canApply: boolean
  /** The image the active surface shows, its own or the one of its story, else null. */
  activeTexture: AssetReference | null
  apply: (item: TextureItem) => void
}

/** The side of a wall whose outdoor face the surface is, or undefined for any other surface. */
function outdoorSideOf(
  surface: SurfaceRef,
  walls: readonly WallSceneNode[],
): OutdoorWallSide | undefined {
  if (surface.kind !== 'wall-face' || !takesCladding(surface)) return undefined
  const { wallId, side } = surface
  const wall = walls.find((candidate) => candidate.id === `${WALL_NODE_PREFIX}${wallId}`)
  return wall && { wallId, side, floorId: wall.floorId }
}

/** What a surface shows, its own finish or the one of its story. */
function shownTreatment(
  surface: SurfaceRef,
  paint: Project['paint'],
  walls: readonly WallSceneNode[],
): SurfaceTreatment | undefined {
  const treatmentFor = (ref: SurfaceRef) => paint?.[shownSurfaceKey(paint, ref)]
  const outdoorSide = outdoorSideOf(surface, walls)
  return outdoorSide === undefined
    ? treatmentFor(surface)
    : shownOutdoorTreatment(outdoorSide, treatmentFor)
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
  const { walls } = sceneGraph
  const current = surface === null ? undefined : shownTreatment(surface, paint, walls)
  const activeTexture = tiledTexture(current)?.texture ?? null

  const apply = useCallback(
    (item: TextureItem) => {
      if (surface === null) return
      const command = chooseTextureCommand(
        surface,
        shownTreatment(surface, session.getProject().paint, walls),
        item.reference,
      )
      if (command !== undefined) session.dispatch(command)
    },
    [surface, session, walls],
  )

  return { canApply: surface !== null, activeTexture, apply }
}
