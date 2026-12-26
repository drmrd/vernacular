import { describe, expect, it } from 'vitest'

import { createWall } from '../model/factories'
import type { Point } from '../model/types'
import { junctionFills } from './junction-fill'
import { near, sortPoints } from './junction-fill-test-support'
import { todaysGraphAndThickness } from './plan-geometry-test-support'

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
