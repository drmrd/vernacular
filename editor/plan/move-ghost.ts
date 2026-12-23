import { elementKey, type ElementKind, type ElementSceneNode, type PlanBounds } from '../../core'
import type { ElementEditorRegistry } from '../elements/element-editor'
import type { PreviewSegment } from './draw-plan'
import { drawnNodes, type PlanSelectables } from './plan-hit-test'

/** What the ghost reads: the selectables of the hit test, with the editors of the kinds. */
export interface MoveGhostScene extends PlanSelectables {
  readonly editors: ElementEditorRegistry
}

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

/** The nodes of the elements of the kind. A part of another kind's element shows no ghost of its own. */
function selectedDrawnNodes(
  scene: MoveGhostScene,
  selectedIds: ReadonlySet<string>,
  kind: ElementKind,
): ElementSceneNode[] {
  return drawnNodes(scene, kind).filter(
    ({ element }) => element.kind === kind.id && selectedIds.has(elementKey(element)),
  )
}

function nodeGhost(
  scene: MoveGhostScene,
  kind: ElementKind,
  node: ElementSceneNode,
): readonly PreviewSegment[] {
  const moveGhost = scene.editors.editor(kind.id)?.moveGhost
  if (moveGhost !== undefined) {
    return moveGhost(node)
  }
  return kind.translate === undefined ? [] : boxSegments(kind.bounds(node))
}

/**
 * The segments a selection drag shows, kind by kind in registry order: what the editor entry
 * of the kind draws for each drawn, selected node, else the four sides of its bounds when the
 * kind has `translate`.
 */
export function moveGhostSegments(
  scene: MoveGhostScene,
  selectedIds: ReadonlySet<string>,
): readonly PreviewSegment[] {
  return scene.kinds.kinds.flatMap((kind) =>
    selectedDrawnNodes(scene, selectedIds, kind).flatMap((node) => nodeGhost(scene, kind, node)),
  )
}
