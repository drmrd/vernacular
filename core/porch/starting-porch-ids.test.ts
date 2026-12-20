import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import {
  FRONT_FACE_Y_MM,
  STORY_DEPTH_MM,
  STORY_WIDTH_MM,
  storyWalls,
  WALL_THICKNESS_MM,
} from './porch-story-test-support'
import { startingPorch } from './starting-porch'

const PORCH_ID = 'porch-under-test'

const FRONT_PORCH: Point[] = [
  { x: 1000, y: FRONT_FACE_Y_MM },
  { x: 7000, y: FRONT_FACE_Y_MM },
  { x: 7000, y: -2500 },
  { x: 1000, y: -2500 },
]

function frontPorch() {
  return startingPorch({
    id: PORCH_ID,
    corners: FRONT_PORCH,
    walls: storyWalls(),
    period: 'victorian',
  })
}

describe('startingPorch ids and flights', () => {
  it('gives the same porch for the same input', () => {
    expect(frontPorch()).toEqual(frontPorch())
  })

  it('derives the id of every edge and of the flight from the porch id', () => {
    const porch = frontPorch()
    const derivedIds = [...porch.outline.map((edge) => edge.id), ...porch.steps.map((s) => s.id)]

    expect(porch.steps).toHaveLength(1)
    expect(derivedIds.every((id) => id.startsWith(PORCH_ID) && id !== PORCH_ID)).toBe(true)
  })

  it('gives no flight when every edge is attached to a wall', () => {
    const inset = WALL_THICKNESS_MM / 2
    const courtyard: Point[] = [
      { x: inset, y: inset },
      { x: STORY_WIDTH_MM - inset, y: inset },
      { x: STORY_WIDTH_MM - inset, y: STORY_DEPTH_MM - inset },
      { x: inset, y: STORY_DEPTH_MM - inset },
    ]

    const porch = startingPorch({
      id: PORCH_ID,
      corners: courtyard,
      walls: storyWalls(),
      period: 'victorian',
    })

    expect(porch.outline.every((edge) => edge.kind === 'attached')).toBe(true)
    expect(porch.steps).toEqual([])
  })
})
