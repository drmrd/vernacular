import { expect } from 'vitest'
import { parseElementKey, type ElementRef } from '../elements/element-ref'
import type { PlanBounds } from '../geometry/plan-bounds'
import type { Point } from '../model/types'
import type { SceneGraph } from './scene-graph'
import { sceneGraphOf, type SceneGraphParts } from './scene-graph-of'

/**
 * A scene node built from literal fields, with `element` filled in. The element defaults to the
 * node id split at its first colon, which is the rule of every kind except the chimney segment;
 * pass the stack reference for that one. An id without a colon names the kind of the node.
 */
export function sceneNode<Node extends { id: string; kind: string }>(
  fields: Omit<Node, 'element'>,
  element?: ElementRef,
): Node {
  const { id, kind } = fields as unknown as { id: string; kind: string }
  const named = element ?? parseElementKey(id) ?? { kind, id }
  return { ...fields, element: named } as unknown as Node
}

/**
 * A scene graph built from literal parts: every collection the parts leave out is empty, and
 * the map of element kinds comes from `sceneGraphOf`, so a hand-built graph agrees with a
 * derived one.
 */
export function sceneGraph(parts: Partial<SceneGraphParts> = {}): SceneGraph {
  return sceneGraphOf({
    nodes: [],
    walls: [],
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
    ...parts,
  })
}

/** The square plan rectangle that reaches `reach` millimeters from `point` on every side. */
export function around(point: Point, reach: number): PlanBounds {
  return {
    min: { x: point.x - reach, y: point.y - reach },
    max: { x: point.x + reach, y: point.y + reach },
  }
}

const BOUNDS_PRECISION = 6

/** Passes when every side of `actual` matches `expected` to within the precision of a turn. */
export function expectBoundsCloseTo(actual: PlanBounds, expected: PlanBounds): void {
  expect(actual.min.x).toBeCloseTo(expected.min.x, BOUNDS_PRECISION)
  expect(actual.min.y).toBeCloseTo(expected.min.y, BOUNDS_PRECISION)
  expect(actual.max.x).toBeCloseTo(expected.max.x, BOUNDS_PRECISION)
  expect(actual.max.y).toBeCloseTo(expected.max.y, BOUNDS_PRECISION)
}
