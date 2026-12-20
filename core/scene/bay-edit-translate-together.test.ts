import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject } from '../bay/bay-house-test-support'
import { sampleBoxBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import { createOpening } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { bayEdit } from './bay-edit'

// Both bays are 1000 wide and stand on the south wall: the left one from 1500 to 2500 and the
// right one from 3100 to 4100, with 600 between them.
const LEFT = sampleBoxBay({ id: 'left', side: 'negative', position: 2000, width: 1000 })
const RIGHT = sampleBoxBay({ id: 'right', side: 'negative', position: 3600, width: 1000 })

function projectOf(changes: Partial<Floor> = {}): Project {
  return houseProject(houseFloor([LEFT, RIGHT], changes))
}

function positionsAfter(project: Project, deltaX: number, ...ids: string[]): number[] {
  const moved = bayEdit.translate?.(project, ids, { x: deltaX, y: 0 })
  const bays: readonly Bay[] = moved?.floors[0]?.bays ?? []
  return ['left', 'right'].map((id) => bays.find((bay) => bay.id === id)?.position ?? Number.NaN)
}

describe('translating two bays of one wall together', () => {
  it('moves both by the same distance, one past the place where the other stood', () => {
    expect(positionsAfter(projectOf(), 1000, 'left', 'right')).toEqual([3000, 4600])
  })

  it('moves both by the same distance whichever way the ids are listed', () => {
    expect(positionsAfter(projectOf(), -1000, 'right', 'left')).toEqual([1000, 2600])
  })

  it('stops both when the one in front reaches a door, so that they keep their distance', () => {
    // The door stands from 5550 to 6450 and the right bay stops with its edge there, 1450 along.
    const door = createOpening({
      id: 'door',
      type: 'door',
      hostWallId: 'south',
      position: 6000,
      width: 900,
    })

    expect(positionsAfter(projectOf({ openings: [door] }), 4000, 'left', 'right')).toEqual([
      3450, 5050,
    ])
  })

  it('stops both when the one in front reaches the end of the wall', () => {
    // The left bay may stand with its middle at 650 at the least, 1350 before where it is.
    expect(positionsAfter(projectOf(), -4000, 'left', 'right')).toEqual([650, 2250])
  })

  it('is stopped by a bay that is not moved with them', () => {
    const still = sampleBoxBay({ id: 'still', side: 'negative', position: 6000, width: 1000 })
    const project = houseProject(houseFloor([LEFT, RIGHT, still]))

    // The bay that stays stands from 5500, so the right bay stops with its edge there, 1400 along.
    expect(positionsAfter(project, 4000, 'left', 'right')).toEqual([3400, 5000])
  })
})
