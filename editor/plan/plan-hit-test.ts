import type {
  ElementKind,
  ElementKindRegistry,
  ElementRef,
  ElementSceneNode,
  Point,
  SceneGraph,
} from '../../core'
import { buildSpatialIndex } from './spatial-index'

export interface PlanSelectables {
  readonly graph: Pick<SceneGraph, 'elements'>
  readonly kinds: ElementKindRegistry
  /** Nodes that are not drawn and so cannot be hit. */
  readonly hiddenNodeIds: ReadonlySet<string>
}

interface Candidate {
  readonly kind: ElementKind
  readonly node: ElementSceneNode
}

interface Hit {
  readonly priority: number
  readonly distance: number
  readonly pastEnd: number
  readonly element: ElementRef
}

/** The nodes of one kind that the plan draws, which are the only ones it can select. */
export function drawnNodes(
  { graph, hiddenNodeIds }: PlanSelectables,
  kind: ElementKind,
): ElementSceneNode[] {
  return (graph.elements[kind.id] ?? []).filter((node) => !hiddenNodeIds.has(node.id))
}

function visibleCandidates(selectables: PlanSelectables): Candidate[] {
  return selectables.kinds.kinds.flatMap((kind) =>
    drawnNodes(selectables, kind).map((node) => ({ kind, node })),
  )
}

/** True when `challenger` beats `incumbent`; a tie goes to the challenger, the later node. */
function outranks(challenger: Hit, incumbent: Hit): boolean {
  if (challenger.priority !== incumbent.priority) {
    return challenger.priority > incumbent.priority
  }
  if (challenger.distance !== incumbent.distance) {
    return challenger.distance < incumbent.distance
  }
  return challenger.pastEnd <= incumbent.pastEnd
}

/**
 * The hit with the higher kind priority wins, then the smaller distance, then the smaller distance
 * past an end; the later node wins a full tie.
 */
export function planHitTest(
  selectables: PlanSelectables,
  point: Point,
  tolerance: number,
): ElementRef | null {
  const candidates = visibleCandidates(selectables)
  const index = buildSpatialIndex(
    candidates.map(({ kind, node }, position) => ({
      id: String(position),
      bounds: kind.hitBounds?.(node) ?? kind.bounds(node),
    })),
  )
  const nearIds = new Set(index.queryPoint(point, tolerance))
  let best: Hit | null = null
  for (const [position, { kind, node }] of candidates.entries()) {
    if (!nearIds.has(String(position))) continue
    const distance = kind.hitTest(node, point, tolerance)
    if (distance === null) continue
    const pastEnd = kind.distancePastEnd?.(node, point) ?? 0
    const hit = { priority: kind.hitPriority, distance, pastEnd, element: node.element }
    if (best === null || outranks(hit, best)) best = hit
  }
  return best?.element ?? null
}
