import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { deriveRooms } from './rooms'
import { buildWallGraph } from './wall-graph'

describe('buildWallGraph', () => {
  it('merges coincident endpoints of a closed rectangle into shared vertices', () => {
    const walls = [
      createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }),
      createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }),
      createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }),
      createWall({ x: 0, y: 3000 }, { x: 0, y: 0 }),
    ]

    const graph = buildWallGraph(walls)

    expect(graph.vertices).toHaveLength(4)
    expect(graph.edges).toHaveLength(4)
    for (const edge of graph.edges) {
      expect(edge.a).not.toBe(edge.b)
      expect(typeof edge.wallId).toBe('string')
    }
  })

  it('splits a wall edge where another wall ends on its interior (T-junction)', () => {
    const base = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const partition = createWall({ x: 2000, y: 0 }, { x: 2000, y: 3000 })

    const graph = buildWallGraph([base, partition])

    expect(graph.vertices).toHaveLength(4)
    expect(graph.edges).toHaveLength(3)

    const junction = graph.vertices.findIndex((vertex) => vertex.x === 2000 && vertex.y === 0)
    expect(junction).toBeGreaterThanOrEqual(0)

    const incidentToJunction = graph.edges.filter(
      (edge) => edge.a === junction || edge.b === junction,
    )
    expect(incidentToJunction).toHaveLength(3)
  })

  it('splits both walls at an interior crossing where centerlines cross (X-junction)', () => {
    const horizontal = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 })
    const vertical = createWall({ x: 2000, y: -1500 }, { x: 2000, y: 1500 })

    const graph = buildWallGraph([horizontal, vertical])

    expect(graph.vertices).toHaveLength(5)
    expect(graph.edges).toHaveLength(4)

    const crossing = graph.vertices.findIndex((vertex) => vertex.x === 2000 && vertex.y === 0)
    expect(crossing).toBeGreaterThanOrEqual(0)

    const incidentToCrossing = graph.edges.filter(
      (edge) => edge.a === crossing || edge.b === crossing,
    )
    expect(incidentToCrossing).toHaveLength(4)
  })

  it('drops a zero-length wall, producing no edges', () => {
    const graph = buildWallGraph([createWall({ x: 0, y: 0 }, { x: 0, y: 0 })])

    expect(graph.edges).toHaveLength(0)
  })
})

describe('typed wall ends under the length tolerance', () => {
  function rectangleClosingAt(lastEnd: Point): Wall[] {
    return [
      createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }),
      createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }),
      createWall({ x: 4000, y: 3000 }, { x: 0, y: 3000 }),
      createWall({ x: 0, y: 3000 }, lastEnd),
    ]
  }

  it('joins ends 0.0005 mm apart into one junction and keeps ends 0.5 mm apart as two, leaving that room open', () => {
    const joined = rectangleClosingAt({ x: 0, y: 0.0005 })
    const apart = rectangleClosingAt({ x: 0, y: 0.5 })

    expect(buildWallGraph(joined).vertices).toHaveLength(4)
    expect(deriveRooms(joined)).toHaveLength(1)
    expect(buildWallGraph(apart).vertices).toHaveLength(5)
    expect(deriveRooms(apart)).toEqual([])
  })
})
