import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { buildWallGraph, buildWallGraphWithCoverage, type PlanarGraph } from './wall-graph'

const THICKNESS_MM = 150
const HOST_ID = 'host'
// The sample bay: it meets its wall at 2800 and 5200 along the wall and stands 600 deep.
const BAY_STRETCH = { from: 2800, to: 5200 }

const at = (x: number, y: number): Point => ({ x, y })

function wall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id, thickness: THICKNESS_MM })
}

/** The three walls of a projection through the corners, from the first one to the last one. */
function projection(prefix: string, corners: readonly Point[]): Wall[] {
  return corners
    .slice(1)
    .map((corner, index) => wall(`${prefix}-${index}`, corners[index] as Point, corner))
}

function host(start: Point, end: Point, openStretches: readonly { from: number; to: number }[]) {
  return { ...wall(HOST_ID, start, end), openStretches }
}

/** The two ends of each edge of one wall, rounded to a whole millimeter, west end first. */
function piecesOf(graph: PlanarGraph, wallId: string): number[][] {
  const roundedEnd = (index: number) => {
    const { x, y } = graph.vertices[index] as Point
    return [Math.round(x), Math.round(y)] as const
  }
  return graph.edges
    .filter((edge) => edge.wallId === wallId)
    .map((edge) => [roundedEnd(edge.a), roundedEnd(edge.b)].sort(([a], [b]) => a - b).flat())
    .sort(([a], [b]) => (a ?? 0) - (b ?? 0))
}

const SAMPLE_FACETS = projection('facet', [
  at(2800, 0),
  at(3400, -600),
  at(4600, -600),
  at(5200, 0),
])

describe('the wall graph of a wall with an open stretch', () => {
  it('has no edge of the wall inside the stretch and keeps the wall id on the pieces beside it', () => {
    const graph = buildWallGraph([host(at(0, 0), at(8000, 0), [BAY_STRETCH]), ...SAMPLE_FACETS])

    expect(piecesOf(graph, HOST_ID)).toEqual([
      [0, 0, 2800, 0],
      [5200, 0, 8000, 0],
    ])
    expect(graph.edges.map(({ wallId }) => wallId).sort()).toEqual([
      'facet-0',
      'facet-1',
      'facet-2',
      HOST_ID,
      HOST_ID,
    ])
  })

  it('measures the stretch from the start of the wall, also for a wall drawn the other way', () => {
    const westward = host(at(8000, 0), at(0, 0), [{ from: 1000, to: 3000 }])
    const box = projection('facet', [at(7000, 0), at(7000, 450), at(5000, 450), at(5000, 0)])

    expect(piecesOf(buildWallGraph([westward, ...box]), HOST_ID)).toEqual([
      [0, 0, 5000, 0],
      [7000, 0, 8000, 0],
    ])
  })

  it('opens each stretch of a wall with two and leaves the piece between them', () => {
    const twoStretches = [
      { from: 1000, to: 2000 },
      { from: 5000, to: 7000 },
    ]
    const boxes = [
      ...projection('first', [at(1000, 0), at(1000, -450), at(2000, -450), at(2000, 0)]),
      ...projection('second', [at(5000, 0), at(5000, -450), at(7000, -450), at(7000, 0)]),
    ]

    const graph = buildWallGraph([host(at(0, 0), at(8000, 0), twoStretches), ...boxes])

    expect(piecesOf(graph, HOST_ID)).toEqual([
      [0, 0, 1000, 0],
      [2000, 0, 5000, 0],
      [7000, 0, 8000, 0],
    ])
  })

  it('opens a wall that runs at an angle', () => {
    // A 3-4-5 wall 8000 long. 2800 along it is (1680, 2240), 5200 along it is (3120, 4160), and
    // 450 to its right is (360, -270) beside each.
    const slanted = host(at(0, 0), at(4800, 6400), [BAY_STRETCH])
    const box = projection('facet', [
      at(1680, 2240),
      at(2040, 1970),
      at(3480, 3890),
      at(3120, 4160),
    ])

    expect(piecesOf(buildWallGraph([slanted, ...box]), HOST_ID)).toEqual([
      [0, 0, 1680, 2240],
      [3120, 4160, 4800, 6400],
    ])
  })

  it('opens both sides of a wall that ends inside the stretch, and keeps that wall', () => {
    const partition = wall('partition', at(4000, 0), at(4000, 3000))

    const graph = buildWallGraph([
      host(at(0, 0), at(8000, 0), [BAY_STRETCH]),
      partition,
      ...SAMPLE_FACETS,
    ])

    expect(piecesOf(graph, HOST_ID)).toEqual([
      [0, 0, 2800, 0],
      [5200, 0, 8000, 0],
    ])
    expect(piecesOf(graph, 'partition')).toEqual([[4000, 0, 4000, 3000]])
  })

  it('opens the stretch in the graph that a draw preview reads too', () => {
    const { graph } = buildWallGraphWithCoverage([
      host(at(0, 0), at(8000, 0), [BAY_STRETCH]),
      ...SAMPLE_FACETS,
    ])

    expect(piecesOf(graph, HOST_ID)).toEqual([
      [0, 0, 2800, 0],
      [5200, 0, 8000, 0],
    ])
  })

  it('is the graph of a plain wall when the list of stretches is empty', () => {
    const plain = wall(HOST_ID, at(0, 0), at(8000, 0))

    expect(buildWallGraph([host(at(0, 0), at(8000, 0), []), ...SAMPLE_FACETS])).toEqual(
      buildWallGraph([plain, ...SAMPLE_FACETS]),
    )
  })
})
