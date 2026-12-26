import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { startingPorch } from './starting-porch'
import { withShedRoofEdgeKindsKept } from './starting-roof-edges'

const HOUSE: Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 0 },
  { x: 8000, y: 6000 },
  { x: 0, y: 6000 },
]

function drawnOutline(corners: readonly [number, number][]): PorchEdge[] {
  const walls = HOUSE.map((corner, index) =>
    createWall(corner, HOUSE[(index + 1) % HOUSE.length]!, {
      id: `wall-${index}`,
      thickness: 200,
    }),
  )
  return startingPorch({
    id: 'porch-front',
    corners: corners.map(([x, y]) => ({ x, y })),
    walls,
    period: 'contemporary',
  }).outline
}

/** A shed porch along the south face: the front, the east end, the house side, and the west end. */
const SHED = drawnOutline([
  [-100, -2100],
  [8100, -2100],
  [8100, -100],
  [-100, -100],
])

/** The same porch with an arm along the east face, whose far end stands against the house. */
const WITH_EAST_ARM = drawnOutline([
  [-100, -2100],
  [10100, -2100],
  [10100, 4000],
  [8100, 4000],
  [8100, -100],
  [-100, -100],
])

function withKinds(
  outline: readonly PorchEdge[],
  kindOf: (edge: PorchEdge, index: number) => RoofEdgeKind,
): PorchEdge[] {
  return outline.map((edge, index) => ({ ...edge, roofEdge: kindOf(edge, index) }))
}

function isAttached(edge: PorchEdge): boolean {
  return edge.kind === 'attached'
}

describe('withShedRoofEdgeKindsKept', () => {
  it.each<[string, PorchEdge[]]>([
    ['a hip porch', withKinds(SHED, (edge) => (isAttached(edge) ? 'abutting' : 'eave'))],
    [
      'a porch whose only gable is the front',
      withKinds(SHED, (edge, index) => {
        if (isAttached(edge)) return 'abutting'
        return index === 0 ? 'gable' : 'eave'
      }),
    ],
    [
      'a porch whose only gable is on the house side',
      withKinds(SHED, (edge) => (isAttached(edge) ? 'gable' : 'eave')),
    ],
  ])('keeps the joined edges of %s, though the arm ends against the house', (_porch, previous) => {
    const joined = withKinds(WITH_EAST_ARM, (edge) => (isAttached(edge) ? 'abutting' : 'eave'))

    expect(withShedRoofEdgeKindsKept(previous, joined)).toStrictEqual(joined)
  })

  it('leaves a joined outline with no open edge as it is', () => {
    const joined = SHED.map((edge): PorchEdge => ({ ...edge, kind: 'attached' }))

    expect(withShedRoofEdgeKindsKept(SHED, joined)).toStrictEqual(joined)
  })

  it('leaves each attached edge of a shed porch with the roof edge kind that it carries', () => {
    const joined = WITH_EAST_ARM.map(
      (edge): PorchEdge => (isAttached(edge) ? { ...edge, roofEdge: 'eave' } : edge),
    )

    const attached = withShedRoofEdgeKindsKept(SHED, joined).filter(isAttached)

    expect(attached).toStrictEqual(joined.filter(isAttached))
  })
})
