import { nextOf } from '../geometry/convex-loop-rules'
import { liesAlong, type Stretch } from '../geometry/stretch'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'

interface AbuttingSide extends Stretch {
  edgeId: string
}

export function abuttingSides(roof: Roof): AbuttingSide[] {
  return roof.outline.flatMap((edge, index) =>
    edge.kind === 'abutting'
      ? [{ edgeId: edge.id, start: edge.start, end: nextOf(roof.outline, index, edge).start }]
      : [],
  )
}

/** Whether the side shares some length with an attached edge of the porch. */
export function liesAlongWall(side: Stretch, porch: Porch): boolean {
  return porch.outline.some((edge, index) => {
    const end = nextOf(porch.outline, index, edge).start
    return edge.kind === 'attached' && liesAlong(side, { start: edge.start, end })
  })
}
