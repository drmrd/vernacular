import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBowBay, sampleBoxBay } from '../../bay/bay-test-support'
import { SKEWED_BOX, SKEWED_CANTED } from '../../bay/bay-two-depths-face-test-support'
import type { Bay } from '../../model/bay'
import type { Project } from '../../model/types'
import { setBayType } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

function storedBay(project: Project): Bay {
  const bay = groundBays(project)?.[0]
  if (!bay) throw new Error('The project has no bay')
  return bay
}

function convert(bay: Bay, type: string): Bay {
  const project = projectWithBays({ ground: [bay] })
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', type))
  return storedBay(project)
}

describe('a change between a canted bay and a box bay with two depths', () => {
  it('keeps both depths of a canted bay that becomes a box bay', () => {
    expect(convert(SKEWED_CANTED.bay, 'box-bay')).toMatchObject({
      type: 'box-bay',
      depth: 600,
      endDepth: 700,
    })
  })

  it('keeps both depths of a box bay that becomes a canted bay', () => {
    expect(convert(SKEWED_BOX.bay, 'canted-bay')).toMatchObject({
      type: 'canted-bay',
      sideAngle: 45,
      depth: 600,
      endDepth: 625,
    })
  })
})

describe('a change to a bow of a bay with two depths', () => {
  it.each([
    { deeper: 'end', depth: 600, endDepth: 625 },
    { deeper: 'start', depth: 625, endDepth: 600 },
  ])(
    'stores the greater depth, on the $deeper side, and drops the second one',
    ({ depth, endDepth }) => {
      const bow = convert(sampleBoxBay({ side: 'negative', depth, endDepth }), 'bow-window')

      expect(bow).toMatchObject({ type: 'bow-window', depth: 625 })
      expect(bow).not.toHaveProperty('endDepth')
    },
  )

  it('is refused when the greater depth is too deep for a bow, and leaves the bay as it was', () => {
    const box = sampleBoxBay({ side: 'negative', width: 1800, depth: 600, endDepth: 1000 })
    const project = projectWithBays({ ground: [box] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      bayDispatcher(project),
      setBayType(GROUND_FLOOR_ID, 'bay-1', 'bow-window'),
    )

    expectMessage(rejection, BAY_MESSAGES.bowTooDeep)
    expect(project).toEqual(before)
  })

  it('restores both depths with one undo', () => {
    const project = projectWithBays({ ground: [structuredClone(SKEWED_BOX.bay)] })
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'bow-window'))
    expect(storedBay(project).depth).toBe(625)

    dispatcher.undo()

    expect(project).toEqual(before)
  })
})

describe('a change from a bow that carries a second depth', () => {
  it.each(['box-bay', 'canted-bay', 'bow-window'])(
    'to %s keeps the depth of the bow and drops the second one unread',
    (type) => {
      const bay = convert(sampleBowBay({ endDepth: 900 }), type)

      expect(bay).toMatchObject({ type, depth: 450 })
      expect(bay).not.toHaveProperty('endDepth')
    },
  )
})
