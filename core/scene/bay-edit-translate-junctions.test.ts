import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import type { Point } from '../model/types'
import { bayEdit } from './bay-edit'

const SAMPLE_POSITION = 4000
const FAR_RIGHT = 9000
const FAR_LEFT = -9000

/** A wall that starts on the south wall at `x` and runs into the house, 3000 long. */
function partitionAt(x: number, fromY = 0) {
  return houseWall('partition', { x, y: fromY }, { x, y: 3000 })
}

function positionAfter(
  partition: ReturnType<typeof partitionAt>,
  delta: Point,
): number | undefined {
  const project = houseProject(houseFloor([southBay()], { walls: [...houseWalls(), partition] }))
  const moved = bayEdit.translate?.(project, ['bay-1'], delta)
  return moved?.floors[0]?.bays?.find(({ id }) => id === 'bay-1')?.position
}

describe('translating a bay past a wall that meets its host wall', () => {
  it('is not stopped by a wall that stands clear of the host wall', () => {
    expect(positionAfter(partitionAt(5500, 1500), { x: 1000, y: 0 })).toBe(SAMPLE_POSITION + 1000)
  })

  it('stops it flush with the wall on its right, so that the bay reaches the junction and no further', () => {
    // The bay, 2400 wide, has its right edge at 5200 and stops at the junction at 5500.
    expect(positionAfter(partitionAt(5500), { x: FAR_RIGHT, y: 0 })).toBe(4300)
  })

  it('stops it flush with the wall on its left', () => {
    // Its left edge is at 2800 and it stops at the junction at 2500.
    expect(positionAfter(partitionAt(2500), { x: FAR_LEFT, y: 0 })).toBe(3700)
  })

  it('keeps it where it stands when it already touches the junction', () => {
    expect(positionAfter(partitionAt(5200), { x: 500, y: 0 })).toBe(SAMPLE_POSITION)
  })
})
