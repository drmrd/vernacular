import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { FRONT_FACE_Y_MM, storyWalls } from './porch-story-test-support'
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

describe('startingPorch ids', () => {
  it('gives the same porch for the same input', () => {
    expect(frontPorch()).toEqual(frontPorch())
  })

  it('derives the id of every edge from the porch id', () => {
    const edgeIds = frontPorch().outline.map((edge) => edge.id)

    expect(edgeIds.every((id) => id.startsWith(PORCH_ID) && id !== PORCH_ID)).toBe(true)
  })
})
