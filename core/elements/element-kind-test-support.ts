import { expect } from 'vitest'
import type { PlanBounds } from '../geometry/plan-bounds'
import type { ElementEditFields } from './element-edit'
import type { ElementHitFields } from './element-hit'
import { numberedLabel, type ElementLabel } from './element-label'
import type { ElementKind } from './element-kind'
import type { ElementSceneNode } from './element-scene-node'

const ORIGIN_BOX: PlanBounds = { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } }
const FAR_MM = 10_000_000
const FAR_RECT: PlanBounds = {
  min: { x: FAR_MM, y: FAR_MM },
  max: { x: FAR_MM + 1, y: FAR_MM + 1 },
}
const PROBE_TOLERANCE_MM = 50

/**
 * An element kind with no nodes, no plan primitives, no hit, and a numbered label. A test names
 * the fields it cares about; every field the kind vocabulary gains lands here once.
 */
export function testElementKind<Node extends ElementSceneNode = ElementSceneNode>(
  overrides: Partial<ElementKind<Node>> = {},
): ElementKind<Node> {
  return {
    id: 'test',
    createNodeDeriver: () => () => [],
    planPrimitives: () => [],
    hitPriority: 0,
    bounds: () => ORIGIN_BOX,
    hitTest: () => null,
    crossesRect: () => false,
    label: (_node, index) => numberedLabel('Test', index),
    ...overrides,
  }
}

/**
 * Asserts that `kind` gives, for every node, what the hit object and the label function of the
 * same element give: the priority, the bounds, the hit bounds, a hit at the center and at a
 * far point, the distance past an end (`distancePastEnd`) at the center, a rectangle over the
 * bounds and a far one, and the label at its index among its siblings. It also asserts that the
 * kind carries the `remove` and the `translate` of `edit`, or neither function when `edit` is
 * absent.
 */
export function expectKindToCarry<Node extends ElementSceneNode>(parts: {
  kind: ElementKind<Node>
  hit: ElementHitFields<Node>
  label: ElementLabel<Node>
  nodes: readonly Node[]
  /** Absent: the kind must carry neither function. */
  edit?: ElementEditFields
}): void {
  const { kind, hit, label, nodes, edit } = parts
  expect(nodes.length).toBeGreaterThan(0)
  expect(kind.remove).toBe(edit?.remove)
  expect(kind.translate).toBe(edit?.translate)
  expect(kind.hitPriority).toBe(hit.hitPriority)
  nodes.forEach((node, index) => {
    const bounds = hit.bounds(node)
    const center = {
      x: (bounds.min.x + bounds.max.x) / 2,
      y: (bounds.min.y + bounds.max.y) / 2,
    }
    const far = { x: FAR_RECT.min.x, y: FAR_RECT.min.y }
    expect(kind.bounds(node)).toEqual(bounds)
    expect(kind.hitBounds?.(node)).toEqual(hit.hitBounds?.(node))
    expect(kind.hitTest(node, center, PROBE_TOLERANCE_MM)).toEqual(
      hit.hitTest(node, center, PROBE_TOLERANCE_MM),
    )
    expect(kind.hitTest(node, far, PROBE_TOLERANCE_MM)).toEqual(
      hit.hitTest(node, far, PROBE_TOLERANCE_MM),
    )
    expect(kind.distancePastEnd?.(node, center)).toEqual(hit.distancePastEnd?.(node, center))
    expect(kind.crossesRect(node, bounds)).toBe(hit.crossesRect(node, bounds))
    expect(kind.crossesRect(node, FAR_RECT)).toBe(hit.crossesRect(node, FAR_RECT))
    expect(kind.label(node, index, { siblings: nodes })).toBe(
      label(node, index, { siblings: nodes }),
    )
  })
}
