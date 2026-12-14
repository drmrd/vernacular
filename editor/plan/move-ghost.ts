import {
  DIMENSION_KIND_ID,
  elementKey,
  WALL_KIND_ID,
  type ElementKind,
  type ElementSceneNode,
  type PlanBounds,
  type SceneGraph,
} from '../../core'
import type { PreviewSegment } from './draw-plan'
import { drawnNodes, type PlanSelectables } from './plan-hit-test'
import { selectionGhostSegments } from './selection-entities'

/** What the ghost reads: the selectables of the hit test, with the whole graph. */
export interface MoveGhostScene extends PlanSelectables {
  readonly graph: SceneGraph
}

/** The kinds whose ghost is the segments `selectionGhostSegments` gives, not a box. */
const DRAWN_AS_SEGMENTS: readonly string[] = [WALL_KIND_ID, DIMENSION_KIND_ID]

/** The four sides of the bounds as a closed loop that starts at the low corner. */
function boxSegments({ min, max }: PlanBounds): PreviewSegment[] {
  const lowRight = { x: max.x, y: min.y }
  const highLeft = { x: min.x, y: max.y }
  return [
    { start: min, end: lowRight },
    { start: lowRight, end: max },
    { start: max, end: highLeft },
    { start: highLeft, end: min },
  ]
}

function movesAsBox(kind: ElementKind): boolean {
  return kind.translate !== undefined && !DRAWN_AS_SEGMENTS.includes(kind.id)
}

function selectedDrawnNodes(
  scene: MoveGhostScene,
  selectedIds: ReadonlySet<string>,
  kind: ElementKind,
): ElementSceneNode[] {
  return drawnNodes(scene, kind).filter((node) => selectedIds.has(elementKey(node.element)))
}

/**
 * The segments a selection drag shows: the wall and dimension segments first, then the four
 * sides of the bounds of every other drawn, selected node whose kind has `translate`.
 */
export function moveGhostSegments(
  scene: MoveGhostScene,
  selectedIds: ReadonlySet<string>,
): readonly PreviewSegment[] {
  const boxes = scene.kinds.kinds
    .filter(movesAsBox)
    .flatMap((kind) =>
      selectedDrawnNodes(scene, selectedIds, kind).flatMap((node) =>
        boxSegments(kind.bounds(node)),
      ),
    )
  return [...selectionGhostSegments(scene.graph, selectedIds), ...boxes]
}
