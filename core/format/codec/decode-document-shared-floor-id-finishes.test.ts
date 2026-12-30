import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment, surfaceKey, type SurfaceTreatment } from '../../model/paint'
import {
  SHARED_FLOOR_ID,
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import { projectRead } from './shared-floor-id-read-test-support'

const OAK = solidTreatment(colorFromHex('#8a5a2b'), 'matte')
const CREAM = solidTreatment(colorFromHex('#f4ecd8'), 'flat')
const BRICK_RED = solidTreatment(colorFromHex('#8c3b2a'), 'matte')
const FRONT_WALL_KEY = surfaceKey({ kind: 'wall-face', wallId: 'wall-front', side: 'left' })

function floorKey(floorId: string): string {
  return surfaceKey({ kind: 'floor', floorId })
}

function ceilingKey(floorId: string): string {
  return surfaceKey({ kind: 'ceiling', floorId })
}

function claddingKey(floorId: string): string {
  return surfaceKey({ kind: 'story-exterior', floorId })
}

function storyWallsKey(floorId: string): string {
  return surfaceKey({ kind: 'story-walls', floorId })
}

/** The paint of a file with three stories of one id, and the ids that the upper two get. */
function paintRead(paint: Record<string, SurfaceTreatment>) {
  const stories = projectWithFloors(groundStory(), upperStory(), upperStory('Attic'))
  const read = projectRead({ ...stories, paint })
  const [, upper, attic] = read.floors.map(({ id }) => id) as [string, string, string]
  return { read: read.paint, upper, attic }
}

describe('decoding the finishes of floors that share an id', () => {
  it('gives each later story the finishes of the floor and the ceiling', () => {
    const stored = {
      [floorKey(SHARED_FLOOR_ID)]: OAK,
      [ceilingKey(SHARED_FLOOR_ID)]: CREAM,
      [FRONT_WALL_KEY]: CREAM,
    }

    const { read, upper, attic } = paintRead(stored)

    expect(read).toStrictEqual({
      ...stored,
      [floorKey(upper)]: OAK,
      [ceilingKey(upper)]: CREAM,
      [floorKey(attic)]: OAK,
      [ceilingKey(attic)]: CREAM,
    })
  })

  it('adds no finish of the ceiling when only the floor has one', () => {
    const { read, upper, attic } = paintRead({ [floorKey(SHARED_FLOOR_ID)]: OAK })

    expect(read).toStrictEqual({
      [floorKey(SHARED_FLOOR_ID)]: OAK,
      [floorKey(upper)]: OAK,
      [floorKey(attic)]: OAK,
    })
  })

  it('gives each later story the cladding of the walls outside', () => {
    const { read, upper, attic } = paintRead({ [claddingKey(SHARED_FLOOR_ID)]: BRICK_RED })

    expect(read).toStrictEqual({
      [claddingKey(SHARED_FLOOR_ID)]: BRICK_RED,
      [claddingKey(upper)]: BRICK_RED,
      [claddingKey(attic)]: BRICK_RED,
    })
  })

  it('gives each later story the covering of the walls inside', () => {
    const { read, upper, attic } = paintRead({ [storyWallsKey(SHARED_FLOOR_ID)]: CREAM })

    expect(read).toStrictEqual({
      [storyWallsKey(SHARED_FLOOR_ID)]: CREAM,
      [storyWallsKey(upper)]: CREAM,
      [storyWallsKey(attic)]: CREAM,
    })
  })

  it('adds no paint to a file that has none', () => {
    const read = projectRead(projectWithFloors(groundStory(), upperStory()))

    expect(read).not.toHaveProperty('paint')
  })
})
