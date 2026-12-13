import {
  elementKey,
  UNDERLAY_KIND_ID,
  type Point,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import type { PreviewSegment } from './draw-plan'
import { planClickTarget } from './plan-click-target'
import type { PlanSelectables } from './plan-hit-test'
import { selectionGhostSegments } from './selection-entities'
import { snapPoint } from './snap'
import type { SnapPreferences } from './snap-preferences'
import { buildSnapContext } from './snap-context'
import type { Viewport } from './viewport'

/** What a press reads: the selectables of the hit test, with the whole graph. */
export interface SelectionGrabScene extends PlanSelectables {
  readonly graph: SceneGraph
}

/**
 * The ghost that a press at `world` begins, or null when the press begins no drag of the
 * selection: it hit nothing, it hit an underlay, it hit an element that is not selected, or
 * the selection has no ghost.
 */
export function selectionGrabGhost(
  scene: SelectionGrabScene,
  selectedIds: ReadonlySet<string>,
  world: Point,
): readonly PreviewSegment[] | null {
  const hit = planClickTarget(scene, world)
  // A press on an underlay is left to the underlay's own move, so it never grabs the selection.
  if (hit === null || hit.kind === UNDERLAY_KIND_ID || !selectedIds.has(elementKey(hit))) {
    return null
  }
  const segments = selectionGhostSegments(scene.graph, selectedIds)
  return segments.length === 0 ? null : segments
}

/** What the snap of a move reads. */
export interface MoveSnapScene {
  readonly walls: readonly WallSceneNode[]
  readonly selectedIds: ReadonlySet<string>
  readonly viewport: Viewport
  readonly preferences: SnapPreferences
}

/** The point snapped to the walls that are not selected, or the point itself when nothing is near. */
export function moveSnapPoint(scene: MoveSnapScene, point: Point): Point {
  const targets = scene.walls.filter((wall) => !scene.selectedIds.has(wall.id))
  const context = buildSnapContext(
    { walls: targets, viewport: scene.viewport, origin: undefined },
    scene.preferences,
  )
  return snapPoint(point, context)?.point ?? point
}
