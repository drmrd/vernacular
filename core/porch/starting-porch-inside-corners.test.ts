import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { porchPresetFor } from '../registries/porch-presets'
import { NEW_PORCH_STEPS_TREAD_DEPTH_MM, NEW_PORCH_STEPS_WIDTH_MM } from './new-porch-steps'
import { exampleBuildingWalls } from './porch-inside-corner-samples-test-support'
import { acceptedPorch } from './porch-rules'
import { startingPorch } from './starting-porch'

const PORCH_ID = 'porch-under-test'
const DECK_DROP_MM = 50

type Period = Parameters<typeof porchPresetFor>[0]

/**
 * The corners of an L around the south-west corner of the example building (outer faces on y = 0
 * and x = 0), counterclockwise from the outer corner: south side 2000 deep along the south face
 * and west side 2000 wide up the west face. The faces are the edges (10000, 0) to (0, 0) and
 * (0, 0) to (0, 6000); the inside corner is (0, 0).
 */
const WRAP_AROUND: Point[] = [
  { x: -2000, y: -2000 },
  { x: 10000, y: -2000 },
  { x: 10000, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 6000 },
  { x: -2000, y: 6000 },
]
/** A U around three sides: the south and both ends, the faces on x = 10000, y = 0, and x = 0. */
const THREE_SIDED: Point[] = [
  { x: -2000, y: -2000 },
  { x: 12000, y: -2000 },
  { x: 12000, y: 6000 },
  { x: 10000, y: 6000 },
  { x: 10000, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 6000 },
  { x: -2000, y: 6000 },
]

function startingAt(corners: readonly Point[], period: Period): Porch {
  return startingPorch({ id: PORCH_ID, corners, walls: exampleBuildingWalls(), period })
}

function roofKindOf(edge: PorchEdge): RoofEdgeKind {
  return edge.roofEdge ?? (edge.kind === 'attached' ? 'abutting' : 'eave')
}

function nextStart(porch: Porch, index: number): Point {
  return (porch.outline[(index + 1) % porch.outline.length] as PorchEdge).start
}

/** One line for each edge, from its start to its end, with its kinds, in no particular order. */
function edgeShapes(porch: Porch): string[] {
  return porch.outline
    .map((edge, index) => {
      const end = nextStart(porch, index)
      return `${edge.start.x},${edge.start.y}>${end.x},${end.y} ${edge.kind} ${roofKindOf(edge)}`
    })
    .sort()
}

/** The edge that runs between the two corners, in either direction. */
function edgeBetween(porch: Porch, a: Point, b: Point): PorchEdge {
  const found = porch.outline.find((edge, index) => {
    const end = nextStart(porch, index)
    const forward = edge.start.x === a.x && edge.start.y === a.y && end.x === b.x && end.y === b.y
    const backward = edge.start.x === b.x && edge.start.y === b.y && end.x === a.x && end.y === a.y
    return forward || backward
  })
  if (found === undefined) throw new Error('Expected an edge between the given corners')
  return found
}

function startsOf(porch: Porch): Point[] {
  return porch.outline.map((edge) => edge.start)
}

function signedArea(corners: readonly Point[]): number {
  return (
    corners.reduce((sum, corner, index) => {
      const next = corners[(index + 1) % corners.length] as Point
      return sum + (corner.x * next.y - next.x * corner.y)
    }, 0) / 2
  )
}

describe('startingPorch of corners with an inside corner', () => {
  it('gives a porch that the porch rules accept, with the corners of the outline in order', () => {
    const porch = startingAt(WRAP_AROUND, 'victorian')

    expect(acceptedPorch(porch)).toBeDefined()
    expect(startsOf(porch)).toEqual(WRAP_AROUND)
  })

  it('marks the two edges on the wall faces attached and the four others open', () => {
    const porch = startingAt(WRAP_AROUND, 'victorian')

    const attached = porch.outline.filter((edge) => edge.kind === 'attached')
    expect(attached).toEqual([
      edgeBetween(porch, { x: 10000, y: 0 }, { x: 0, y: 0 }),
      edgeBetween(porch, { x: 0, y: 0 }, { x: 0, y: 6000 }),
    ])
    expect(porch.outline.filter((edge) => edge.kind === 'open')).toHaveLength(4)
  })

  it('gives each edge an id of its own', () => {
    const porch = startingAt(WRAP_AROUND, 'victorian')
    const ids = [PORCH_ID, ...porch.outline.map((edge) => edge.id), ...porch.steps.map((s) => s.id)]

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('copies the values of the Victorian preset', () => {
    const porch = startingAt(WRAP_AROUND, 'victorian')

    expect(porch.deckDrop).toBe(DECK_DROP_MM)
    expect(porch.supports).toStrictEqual(porchPresetFor('victorian').supports)
    expect(porch.railing).toStrictEqual({ height: 750 })
    expect(porch.roof).toStrictEqual({ pitch: 0.25, overhang: 300 })
  })

  it('gives the open edges of a hip roof eaves and the attached edges abutting', () => {
    const porch = startingAt(WRAP_AROUND, 'victorian')

    expect(edgeShapes(porch)).toEqual(
      [
        '-2000,-2000>10000,-2000 open eave',
        '10000,-2000>10000,0 open eave',
        '10000,0>0,0 attached abutting',
        '0,0>0,6000 attached abutting',
        '0,6000>-2000,6000 open eave',
        '-2000,6000>-2000,-2000 open eave',
      ].sort(),
    )
  })

  it('puts one flight at the middle of the longest open edge, the south side', () => {
    const porch = startingAt(WRAP_AROUND, 'victorian')

    // The south side is 12000 long and shares no corner with an attached edge; the west side is
    // 8000 long and the two ends touch an attached edge.
    expect(porch.steps).toHaveLength(1)
    const [flight] = porch.steps as [Porch['steps'][number]]
    expect(flight.edgeId).toBe(
      edgeBetween(porch, { x: -2000, y: -2000 }, { x: 10000, y: -2000 }).id,
    )
    expect(flight.position).toBe(6000)
    expect(flight.width).toBe(NEW_PORCH_STEPS_WIDTH_MM)
    expect(flight.treadDepth).toBe(NEW_PORCH_STEPS_TREAD_DEPTH_MM)
    expect(flight.id).toBe(`${PORCH_ID}-steps`)
  })

  it('keeps the flight off a side that touches the house, even when it is longer', () => {
    const porch = startingAt(THREE_SIDED, 'victorian')
    const [flight] = porch.steps as [Porch['steps'][number]]

    // The south side is 14000 long; each end side is 8000 long and ends at an attached edge.
    expect(porch.steps).toHaveLength(1)
    expect(flight.edgeId).toBe(
      edgeBetween(porch, { x: -2000, y: -2000 }, { x: 12000, y: -2000 }).id,
    )
    expect(flight.position).toBe(7000)
  })
})

describe('startingPorch of corners with an inside corner and a shed roof', () => {
  it('gives a gable to the open edge at each end of the house and an eave to the other two', () => {
    const porch = startingAt(WRAP_AROUND, 'contemporary')

    expect(edgeShapes(porch)).toEqual(
      [
        '-2000,-2000>10000,-2000 open eave',
        '10000,-2000>10000,0 open gable',
        '10000,0>0,0 attached abutting',
        '0,0>0,6000 attached abutting',
        '0,6000>-2000,6000 open gable',
        '-2000,6000>-2000,-2000 open eave',
      ].sort(),
    )
  })

  it('gives a roof that the porch rules accept', () => {
    expect(acceptedPorch(startingAt(WRAP_AROUND, 'contemporary'))).toBeDefined()
    expect(acceptedPorch(startingAt(THREE_SIDED, 'contemporary'))).toBeDefined()
  })

  it('gives the ends of a three-sided porch gables and the other open edges eaves', () => {
    const porch = startingAt(THREE_SIDED, 'contemporary')

    expect(edgeShapes(porch)).toEqual(
      [
        '-2000,-2000>12000,-2000 open eave',
        '12000,-2000>12000,6000 open eave',
        '12000,6000>10000,6000 open gable',
        '10000,6000>10000,0 attached abutting',
        '10000,0>0,0 attached abutting',
        '0,0>0,6000 attached abutting',
        '0,6000>-2000,6000 open gable',
        '-2000,6000>-2000,-2000 open eave',
      ].sort(),
    )
  })
})

describe('startingPorch of corners with an inside corner, wherever they start and turn', () => {
  const sameShape = (): string[] => edgeShapes(startingAt(WRAP_AROUND, 'victorian'))
  const starts = [0, 1, 2, 3, 4, 5]

  it.each(starts)('gives the same edges when the corners start at corner %i', (offset) => {
    const corners = [...WRAP_AROUND.slice(offset), ...WRAP_AROUND.slice(0, offset)]

    const porch = startingAt(corners, 'victorian')

    expect(edgeShapes(porch)).toEqual(sameShape())
    expect(porch.steps).toHaveLength(1)
    expect(porch.steps[0]?.position).toBe(6000)
  })

  it.each(starts)(
    'gives the same edges, counterclockwise, for clockwise corners that start at corner %i',
    (offset) => {
      const reversed = [...WRAP_AROUND].reverse()
      const corners = [...reversed.slice(offset), ...reversed.slice(0, offset)]

      const porch = startingAt(corners, 'victorian')

      expect(signedArea(corners)).toBeLessThan(0)
      expect(signedArea(startsOf(porch))).toBeGreaterThan(0)
      expect(edgeShapes(porch)).toEqual(sameShape())
      expect(porch.steps[0]?.position).toBe(6000)
    },
  )
})
