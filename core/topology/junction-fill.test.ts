import { describe, expect, it } from 'vitest'

import { distance } from '../geometry/point'
import { segmentIntersection } from '../geometry/segment'
import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import { signedArea } from '../scene/winding'
import { junctionFills, type JunctionFill } from './junction-fill'
import { todaysGraphAndThickness } from './plan-geometry-test-support'
import { buildWallGraph } from './wall-graph'

const sortPoints = (points: Point[]): Point[] => [...points].sort((p, q) => p.x - q.x || p.y - q.y)

const isSimplePolygon = (polygon: Point[]): boolean => {
  for (let i = 0; i < polygon.length; i += 1) {
    for (let j = i + 2; j < polygon.length; j += 1) {
      if (i === 0 && j === polygon.length - 1) continue // edges sharing the wrap vertex are adjacent
      const a1 = polygon[i] as Point
      const a2 = polygon[(i + 1) % polygon.length] as Point
      const b1 = polygon[j] as Point
      const b2 = polygon[(j + 1) % polygon.length] as Point
      if (segmentIntersection(a1, a2, b1, b2) !== null) return false
    }
  }
  return true
}

describe('junctionFills', () => {
  it('fills the uncovered core of a perpendicular T-junction', () => {
    // A partition tees into the middle of a through-wall. buildWallGraph splits
    // the through-wall at the partition foot (1000,0) into a left half and a
    // right half, so the shared vertex carries three incident edges. The three
    // walls' end caps stop at their resolved miter corners and leave a small
    // uncovered triangle around the vertex; that triangle is the fill.
    const graph = buildWallGraph([
      { id: 'through', start: { x: 0, y: 0 }, end: { x: 2000, y: 0 }, thickness: 100 },
      { id: 'part', start: { x: 1000, y: 0 }, end: { x: 1000, y: 1000 }, thickness: 100 },
    ])

    const fills: JunctionFill[] = junctionFills(
      graph,
      graph.edges.map(() => 100),
    )

    // One fill, at the T-junction only (the three free ends get none).
    expect(fills).toHaveLength(1)
    const [fill] = fills as [JunctionFill]

    // The core triangle, compared as an unordered set so winding and the
    // start vertex do not matter.
    expect(sortPoints(fill.polygon)).toEqual(
      sortPoints([
        { x: 1050, y: 50 },
        { x: 950, y: 50 },
        { x: 1000, y: -50 },
      ]),
    )

    // The core encloses real area, not a degenerate sliver.
    expect(Math.abs(signedArea(fill.polygon))).toBeGreaterThan(1)

    // It cites the three incident edges (the two through halves and the partition).
    expect(fill.edgeIndexes).toHaveLength(3)
    for (const edgeIndex of fill.edgeIndexes) {
      expect(edgeIndex).toBeGreaterThanOrEqual(0)
      expect(edgeIndex).toBeLessThan(graph.edges.length)
    }
  })

  it('lists the edges of a fill in ascending order', () => {
    // The edges leave the junction at angles 180 (left half), 0 (right half), and 90
    // (partition) degrees, so the counterclockwise order is not the ascending one.
    const graph = buildWallGraph([
      { id: 'through', start: { x: 0, y: 0 }, end: { x: 2000, y: 0 }, thickness: 100 },
      { id: 'part', start: { x: 1000, y: 0 }, end: { x: 1000, y: 1000 }, thickness: 100 },
    ])

    const [fill] = junctionFills(
      graph,
      graph.edges.map(() => 100),
    ) as [JunctionFill]

    expect(fill.edgeIndexes).toEqual([...fill.edgeIndexes].sort((a, b) => a - b))
  })

  it('fills the acute three-way bay apex with a simple triangle', () => {
    // A bay: a partition wall runs up to an apex where two bay walls splay out
    // toward a window. buildWallGraph leaves the apex (2000,2000) as the only
    // junction with three incident edges; the other three vertices are free
    // ends. The two outer wedges (about 166 degrees, partition against each bay
    // wall) miter cleanly and each contributes one shared miter point. In the
    // narrow wedge between the two bay walls (about 28 degrees) the two walls
    // overlap, so their near edges cross above the partition cap and that
    // crossing is the single point closing the core. A three-way junction has
    // one vertex per incident wall, so the uncovered core is a simple triangle.
    const graph = buildWallGraph([
      { id: 'part', start: { x: 2000, y: 0 }, end: { x: 2000, y: 2000 }, thickness: 100 },
      { id: 'bay-left', start: { x: 2000, y: 2000 }, end: { x: 1500, y: 4000 }, thickness: 100 },
      { id: 'bay-right', start: { x: 2000, y: 2000 }, end: { x: 2500, y: 4000 }, thickness: 100 },
    ])

    const fills: JunctionFill[] = junctionFills(
      graph,
      graph.edges.map(() => 100),
    )

    // Only the apex is a junction, so there is exactly one fill.
    expect(fills).toHaveLength(1)
    const [fill] = fills as [JunctionFill]

    // Two miter points from the obtuse wedges plus one crossing point where the
    // two acute-wedge walls' near edges meet: one vertex per incident wall.
    expect(fill.polygon).toHaveLength(3)

    // The triangle encloses real area, not a degenerate sliver.
    expect(Math.abs(signedArea(fill.polygon))).toBeGreaterThan(1)

    // Every corner of the fill hugs the apex.
    for (const p of fill.polygon) {
      expect(distance(p, { x: 2000, y: 2000 })).toBeLessThan(300)
    }

    // The triangle is simple: no two non-adjacent edges cross.
    expect(isSimplePolygon(fill.polygon)).toBe(true)
  })

  it('keeps the fill bounded when a near-parallel wedge meets at a three-way junction', () => {
    // Three walls leave the junction at the origin. The first two are nearly
    // collinear: one runs out to (1000,0) and the other to (1000,60), so the
    // wedge between them is only a few degrees wide. Their near-edge cap lines
    // run nearly parallel and, left unclamped, cross far from the vertex, which
    // would push that fill corner into a long spike. The third wall to
    // (-300,800) is well separated, so the junction core has area and a fill is
    // produced. Every corner of the fill must hug the junction core instead of
    // running away.
    const junctionVertex: Point = { x: 0, y: 0 }
    // Generous: well above the clamped corners (a few wall thicknesses) yet far
    // below the unclamped near-parallel runaway crossing (~845 from the vertex).
    const maxCornerDistanceFromVertex = 400

    const graph = buildWallGraph([
      { id: 'one', start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, thickness: 100 },
      { id: 'two', start: { x: 0, y: 0 }, end: { x: 1000, y: 60 }, thickness: 100 },
      { id: 'three', start: { x: 0, y: 0 }, end: { x: -300, y: 800 }, thickness: 100 },
    ])

    const fills: JunctionFill[] = junctionFills(
      graph,
      graph.edges.map(() => 100),
    )

    // The fill for the origin junction cites all three incident edges.
    const fill = fills.find((candidate) => candidate.edgeIndexes.length === 3)
    expect(fill).toBeDefined()
    const junctionFill = fill as JunctionFill

    // No corner escapes into a spike: every corner stays at the junction core.
    for (const corner of junctionFill.polygon) {
      expect(distance(corner, junctionVertex)).toBeLessThan(maxCornerDistanceFromVertex)
    }
  })

  it('gives a free-standing wall no fill', () => {
    // A single wall has only two free ends (incidence one each), so no junction
    // and nothing to fill.
    const graph = buildWallGraph([
      { id: 'w', start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, thickness: 100 },
    ])

    expect(
      junctionFills(
        graph,
        graph.edges.map(() => 100),
      ),
    ).toEqual([])
  })

  it('gives a clean two-way corner no fill', () => {
    // An L corner: two walls share one vertex (incidence two). A two-way corner
    // already joins solid (a clean miter or an overlapping clamp), so it leaves
    // no uncovered core and gets no fill.
    const graph = buildWallGraph([
      { id: 'a', start: { x: 0, y: 0 }, end: { x: 1000, y: 0 }, thickness: 100 },
      { id: 'b', start: { x: 1000, y: 0 }, end: { x: 1000, y: 1000 }, thickness: 100 },
    ])

    expect(
      junctionFills(
        graph,
        graph.edges.map(() => 100),
      ),
    ).toEqual([])
  })
})

/**
 * The one fill where a wall runs east from the origin, a wall of `westLength` with a free end
 * continues it west, and a partition leaves at `degrees`; `thicknesses` are theirs in that order.
 */
function fillBesideShortWall(
  thicknesses: readonly [number, number, number],
  degrees: number,
  westLength: number,
): Point[] {
  const [east, west, partition] = thicknesses
  const origin = { x: 0, y: 0 }
  const angle = (degrees * Math.PI) / 180
  const far = { x: 3000 * Math.cos(angle), y: 3000 * Math.sin(angle) }
  const { graph, thicknessByEdge } = todaysGraphAndThickness([
    createWall(origin, { x: 3000, y: 0 }, { id: 'east', thickness: east }),
    createWall({ x: -westLength, y: 0 }, origin, { id: 'west', thickness: west }),
    createWall(origin, far, { id: 'partition', thickness: partition }),
  ])
  const fills = junctionFills(graph, thicknessByEdge)
  expect(fills).toHaveLength(1)
  return fills.flatMap((fill) => fill.polygon)
}

const near = (x: number, y: number): Point => ({
  x: expect.closeTo(x, 2) as number,
  y: expect.closeTo(y, 2) as number,
})

describe('junctionFills beside a short wall with a free end', () => {
  it('stays behind the face of the thick wall where the partition cap is steep', () => {
    const polygon = fillBesideShortWall([450, 448, 114], 160, 600)

    expect(Math.max(...polygon.map((point) => point.y))).toBeLessThanOrEqual(450 / 2 + 0.01)
  })

  it('runs along the face of the thinner wall up to the corner of the partition', () => {
    const angle = (150 * Math.PI) / 180
    const face = 448 / 2
    const partitionCorner = face / Math.tan(angle) + 114 / 2 / Math.sin(angle)

    const polygon = fillBesideShortWall([450, 448, 114], 150, 300)

    expect(polygon).toContainEqual(near(0, face))
    expect(polygon).toContainEqual(near(partitionCorner, face))
  })

  it('joins the two wall corners where neither end cap reaches the other', () => {
    const polygon = fillBesideShortWall([114, 610, 450], 135, 100)

    expect(polygon).toContainEqual(near(0, -114 / 2))
    expect(Math.min(...polygon.map((point) => point.x))).toBeGreaterThanOrEqual(-100 - 0.01)
  })

  it('steps from the corner of the thinner wall square to the cap of the thick wall', () => {
    const polygon = fillBesideShortWall([114, 100, 200], 45, 300)

    expect(polygon).toContainEqual(near(0, -100 / 2))
    expect(polygon).toContainEqual(near(3.02, -55.26))
  })

  it('runs from corner to corner where neither corner lies square to the other cap', () => {
    const origin = { x: 0, y: 0 }
    const turn = (200 * Math.PI) / 180
    const bentEnd = { x: 250 * Math.cos(turn), y: 250 * Math.sin(turn) }
    const { graph, thicknessByEdge } = todaysGraphAndThickness([
      createWall(origin, { x: 3000, y: 0 }, { id: 'east', thickness: 114 }),
      createWall(bentEnd, origin, { id: 'bent', thickness: 450 }),
      createWall(origin, { x: 0, y: -3000 }, { id: 'partition', thickness: 610 }),
    ])

    const polygon = junctionFills(graph, thicknessByEdge).flatMap((fill) => fill.polygon)

    expect(sortPoints(polygon)).toEqual([
      near(-305, 107.03),
      near(-76.95, 211.43),
      near(0, 114 / 2),
      near(305, -114 / 2),
    ])
  })
})

describe('junctionFills where the ring of cap corners crosses itself', () => {
  it('gives one simple fill for each loop, both citing every wall of the junction', () => {
    const origin = { x: 0, y: 0 }
    const along = { x: 3000 * Math.cos(Math.PI / 6), y: 3000 * Math.sin(Math.PI / 6) }
    const { graph, thicknessByEdge } = todaysGraphAndThickness([
      createWall(origin, { x: 3000, y: 0 }, { id: 'east', thickness: 450 }),
      createWall({ x: -3000, y: 0 }, origin, { id: 'west', thickness: 610 }),
      createWall(origin, along, { id: 'partition', thickness: 200 }),
      createWall(origin, { x: -along.x, y: -along.y }, { id: 'over', thickness: 200 }),
    ])

    const fills = junctionFills(graph, thicknessByEdge)

    expect(fills.map((fill) => fill.edgeIndexes)).toEqual([
      [0, 1, 2, 3],
      [0, 1, 2, 3],
    ])
    expect(fills.map((fill) => isSimplePolygon(fill.polygon))).toEqual([true, true])
    const loops = fills.map((fill) => sortPoints(fill.polygon))
    expect(loops.sort((a, b) => (a[0] as Point).x - (b[0] as Point).x)).toEqual([
      [near(-728.28, -305), near(-189.71, -225), near(0, -305), near(147.97, -30.04)],
      [near(147.97, -30.04), near(328.28, 305), near(589.71, 225)],
    ])
  })
})
