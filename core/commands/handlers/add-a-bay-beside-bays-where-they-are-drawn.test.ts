import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay } from '../../bay/bay-test-support'
import { addBay } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

// The host wall is 8000 long and 114 thick, so a bay of 2400 slides back to stand from 5486 to
// 7886 when it is stored past the end.
const STORED_PAST_THE_END = sampleBay({ id: 'bay-a', position: 20000 })
// A canted bay 2400 wide and 1500 deep at 45 degrees leaves no front, so it is not drawn.
const NOT_DRAWN = sampleBay({ id: 'bay-a', position: 4000, depth: 1500 })

describe('adding a bay beside a bay that is stored where it is not drawn', () => {
  it('refuses a bay that crosses the place where the other bay is drawn', () => {
    const project = projectWithBays({ ground: [STORED_PAST_THE_END] })
    const before = structuredClone(project)
    const crossing = sampleBay({ id: 'bay-new', position: 6000 })

    const rejection = refusalOf(bayDispatcher(project), addBay(GROUND_FLOOR_ID, crossing))

    expectMessage(rejection, BAY_MESSAGES.acrossAnotherBay)
    expect(project).toEqual(before)
  })

  it('adds a bay on the place of a bay that is set aside and so not drawn', () => {
    const project = projectWithBays({ ground: [NOT_DRAWN] })

    bayDispatcher(project).dispatch(
      addBay(GROUND_FLOOR_ID, sampleBay({ id: 'bay-new', position: 4000 })),
    )

    expect(groundBays(project)?.map((bay) => bay.id)).toEqual(['bay-a', 'bay-new'])
  })

  it('still refuses the id of a bay that is set aside', () => {
    const project = projectWithBays({ ground: [NOT_DRAWN] })

    const rejection = refusalOf(
      bayDispatcher(project),
      addBay(GROUND_FLOOR_ID, sampleBay({ id: 'bay-a', position: 1500 })),
    )

    expectMessage(rejection, /Bay id bay-a is already on floor floor-ground/)
  })
})
