import { afterEach, describe, expect, it, vi } from 'vitest'
import { WALK_EYE_HEIGHT_MM } from '../../core'
import {
  GROUND,
  HEADING,
  MIDDLE,
  PIECE_DEPTH_MM,
  PIECE_WIDTH_MM,
  WALKER_RADIUS_MM,
  WEST_WALL_FACE,
  cameraPosition,
  enterWalk,
  leaveWalk,
  pieceAt,
  walk,
  walkIntoGapThenSideways,
} from './walk-solids-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

afterEach(leaveWalk)

/** Walks north from the south end of the room, for one second, at a piece in the middle of it. */
function walkNorthAtPiece(height: number) {
  enterWalk({
    furniture: [pieceAt(MIDDLE, height)],
    floorId: GROUND.id,
    from: { x: MIDDLE, z: -1000 },
    yaw: HEADING.north,
  })
  return walk('KeyW', 60)
}

describe('walking into furniture', () => {
  it('stops at the standoff from a piece 750 mm high', () => {
    walkNorthAtPiece(750)

    const nearSide = -MIDDLE + PIECE_DEPTH_MM / 2
    expect(cameraPosition().x).toBeCloseTo(MIDDLE, 0)
    expect(cameraPosition().z).toBeCloseTo(nearSide + WALKER_RADIUS_MM, 0)
  })

  it('passes over a piece 10 mm high without the eye rising', () => {
    const path = walkNorthAtPiece(10)

    expect(cameraPosition().z).toBeCloseTo(-4000, 0)
    expect(new Set(path.map((spot) => spot.y))).toEqual(
      new Set([GROUND.elevation + WALK_EYE_HEIGHT_MM]),
    )
  })
})

describe('walking into furniture that stands 300 mm from a wall', () => {
  it.each([30, 10])(
    'stays outside the piece after walking into the gap at %i frames per second',
    (framesPerSecond) => {
      const westFace = WEST_WALL_FACE + 300
      const nearFace = -MIDDLE + PIECE_DEPTH_MM / 2

      const path = walkIntoGapThenSideways(
        { furniture: [pieceAt(westFace + PIECE_WIDTH_MM / 2, 750)] },
        1 / framesPerSecond,
      )

      const inside = path.filter(
        ({ x, z }) =>
          x > westFace &&
          x < westFace + PIECE_WIDTH_MM &&
          Math.abs(z + MIDDLE) < PIECE_DEPTH_MM / 2,
      )
      const standsOffWall = WEST_WALL_FACE + WALKER_RADIUS_MM
      expect(Math.min(...path.map((spot) => spot.z))).toBeLessThan(nearFace + 500)
      expect(Math.min(...path.map((spot) => spot.x))).toBeGreaterThanOrEqual(standsOffWall - 0.5)
      expect(inside).toEqual([])
    },
  )
})
