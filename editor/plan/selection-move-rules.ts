import { elementKey, UNDERLAY_KIND_ID, type Point, type WallSceneNode } from '../../core'
import type { PreviewSegment } from './draw-plan'
import { planClickTarget, type PlanPick } from './plan-click-target'
import { moveGhostSegments, type MoveGhostScene } from './move-ghost'
import { snapPoint } from './snap'
import type { SnapPreferences } from './snap-preferences'
import { buildSnapContext } from './snap-context'
import { inSelectedElement } from './selected-open-stretches'
import type { Viewport } from './viewport'

/** What a press reads: the selectables of the hit test, with the editors of the kinds. */
export type SelectionGrabScene = MoveGhostScene

/**
 * The ghost that the press `pick` begins, or null when the press begins no drag of the
 * selection: it hit nothing, it hit an underlay, it hit an element that is not selected, or
 * the selection has no ghost.
 */
export function selectionGrabGhost(
  scene: SelectionGrabScene,
  selectedIds: ReadonlySet<string>,
  pick: PlanPick,
): readonly PreviewSegment[] | null {
  const hit = planClickTarget(scene, pick.world, pick.catchMm)
  // A press on an underlay is left to the underlay's own move, so it never grabs the selection.
  if (hit === null || hit.kind === UNDERLAY_KIND_ID || !selectedIds.has(elementKey(hit))) {
    return null
  }
  const segments = moveGhostSegments(scene, selectedIds)
  return segments.length === 0 ? null : segments
}

/** What the snap of a move reads. */
export interface MoveSnapScene {
  readonly walls: readonly WallSceneNode[]
  readonly selectedIds: ReadonlySet<string>
  readonly viewport: Viewport
  readonly preferences: SnapPreferences
}

function movesWithSelection(wall: WallSceneNode, selectedIds: ReadonlySet<string>): boolean {
  return (
    inSelectedElement(wall, selectedIds) ||
    (wall.hostWallId !== undefined &&
      selectedIds.has(elementKey({ kind: 'wall', id: wall.hostWallId })))
  )
}

/**
 * The point snapped to the walls that are not selected, or the point itself when nothing is near. A
 * wall that is part of a selected element, or a facet of a bay on a selected wall, moves with it
 * and is left out.
 */
export function moveSnapPoint(scene: MoveSnapScene, point: Point): Point {
  const targets = scene.walls.filter((wall) => !movesWithSelection(wall, scene.selectedIds))
  const context = buildSnapContext(
    { walls: targets, viewport: scene.viewport, origin: undefined },
    scene.preferences,
  )
  return snapPoint(point, context)?.point ?? point
}
