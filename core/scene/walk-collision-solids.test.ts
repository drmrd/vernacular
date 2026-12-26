import { describe, expect, it } from 'vitest'
import type { ChimneySceneNode } from './chimney-scene-node'
import type { FurnitureSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'
import {
  WALK_STEP_HEIGHT_MM,
  chimneySegmentsForWalk,
  furnitureSegmentsForWalk,
  sweepWalkCollision,
  type WallSegment,
} from './walk-collision'

// A piece or a stack segment, from its underside to its top, in millimeters above the floor.
interface Heights {
  bottom: number
  top: number
}

function piece({ bottom, top }: Heights): FurnitureSceneNode {
  return sceneNode<FurnitureSceneNode>({
    id: 'furniture:flat',
    kind: 'furniture',
    floorId: 'f1',
    footprintCorners: [
      { x: 0, y: 1000 },
      { x: 3000, y: 1000 },
      { x: 3000, y: 3000 },
      { x: 0, y: 3000 },
    ],
    elevationZ: bottom,
    height: top - bottom,
    assetRef: { scope: 'project', contentHash: 'abc123' },
  })
}

function stack({ bottom, top }: Heights): ChimneySceneNode {
  return sceneNode<ChimneySceneNode>({
    id: 'chimney:stack:f1',
    kind: 'chimney',
    chimneyId: 'stack',
    floorId: 'f1',
    corners: [
      { x: 1000, y: 2000 },
      { x: 1610, y: 2000 },
      { x: 1610, y: 2610 },
      { x: 1000, y: 2610 },
    ],
    bottom,
    top,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  })
}

describe('what a walker steps over', () => {
  it('is a piece whose top is at most 200 mm above the floor', () => {
    expect(furnitureSegmentsForWalk([piece({ bottom: 0, top: 10 })])).toEqual([])
    expect(furnitureSegmentsForWalk([piece({ bottom: 0, top: 200 })])).toEqual([])
    expect(furnitureSegmentsForWalk([piece({ bottom: 100, top: 200 })])).toEqual([])
    expect(WALK_STEP_HEIGHT_MM).toBe(200)
  })

  it('is not a piece whose top is higher than that, however thin the piece is', () => {
    expect(furnitureSegmentsForWalk([piece({ bottom: 0, top: 201 })])).toHaveLength(4)
    expect(furnitureSegmentsForWalk([piece({ bottom: 150, top: 250 })])).toHaveLength(4)
    expect(furnitureSegmentsForWalk([piece({ bottom: 500, top: 520 })])).toHaveLength(4)
  })

  it('still passes under a piece whose underside is at the headroom', () => {
    expect(furnitureSegmentsForWalk([piece({ bottom: 2000, top: 2300 })])).toEqual([])
  })
})

describe('chimneySegmentsForWalk', () => {
  it('gives the four sides of a stack, with plan north as world -Z', () => {
    expect(chimneySegmentsForWalk([stack({ bottom: 0, top: 2700 })])).toEqual([
      { start: { x: 1000, z: -2000 }, end: { x: 1610, z: -2000 } },
      { start: { x: 1610, z: -2000 }, end: { x: 1610, z: -2610 } },
      { start: { x: 1610, z: -2610 }, end: { x: 1000, z: -2610 } },
      { start: { x: 1000, z: -2610 }, end: { x: 1000, z: -2000 } },
    ])
  })

  it('blocks with a stack that comes up through the floor', () => {
    expect(chimneySegmentsForWalk([stack({ bottom: -450, top: 2700 })])).toHaveLength(4)
  })

  it('gives nothing for a stack that ends no more than a step above the floor', () => {
    expect(chimneySegmentsForWalk([stack({ bottom: -450, top: 200 })])).toEqual([])
  })

  it('gives nothing for a stack that begins at the headroom', () => {
    expect(chimneySegmentsForWalk([stack({ bottom: 2000, top: 2700 })])).toEqual([])
  })
})

describe('a walk step into a gap a little too narrow for the walker', () => {
  it('is taken when it ends no more than a millimeter too close to one side', () => {
    const along = (x: number) => ({ start: { x, z: 0 }, end: { x, z: 5000 } })
    const eastSide = along(499.5)
    const westSide = along(0)

    const end = sweepWalkCollision(
      { x: 249.75, z: -100 },
      { x: 249.75, z: 100 },
      { segments: [westSide, eastSide], radius: 250 },
    )

    expect(end.x).toBeCloseTo(249.5)
    expect(end.z).toBeCloseTo(100)
  })
})

/** A piece from x = 400 to 1300 beside a wall 200 mm thick on x = 0: a gap of 300 mm. */
function pieceBesideWall(): WallSegment[] {
  const besideWall: FurnitureSceneNode = {
    ...piece({ bottom: 0, top: 750 }),
    footprintCorners: [
      { x: 400, y: -1000 },
      { x: 1300, y: -1000 },
      { x: 1300, y: 1000 },
      { x: 400, y: 1000 },
    ],
  }
  const wall = { start: { x: 0, z: -5000 }, end: { x: 0, z: 5000 }, thickness: 200 }
  return [...furnitureSegmentsForWalk([besideWall]), wall]
}

describe('a walker who is already too close on both sides', () => {
  it('can still walk along the gap', () => {
    const along = (x: number) => ({ start: { x, z: -5000 }, end: { x, z: 5000 } })
    const solidFace = along(400)
    const wall = along(100)

    const end = sweepWalkCollision(
      { x: 350, z: 0 },
      { x: 350, z: 1000 },
      { segments: [solidFace, wall], radius: 250 },
    )

    expect(end.x).toBeCloseTo(350)
    expect(end.z).toBeCloseTo(1000)
  })
  it('can walk from the middle of the gap past the end of a piece', () => {
    const segments = pieceBesideWall()

    let walker = { x: 250, z: 0 }
    for (let sweep = 0; sweep < 60; sweep += 1) {
      const ahead = { x: walker.x, z: walker.z + 50 }
      walker = sweepWalkCollision(walker, ahead, { segments, radius: 250 })
    }

    expect(walker.z).toBeGreaterThan(1250)
    expect(walker.x).toBeCloseTo(350)
  })

  it.each([
    { toward: 'the wall', degrees: -10 },
    { toward: 'the piece', degrees: 10 },
  ])('can leave a gap of 300 mm at 10 degrees toward $toward', ({ degrees }) => {
    const turn = (degrees * Math.PI) / 180
    const stride = { x: 50 * Math.sin(turn), z: 50 * Math.cos(turn) }

    let walker = { x: 250, z: 0 }
    const path = Array.from({ length: 60 }, () => {
      const ahead = { x: walker.x + stride.x, z: walker.z + stride.z }
      walker = sweepWalkCollision(walker, ahead, { segments: pieceBesideWall(), radius: 250 })
      return walker
    })

    expect(walker.z).toBeGreaterThan(1250)
    for (const { x } of path.filter(({ z }) => z <= 1000)) {
      expect(x).toBeGreaterThan(100)
      expect(x).toBeLessThan(400)
    }
  })
})

// A point or a step in world coordinates, turned by 30 degrees about the origin.
function turned(x: number, z: number) {
  const turn = Math.PI / 6
  return {
    x: x * Math.cos(turn) - z * Math.sin(turn),
    z: x * Math.sin(turn) + z * Math.cos(turn),
  }
}

function turnedFootprintCorner(x: number, z: number) {
  const world = turned(x, z)
  return { x: world.x, y: -world.z }
}

describe('a walker in a narrow gap that lies along no axis', () => {
  it('can walk from the middle of the gap past the end of a piece', () => {
    const besideWall: FurnitureSceneNode = {
      ...piece({ bottom: 0, top: 750 }),
      footprintCorners: [
        turnedFootprintCorner(400, 1000),
        turnedFootprintCorner(1300, 1000),
        turnedFootprintCorner(1300, -1000),
        turnedFootprintCorner(400, -1000),
      ],
    }
    const wall = { start: turned(0, -5000), end: turned(0, 5000), thickness: 200 }
    const segments = [...furnitureSegmentsForWalk([besideWall]), wall]
    const stride = turned(0, 50)

    let walker = turned(250, 0)
    for (let sweep = 0; sweep < 60; sweep += 1) {
      const ahead = { x: walker.x + stride.x, z: walker.z + stride.z }
      walker = sweepWalkCollision(walker, ahead, { segments, radius: 250 })
    }

    const alongGap = turned(0, 1)
    const acrossGap = turned(1, 0)
    expect(walker.x * alongGap.x + walker.z * alongGap.z).toBeGreaterThan(1250)
    expect(walker.x * acrossGap.x + walker.z * acrossGap.z).toBeCloseTo(350)
  })
})
