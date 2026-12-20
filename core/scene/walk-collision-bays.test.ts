import { describe, expect, it } from 'vitest'
import { bayHouseWallNodes } from '../bay/bay-scene-nodes-test-support'
import { linePath } from '../geometry/wall-path'
import type { OpeningSceneNode, WallSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import { sweepWalkCollision, wallSegmentsForWalk, type WallSegment } from './walk-collision'

const RADIUS_MM = 250

/** The two x values of each segment on the south wall line, west end first. Plan y is world -z. */
function southSpans(segments: readonly WallSegment[]): number[][] {
  return segments
    .filter(({ start, end }) => start.z === 0 && end.z === 0)
    .map(({ start, end }) => [start.x, end.x].sort((a, b) => a - b))
    .sort(([a], [b]) => (a ?? 0) - (b ?? 0))
}

function doorInTheSouthWall(x: number, width: number): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:door',
    kind: 'opening',
    floorId: 'ground',
    type: 'single-swing-door',
    hostWallId: 'south',
    center: { x, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width,
    height: 2000,
    sillHeight: 0,
    hostThickness: 150,
    orientation: { hinge: 'start', facing: 'positive' },
  })
}

describe('walking on a floor with a bay', () => {
  it('lets the walker from the room into the bay and stops at the front of the bay', () => {
    const segments = wallSegmentsForWalk(bayHouseWallNodes(), [])

    const reached = sweepWalkCollision(
      { x: 4000, z: -1000 },
      { x: 4000, z: 2000 },
      { segments, radius: RADIUS_MM },
    )

    // The front stands at z = 600. The walker stops half a wall and its own radius before it.
    expect(reached.x).toBeCloseTo(4000, 6)
    expect(reached.z).toBeCloseTo(600 - 75 - RADIUS_MM, 6)
  })

  it('leaves the wall solid on both sides of the bay', () => {
    expect(southSpans(wallSegmentsForWalk(bayHouseWallNodes(), []))).toEqual([
      [0, 2800],
      [5200, 8000],
    ])
  })

  it('cuts an open door beside the bay as well', () => {
    const door = doorInTheSouthWall(1500, 900)

    const segments = wallSegmentsForWalk(bayHouseWallNodes(), [door], new Set([door.id]))

    expect(southSpans(segments)).toEqual([
      [0, 1050],
      [1950, 2800],
      [5200, 8000],
    ])
  })

  it('measures the stretch from the start of a wall that is drawn the other way', () => {
    const westward: WallSceneNode = {
      ...bayHouseWallNodes()[0]!,
      path: linePath({ x: 8000, y: 0 }, { x: 0, y: 0 }),
      openStretches: [{ from: 1000, to: 3000 }],
    }

    expect(southSpans(wallSegmentsForWalk([westward], []))).toEqual([
      [0, 5000],
      [7000, 8000],
    ])
  })
})
