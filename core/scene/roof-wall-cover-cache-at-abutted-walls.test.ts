import { describe, expect, it } from 'vitest'
import { roofOfCorners } from '../roof/joined-roof-samples-test-support'
import { straightPorch } from '../roof/porch-run-on-test-support'
import { samplePorch } from '../porch/porch-samples-test-support'
import {
  DEPTH_MM,
  leanTo,
  reachOf,
  wall,
  wallAlong,
  withWalls,
} from './abutted-wall-cover-test-support'
import {
  porchNodeOfId,
  porchNodesTwice,
  projectOf,
  roofNodeOfId,
  roofNodesTwice,
} from './porch-reuse-test-support'
import { coverOf, heightsOver } from './roof-wall-cover-test-support'

/** A change to the abutted wall, and how far short of the edge line the cover then ends. */
const WALL_CHANGES = [
  { change: 'gets thicker', offset: 0, thickness: 300, short: 150 },
  { change: 'moves toward the roof', offset: -50, thickness: 200, short: 150 },
  { change: 'moves clear of the edge line', offset: 500, thickness: 200, short: 0 },
]

/** A roof that ends against a wall on x = 5000 and lies below the porch roof beside it. */
const neighborRoof = {
  ...roofOfCorners(
    'roof-neighbor',
    [
      { point: { x: 5000, y: -2000 }, kind: 'gable' },
      { point: { x: 6000, y: -2000 }, kind: 'eave' },
      { point: { x: 6000, y: 0 }, kind: 'gable' },
      { point: { x: 5000, y: 0 }, kind: 'abutting' },
    ],
    0,
  ),
  plateHeight: 1700,
}

describe('a cached node after the wall its roof ends against changes', () => {
  it.each(WALL_CHANGES)('is a new roof node when the wall $change', (after) => {
    const base = projectOf([leanTo('north')], [])
    const changed = wallAlong(DEPTH_MM + after.offset, after.thickness)

    const nodes = roofNodesTwice(withWalls(base, [wallAlong(DEPTH_MM)]), withWalls(base, [changed]))
    const first = roofNodeOfId(nodes.before, 'lean-to')
    const second = roofNodeOfId(nodes.after, 'lean-to')

    expect(reachOf(coverOf(first))[1]).toBe(DEPTH_MM - 100)
    expect(second).not.toBe(first)
    expect(reachOf(coverOf(second))[1]).toBe(DEPTH_MM - after.short)
  })

  it.each(WALL_CHANGES)('is a new porch node when the wall $change', (after) => {
    const porch = samplePorch()
    const edgeY = 2400
    const base = projectOf([], [porch])

    const nodes = porchNodesTwice(
      withWalls(base, [wallAlong(edgeY)]),
      withWalls(base, [wallAlong(edgeY + after.offset, after.thickness)]),
    )
    const first = porchNodeOfId(nodes.before, porch.id)
    const second = porchNodeOfId(nodes.after, porch.id)

    expect(reachOf(coverOf(first.roof))[1]).toBe(edgeY - 100)
    expect(second).not.toBe(first)
    expect(reachOf(coverOf(second.roof))[1]).toBe(edgeY - after.short)
  })

  it('is a new porch node when a wall that only a neighbor roof ends against gets thicker', () => {
    const porch = straightPorch(1000, 5000)
    const base = projectOf([neighborRoof], [porch])
    const southWall = wallAlong(0)
    const between = (thickness: number) => wall({ x: 5000, y: -2000 }, { x: 5000, y: 0 }, thickness)

    const nodes = porchNodesTwice(
      withWalls(base, [southWall, between(200)]),
      withWalls(base, [southWall, between(300)]),
    )
    const first = porchNodeOfId(nodes.before, porch.id)
    const second = porchNodeOfId(nodes.after, porch.id)

    const overNeighbor = { x: 5123, y: -53 }
    expect(heightsOver(coverOf(first.roof), overNeighbor)).toHaveLength(1)
    expect(second).not.toBe(first)
    expect(heightsOver(coverOf(second.roof), overNeighbor)).toEqual([])
  })
})
