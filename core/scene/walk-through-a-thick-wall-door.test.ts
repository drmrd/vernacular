import { describe, expect, it } from 'vitest'

import type { FurnitureSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import {
  furnitureSegmentsForWalk,
  resolveWalkCollision,
  sweepWalkCollision,
  type PlanarPoint,
} from './walk-collision'
import {
  halfOf,
  MIDDLE_MM,
  nearest,
  piecesBeside,
  RADIUS_MM,
  WALL_LENGTH_MM,
  walk,
  wallWithDoors,
  type WallBuild,
  type Walk,
} from './walk-through-a-thick-wall-door-test-support'

const START_Z_MM = 2000
/** Where two seconds at walking speed end when nothing is in the way. */
const PAST_THE_WALL_Z_MM = -4000
const CONTACT_MM = 0.01

const WALL_450: WallBuild = { thickness: 450 }
const WALL_600: WallBuild = { thickness: 600 }
const PARTITION: WallBuild = { thickness: 114 }
const STONE: WallBuild = { thickness: 114, constructionProfile: 'solid-masonry-stone' }
const BRICK: WallBuild = { thickness: 114, constructionProfile: 'solid-masonry-brick' }

const before = (x: number, fps = 60): Walk => ({
  from: { x, z: START_Z_MM },
  key: 'forward',
  fps,
})
const lastOf = (path: PlanarPoint[]): PlanarPoint => path[path.length - 1]!

function expectAt(point: PlanarPoint, x: number, z: number): void {
  expect(point.x).toBeCloseTo(x, 3)
  expect(point.z).toBeCloseTo(z, 3)
}

const throughEach = [
  ...[WALL_450, WALL_600].flatMap(({ thickness }) =>
    [610, 813, 864].map((width) => ({ thickness, width })),
  ),
  ...[PARTITION, WALL_450].map(({ thickness }) => ({ thickness, width: 457 })),
].flatMap((door) => [30, 60, 120].map((fps) => ({ ...door, fps })))

describe('walking through an open door in a thick wall', () => {
  it.each(throughEach)(
    'passes a $width mm door in a $thickness mm wall at $fps frames per second',
    ({ thickness, width, fps }) => {
      const segments = wallWithDoors({ thickness }, [{ width }])

      expectAt(lastOf(walk(segments, before(MIDDLE_MM, fps))), MIDDLE_MM, PAST_THE_WALL_Z_MM)
    },
  )

  it.each([
    { name: 'stone', build: STONE },
    { name: 'brick', build: BRICK },
  ])('passes a door in a wall that a $name profile makes thick', ({ build }) => {
    const segments = wallWithDoors(build, [{ width: 610 }])

    expectAt(lastOf(walk(segments, before(MIDDLE_MM))), MIDDLE_MM, PAST_THE_WALL_Z_MM)
  })

  it.each([MIDDLE_MM - 50, MIDDLE_MM + 50])(
    'walks straight through when aimed off the center, at x = %s',
    (x) => {
      const segments = wallWithDoors(WALL_600, [{ width: 813 }])

      expectAt(lastOf(walk(segments, before(x))), x, PAST_THE_WALL_Z_MM)
    },
  )

  it('passes a door in a 200 mm partition', () => {
    const segments = wallWithDoors({ thickness: 200 }, [{ width: 610 }])

    expectAt(lastOf(walk(segments, before(MIDDLE_MM))), MIDDLE_MM, PAST_THE_WALL_Z_MM)
  })
})

describe('the wall beside an open door', () => {
  const door = { width: 813 }
  const jamb = MIDDLE_MM + door.width / 2

  it.each([
    { name: 'a 600 mm wall', build: WALL_600 },
    { name: 'a wall with a stone profile', build: STONE },
  ])('stops the walker at their radius from the face of $name', ({ build }) => {
    const path = walk(wallWithDoors(build, [door]), before(1500))

    expectAt(lastOf(path), 1500, halfOf(build) + RADIUS_MM)
  })

  it('slides the walker off a jamb corner into the doorway', () => {
    const path = walk(wallWithDoors(WALL_600, [door]), before(jamb - 100))

    expect(lastOf(path).x).toBeCloseTo(jamb - RADIUS_MM, 0)
    expect(lastOf(path).z).toBeLessThan(-halfOf(WALL_600) - RADIUS_MM)
    expect(nearest(path, piecesBeside(door), 300)).toBeGreaterThan(RADIUS_MM - CONTACT_MM)
  })

  it.each([0, 100])('keeps the radius from a jamb corner aimed %s mm into the wall', (into) => {
    const path = walk(wallWithDoors(WALL_600, [door]), before(jamb + into))

    expect(nearest(path, piecesBeside(door), 300)).toBeGreaterThan(RADIUS_MM - CONTACT_MM)
  })

  it.each([
    { key: 'right' as const, x: jamb - RADIUS_MM },
    { key: 'left' as const, x: MIDDLE_MM - door.width / 2 + RADIUS_MM },
  ])('stops a walker in the doorway who steps $key at their radius', ({ key, x }) => {
    const from = { x: MIDDLE_MM, z: 0 }

    const path = walk(wallWithDoors(WALL_600, [door]), { from, key, seconds: 1 })

    expectAt(lastOf(path), x, 0)
  })

  it('stays solid across the doorway while the door is shut', () => {
    const path = walk(wallWithDoors(WALL_600, [door], 'shut'), before(MIDDLE_MM))

    expectAt(lastOf(path), MIDDLE_MM, 300 + RADIUS_MM)
  })

  it.each([
    { end: 0, away: -1 },
    { end: WALL_LENGTH_MM, away: 1 },
  ])('keeps the free end of the wall round, at x = $end', ({ end, away }) => {
    const segments = wallWithDoors(WALL_600, [door])

    const pushed = resolveWalkCollision({ x: end + away * 300, z: 300 }, segments, RADIUS_MM)

    const reach = (300 + RADIUS_MM) / Math.SQRT2
    expectAt(pushed, end + away * reach, reach)
  })
})

/** A sofa from x = 1000 to 2500 whose near side stands at world z = `nearZ`. */
function sofaAt(nearZ: number): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: 'furniture:sofa',
    kind: 'furniture',
    floorId: 'g',
    footprintCorners: [
      { x: 1000, y: -nearZ },
      { x: 2500, y: -nearZ },
      { x: 2500, y: -nearZ - 900 },
      { x: 1000, y: -nearZ - 900 },
    ],
    elevationZ: 0,
    height: 800,
    assetRef: { scope: 'project', contentHash: 'sofa' },
  })
}

describe('far from an open door', () => {
  const wall: WallBuild = { thickness: 150 }
  const door = { width: 800, center: 4900 }

  /** Where a walker ends who walks along the gap between a sofa and the wall, toward the door. */
  function endsAlongAGapOf(gap: number): Record<'open' | 'shut', PlanarPoint> {
    const sofa = furnitureSegmentsForWalk([sofaAt(halfOf(wall) + gap)])
    const alongTheGap: Walk = { from: { x: 300, z: halfOf(wall) + gap / 2 }, key: 'right' }
    const endWith = (leaves: 'open' | 'shut') =>
      lastOf(walk([...wallWithDoors(wall, [door], leaves), ...sofa], alongTheGap))
    return { open: endWith('open'), shut: endWith('shut') }
  }

  it('leaves the walk between a sofa and the wall as it is, in a gap of 399 mm', () => {
    const { open, shut } = endsAlongAGapOf(399)

    expect(open.x).toBeGreaterThan(5000)
    expectAt(open, shut.x, shut.z)
  })

  it.each([380, 350])(
    'stops the walker before the sofa as it is, at a gap of %s mm that is too narrow',
    (gap) => {
      const { open, shut } = endsAlongAGapOf(gap)

      expect(open.x).toBeLessThan(1000)
      expectAt(open, shut.x, shut.z)
    },
  )
})

describe('two doors with a pier of 300 mm between them', () => {
  const west = { width: 813, center: MIDDLE_MM - 556.5 }
  const east = { width: 813, center: MIDDLE_MM + 556.5 }
  const segments = wallWithDoors(WALL_600, [west, east])

  it.each([west.center, east.center])('lets the walker through the door at x = %s', (x) => {
    expectAt(lastOf(walk(segments, before(x))), x, PAST_THE_WALL_Z_MM)
  })

  it('stops the walker at the pier', () => {
    expectAt(lastOf(walk(segments, before(MIDDLE_MM))), MIDDLE_MM, 300 + RADIUS_MM)
  })
})

const WALLS = [PARTITION, WALL_450, WALL_600]
const RATES = [20, 30, 60, 120]

const narrow = WALLS.flatMap((build) =>
  [300, 357, 380].flatMap((width) =>
    RATES.flatMap((fps) => [0, 50].map((off) => ({ thickness: build.thickness, width, fps, off }))),
  ),
)

describe('a doorway narrower than the walker', () => {
  it.each(narrow)(
    'stops them: $width mm in $thickness mm at $fps fps, aimed $off mm off center',
    ({ thickness, width, fps, off }) => {
      const segments = wallWithDoors({ thickness }, [{ width }])

      const path = walk(segments, before(MIDDLE_MM + off, fps))

      expect(lastOf(path).z).toBeGreaterThan(thickness / 2)
      expect(nearest(path, piecesBeside({ width }), thickness / 2)).toBeGreaterThan(
        RADIUS_MM - CONTACT_MM,
      )
    },
  )

  it.each(WALLS.flatMap(({ thickness }) => RATES.map((fps) => ({ thickness, fps }))))(
    'no longer stops them at 400 mm, in $thickness mm at $fps fps',
    ({ thickness, fps }) => {
      const segments = wallWithDoors({ thickness }, [{ width: 400 }])

      expectAt(lastOf(walk(segments, before(MIDDLE_MM, fps))), MIDDLE_MM, PAST_THE_WALL_Z_MM)
    },
  )

  it.each<{ key: 'forward' | 'back'; side: number }>([
    { key: 'forward', side: -1 },
    { key: 'back', side: 1 },
  ])('lets a walker who stands in it walk $key out of it', ({ key, side }) => {
    const segments = wallWithDoors(WALL_600, [{ width: 380 }])

    const path = walk(segments, { from: { x: MIDDLE_MM, z: 0 }, key, seconds: 1 })

    expect(lastOf(path).z * side).toBeGreaterThan(1000)
  })
})

/** mulberry32: numbers in [0, 1) that repeat for the same seed. */
function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

describe('200 random moves around an open door', () => {
  it('never leave the walker nearer than their radius to the wall', () => {
    const door = { width: 813 }
    const segments = wallWithDoors(WALL_600, [door])
    const random = seededRandom(20261225)
    let position = { x: MIDDLE_MM, z: 1500 }
    const reached = Array.from({ length: 200 }, () => {
      const target = { x: 2000 + random() * 2000, z: random() * 3000 - 1500 }
      position = sweepWalkCollision(position, target, { segments, radius: RADIUS_MM })
      return position
    })

    // Without a visit to the far side the moves would never have tried the doorway.
    expect(reached.some(({ z }) => z < -300)).toBe(true)
    expect(nearest(reached, piecesBeside(door), 300)).toBeGreaterThan(RADIUS_MM - CONTACT_MM)
  })
})
