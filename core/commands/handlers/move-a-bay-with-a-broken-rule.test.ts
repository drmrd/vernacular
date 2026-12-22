import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { moveBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

// The host wall is 8000 long with a thickness of 114, so a bay keeps 114 from each end of it.
// Its front is 2400 - 2 x 1100 = 200 long, and the least is 300.
const SHORT_FRONT = sampleBay({ depth: 1100 })
// It is 500 wide, and the least is 600.
const NARROW = sampleBay({ width: 500, depth: 150, sideAngle: 80 })
// A box bay, because a canted bay that is 1200 wide and 600 deep has no front and is not drawn.
const NEIGHBOR = sampleBoxBay({ id: 'bay-neighbor', position: 1500, width: 1200 })
// The door stands from 5550 to 6450.
const DOOR = doorOnHostWall(6000, 900)

const BAYS_THAT_BREAK_A_SIZE_RULE: [string, Bay][] = [
  ['whose front is too short', SHORT_FRONT],
  ['that is too narrow', NARROW],
]

function projectOf(bay: Bay) {
  return projectWithBays({ ground: [bay, NEIGHBOR], openings: [DOOR] })
}

describe.each(BAYS_THAT_BREAK_A_SIZE_RULE)('moveBay for a bay %s', (_, bay) => {
  it('slides it along its wall to a place that is clear', () => {
    const project = projectOf(bay)

    bayDispatcher(project).dispatch(moveBay(GROUND_FLOOR_ID, bay.id, 3500))

    expect(groundBays(project)?.[0]).toEqual({ ...bay, position: 3500 })
  })

  it.each([
    { label: 'onto the door', position: 5900, cause: BAY_MESSAGES.acrossAnOpening },
    { label: 'off the end of its wall', position: 7900, cause: BAY_MESSAGES.notOnTheWall },
    { label: 'onto another bay', position: 1500, cause: BAY_MESSAGES.acrossAnotherBay },
  ])('still refuses a move $label and leaves the project as it was', ({ position, cause }) => {
    const project = projectOf(bay)
    const before = structuredClone(project)

    const rejection = refusalOf(bayDispatcher(project), moveBay(GROUND_FLOOR_ID, bay.id, position))

    expectMessage(rejection, cause)
    expect(project).toEqual(before)
  })
})
