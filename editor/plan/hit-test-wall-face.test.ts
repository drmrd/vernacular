import { describe, it, expect } from 'vitest'
import { linePath, effectiveWallThickness, type WallSceneNode } from '../../core'
import { hitTestWallFace } from './hit-test-wall-face'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const WALL_THICKNESS_MM = 200
const HALF_THICKNESS_MM = WALL_THICKNESS_MM / 2
const TOLERANCE_MM = 150

// Matches the sample wall in draw-plan-test-fixtures.ts, whose 'solid-masonry-brick'
// assembly (231 mm) is the construction-profile fixture ADR-0160's follow-up covers.
const MASONRY_WALL_RAW_THICKNESS_MM = 114
const MASONRY_HIT_TOLERANCE_MM = 5

// A horizontal wall running left to right along the x axis through the origin.
// Its direction is +x, so the perpendicular is +y: the `left` face sits above
// (positive y) and the `right` face below (negative y), matching offsetBand.
function horizontalWall(): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'w1',
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
    thickness: WALL_THICKNESS_MM,
  })
}

describe('hitTestWallFace', () => {
  it('resolves the left face for a point on the positive-perpendicular side of the wall', () => {
    const wall = horizontalWall()

    const hit = hitTestWallFace([wall], { x: 500, y: HALF_THICKNESS_MM }, TOLERANCE_MM)

    expect(hit).toEqual({ wallId: 'w1', side: 'left', alongMm: 500 })
  })

  it('resolves the right face for a point on the negative-perpendicular side of the wall', () => {
    const wall = horizontalWall()

    const hit = hitTestWallFace([wall], { x: 500, y: -HALF_THICKNESS_MM }, TOLERANCE_MM)

    expect(hit).toEqual({ wallId: 'w1', side: 'right', alongMm: 500 })
  })

  it('returns null when the point is past the tolerance band beyond the outer face', () => {
    const wall = horizontalWall()

    const beyond = HALF_THICKNESS_MM + TOLERANCE_MM + 1
    const hit = hitTestWallFace([wall], { x: 500, y: beyond }, TOLERANCE_MM)

    expect(hit).toBeNull()
  })

  it('returns null when the point lies off the end of the wall segment', () => {
    const wall = horizontalWall()

    const hit = hitTestWallFace(
      [wall],
      { x: 1000 + TOLERANCE_MM + 1, y: HALF_THICKNESS_MM },
      TOLERANCE_MM,
    )

    expect(hit).toBeNull()
  })

  it('returns null when there are no walls', () => {
    const hit = hitTestWallFace([], { x: 500, y: HALF_THICKNESS_MM }, TOLERANCE_MM)

    expect(hit).toBeNull()
  })
})

describe('hitTestWallFace along the wall', () => {
  it.each([
    { place: 'start', x: 0 },
    { place: 'middle', x: 500 },
    { place: 'end', x: 1000 },
  ])('gives the distance from the start of the wall at its $place', ({ x }) => {
    const hit = hitTestWallFace([horizontalWall()], { x, y: HALF_THICKNESS_MM }, TOLERANCE_MM)

    expect(hit).toEqual({ wallId: 'w1', side: 'left', alongMm: x })
  })

  it('measures the distance on the line of a sloped wall', () => {
    // It runs along the 3-4-5 direction; the point is 1000 mm along it and 80 mm to one side.
    const sloped = {
      ...horizontalWall(),
      path: linePath({ x: 1000, y: 1000 }, { x: 4000, y: 5000 }),
    }

    const hit = hitTestWallFace([sloped], { x: 1536, y: 1848 }, TOLERANCE_MM)

    expect(hit?.alongMm).toBeCloseTo(1000)
  })
})

describe('hitTestWallFace on a wall with a construction profile', () => {
  it('resolves the face at the assembly thickness ADR-0160 draws, not the raw wall thickness', () => {
    const wall: WallSceneNode = {
      ...horizontalWall(),
      thickness: MASONRY_WALL_RAW_THICKNESS_MM,
      constructionProfile: 'solid-masonry-brick',
    }
    const halfAssembly = effectiveWallThickness(wall) / 2

    const hit = hitTestWallFace([wall], { x: 500, y: halfAssembly }, MASONRY_HIT_TOLERANCE_MM)

    expect(hit).toEqual({ wallId: 'w1', side: 'left', alongMm: 500 })
  })
})

describe('hitTestWallFace on a thick wall', () => {
  const thick = (): WallSceneNode => ({ ...horizontalWall(), thickness: 600 })

  it.each([
    { y: 10, side: 'left' },
    { y: -10, side: 'right' },
    { y: 200, side: 'left' },
    { y: -200, side: 'right' },
  ])('names the $side face for a point at y = $y inside the body', ({ y, side }) => {
    expect(hitTestWallFace([thick()], { x: 500, y }, TOLERANCE_MM)).toEqual({
      wallId: 'w1',
      side,
      alongMm: 500,
    })
  })

  it.each([
    { y: 10, side: 'left' },
    { y: -10, side: 'right' },
    { y: 302, side: 'left' },
    { y: -302, side: 'right' },
  ])('gives the $side face at y = $y with a small tolerance', ({ y, side }) => {
    expect(hitTestWallFace([thick()], { x: 500, y }, 3)).toEqual({
      wallId: 'w1',
      side,
      alongMm: 500,
    })
  })

  it.each([304, -304])('gives no face at y = %s with a small tolerance', (y) => {
    expect(hitTestWallFace([thick()], { x: 500, y }, 3)).toBeNull()
  })

  it('keeps the band of the tolerance beyond each face', () => {
    const at = (y: number) => hitTestWallFace([thick()], { x: 500, y }, TOLERANCE_MM)

    expect(at(440)).toEqual({ wallId: 'w1', side: 'left', alongMm: 500 })
    expect(at(-440)).toEqual({ wallId: 'w1', side: 'right', alongMm: 500 })
    expect(at(460)).toBeNull()
  })
})
