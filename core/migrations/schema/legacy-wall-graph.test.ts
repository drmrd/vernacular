import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { JOIN_DISTANCE_MM } from '../../geometry/tolerance'
import type { Floor, Point, Wall } from '../../model/types'
import { PROPERTY_RUNS, planArbitrary } from '../../topology/plan-arbitraries-test-support'
import { buildWallGraph, type PlanarGraph } from '../../topology/wall-graph'
import { legacyWallGraph } from './legacy-wall-graph'

const fixtureDir = resolve('tests/fixtures/projects')

interface FixtureFloor {
  readonly name: string
  readonly walls: readonly Wall[]
}

function fixtureFloors(): FixtureFloor[] {
  return readdirSync(fixtureDir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.vernacular.json'))
    .sort()
    .flatMap((file) => {
      const text = readFileSync(resolve(fixtureDir, file), 'utf8')
      const { floors } = JSON.parse(text) as { floors: Floor[] }
      return floors.map((floor) => ({ name: `${file} ${floor.id}`, walls: floor.walls }))
    })
    .filter((floor) => floor.walls.length > 0)
}

function todaysGraph(walls: readonly Wall[]): PlanarGraph {
  return buildWallGraph(walls, { tolerance: JOIN_DISTANCE_MM })
}

function hasSharedStretch({ edges }: PlanarGraph): boolean {
  return edges.some((edge) => edge.covers !== undefined)
}

function withCoveringWallsAsEdges({ vertices, edges }: PlanarGraph): PlanarGraph {
  return {
    vertices,
    edges: edges.flatMap(({ covers = [], ...edge }) => [
      edge,
      ...covers.map((wallId) => ({ ...edge, wallId })),
    ]),
  }
}

type Ends = readonly [startX: number, startY: number, endX: number, endY: number]

function wall(id: string, [startX, startY, endX, endY]: Ends): Wall {
  return { id, start: { x: startX, y: startY }, end: { x: endX, y: endY }, thickness: 100 }
}

function at(point: Point | undefined): string {
  return `(${point?.x}, ${point?.y})`
}

function stretches({ vertices, edges }: PlanarGraph): string[] {
  return edges
    .map((edge) => `${edge.wallId} ${at(vertices[edge.a])} to ${at(vertices[edge.b])}`)
    .sort()
}

describe('the frozen wall graph beside the wall graph at 1 mm', () => {
  const floors = fixtureFloors()
  const sharing = floors.filter(({ walls }) => hasSharedStretch(todaysGraph(walls)))
  const unshared = floors.filter((floor) => !sharing.includes(floor))

  it.each(unshared)('builds the same graph for $name', ({ walls }) => {
    expect(legacyWallGraph(walls)).toEqual(todaysGraph(walls))
  })

  it('finds a shared stretch on one corpus floor only', () => {
    expect(sharing.map(({ name }) => name)).toEqual([
      expect.stringContaining('21-modern-cad-line-plan'),
    ])
  })

  it.each(sharing)('differs only by an edge for each covering wall on $name', ({ walls }) => {
    const frozen = legacyWallGraph(walls)
    const expected = withCoveringWallsAsEdges(todaysGraph(walls))

    expect(frozen.vertices).toEqual(expected.vertices)
    expect(stretches(frozen)).toEqual(stretches(expected))
  })

  it('builds the same graph for any generated plan without a shared stretch', () => {
    const plans = planArbitrary({
      hardCases: ['zero-length', 'near-junction-inside', 'near-junction-outside'],
    })

    fc.assert(
      fc.property(plans, ({ walls }) => {
        const expected = todaysGraph(walls)
        fc.pre(!hasSharedStretch(expected))

        expect(legacyWallGraph(walls)).toEqual(expected)
      }),
      { numRuns: PROPERTY_RUNS },
    )
  })

  it('builds the same graph when both ends of a wall merge into one junction', () => {
    const walls = [wall('long', [0, 0, 4000, 0]), wall('stub', [0, -0.8, 0, 0.8])]

    expect(legacyWallGraph(walls)).toEqual(todaysGraph(walls))
  })
})

describe('the rules the frozen wall graph keeps', () => {
  it('merges an end 1 mm from a junction into it, and keeps an end farther away apart', () => {
    const graph = legacyWallGraph([
      wall('base', [0, 0, 4000, 0]),
      wall('near', [4000, 1, 4000, 3000]),
      wall('far', [0, 1.001, 0, 3000]),
    ])

    expect(stretches(graph)).toEqual([
      'base (0, 0) to (4000, 0)',
      'far (0, 1.001) to (0, 3000)',
      'near (4000, 0) to (4000, 3000)',
    ])
  })

  it('gives an end the first junction within 1 mm in wall order', () => {
    const graph = legacyWallGraph([
      wall('first', [0, 0, -4000, 0]),
      wall('second', [1.6, 0, 4000, 4000]),
      wall('between', [0.8, 0, 0, 3000]),
    ])

    expect(stretches(graph)).toContain('between (0, 0) to (0, 3000)')
  })

  it('gives a wall 1 mm long no edge', () => {
    expect(legacyWallGraph([wall('short', [100, 100, 101, 100])]).edges).toEqual([])
  })

  it('splits a wall in order at each end within 1 mm of it', () => {
    const graph = legacyWallGraph([
      wall('base', [0, 0, 4000, 0]),
      wall('right', [3000, 0, 3000, 2000]),
      wall('left', [1000, 0.5, 1000, 2000]),
    ])

    expect(stretches(graph)).toEqual([
      'base (0, 0) to (1000, 0.5)',
      'base (1000, 0.5) to (3000, 0)',
      'base (3000, 0) to (4000, 0)',
      'left (1000, 0.5) to (1000, 2000)',
      'right (3000, 0) to (3000, 2000)',
    ])
  })

  it('splits two crossing walls at the crossing', () => {
    const graph = legacyWallGraph([
      wall('across', [0, 0, 4000, 0]),
      wall('down', [2000, -1500, 2000, 1500]),
    ])

    expect(stretches(graph)).toEqual([
      'across (0, 0) to (2000, 0)',
      'across (2000, 0) to (4000, 0)',
      'down (2000, -1500) to (2000, 0)',
      'down (2000, 0) to (2000, 1500)',
    ])
  })

  it('merges crossings within 1 mm of each other into one junction', () => {
    const graph = legacyWallGraph([
      wall('across', [0, 0, 4000, 0]),
      wall('down', [2000, -1500, 2000, 1500]),
      wall('slant', [1000.5, -1000, 3000.5, 1000]),
    ])

    expect(graph.vertices).toHaveLength(7)
    expect(graph.edges).toHaveLength(6)
  })

  it('keeps an edge for each wall on a shared stretch, with no record of covering', () => {
    const graph = legacyWallGraph([
      wall('under', [0, 0, 4000, 0]),
      wall('over', [2000, 0, 6000, 0]),
    ])

    expect(stretches(graph)).toEqual([
      'over (2000, 0) to (4000, 0)',
      'over (4000, 0) to (6000, 0)',
      'under (0, 0) to (2000, 0)',
      'under (2000, 0) to (4000, 0)',
    ])
    expect(graph.edges.filter((edge) => 'covers' in edge)).toEqual([])
  })
})

describe('the exact limits of the rules the frozen wall graph keeps', () => {
  it('splits a wall at an end exactly 1 mm from its line, and not at one farther away', () => {
    const graph = legacyWallGraph([
      wall('base', [0, 0, 4000, 0]),
      wall('on', [1000, 1, 1000, 2000]),
      wall('off', [3000, 1.001, 3000, 2000]),
    ])

    expect(stretches(graph)).toEqual([
      'base (0, 0) to (1000, 1)',
      'base (1000, 1) to (4000, 0)',
      'off (3000, 1.001) to (3000, 2000)',
      'on (1000, 1) to (1000, 2000)',
    ])
  })

  function nearlyParallelPair(crossProduct: number): Wall[] {
    const rise = crossProduct / 2048
    return [wall('level', [0, 0, 1024, 0]), wall('tilted', [256, -rise, 768, rise])]
  }

  it('finds the crossing of two walls whose cross product is exactly 1e-9', () => {
    const graph = legacyWallGraph(nearlyParallelPair(1e-9))

    expect(graph.vertices).toContainEqual({ x: 512, y: 0 })
    expect(graph.edges).toHaveLength(6)
  })

  it('takes two walls whose cross product is below 1e-9 as parallel', () => {
    const graph = legacyWallGraph(nearlyParallelPair(0.999999e-9))

    expect(graph.vertices).toHaveLength(4)
    expect(graph.edges).toHaveLength(4)
  })

  // Rounding from this far away puts a crossing at x = 1000 on x = 1024, which makes an
  // accepted crossing at a wall end visible as a vertex of its own.
  const farAway = -(2 ** 60)

  it.each<[end: string, long: Ends, post: Ends]>([
    ['far end of the earlier wall', [farAway, 0, 1000, 0], [1000, -500, 1000, 500]],
    ['start of the later wall', [farAway, 0, 5000, 0], [1000, 0, 1000, 500]],
    ['far end of the later wall', [farAway, 0, 5000, 0], [1000, -500, 1000, 0]],
  ])('accepts a crossing at the %s', (_end, long, post) => {
    const graph = legacyWallGraph([wall('long', long), wall('post', post)])

    expect(graph.vertices).toHaveLength(5)
    expect(graph.vertices[4]).toEqual({ x: 1024, y: 0 })
  })

  describe('a crossing 1 mm from a junction by the arithmetic of one wall only', () => {
    const post = wall('post', [1000.235294117647, 0, 1000.235294117647, 3000])
    const across = wall('across', [0, 0, 4000, 0])
    const slant = wall('slant', [713, -700, 1413, 1000])

    it('joins the junction when that wall comes first', () => {
      expect(legacyWallGraph([post, across, slant]).vertices).toHaveLength(6)
    })

    it('makes its own junction when the other wall comes first', () => {
      const { vertices } = legacyWallGraph([post, slant, across])

      expect(vertices).toHaveLength(7)
      expect(vertices[6]).toEqual({ x: 1001.2352941176471, y: 0 })
    })
  })
})
