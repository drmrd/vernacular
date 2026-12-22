import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import type { ProjectCommand } from '../project-command-map'
import { addBay, moveBay, setBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

// The host wall is 8000 long. The door is 900 wide and stored at 9000, from 8550 to 9450, past the
// end of the wall, so it is drawn kept on the wall, from 7100 to 8000.
const DOOR = doorOnHostWall(9000, 900)
const BAY_AT = (position: number, width = 2400) => sampleBay({ id: 'bay-1', position, width })

function projectWith(bay?: Bay) {
  return projectWithBays({ ground: bay === undefined ? [] : [bay], openings: [DOOR] })
}

function expectRefused(command: ProjectCommand, bay?: Bay): void {
  const project = projectWith(bay)
  const before = structuredClone(project)

  expectMessage(refusalOf(bayDispatcher(project), command), BAY_MESSAGES.acrossAnOpening)
  expect(project).toEqual(before)
}

describe('a bay that would cross the place where a door is drawn, past the end of its wall', () => {
  it('is refused when it is added: 5300 to 7700 crosses the door drawn from 7100 to 8000', () => {
    expectRefused(addBay(GROUND_FLOOR_ID, BAY_AT(6500)))
  })

  it('is refused when its width is set: 4400 to 7200 crosses the door drawn from 7100', () => {
    expectRefused(setBay(GROUND_FLOOR_ID, 'bay-1', { width: 2800 }), BAY_AT(5800))
  })

  it('is refused when it is moved: 5300 to 7700 crosses the door drawn from 7100 to 8000', () => {
    expectRefused(moveBay(GROUND_FLOOR_ID, 'bay-1', 6500), BAY_AT(5800))
  })
})
