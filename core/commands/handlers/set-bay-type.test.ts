import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import type { RuleName } from '../../model/rejection'
import { SET_BAY_TYPE, setBayType } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectCause,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

/** The error that `run` throws. Fails the test when it throws nothing. */
function faultOf(run: () => unknown): Error {
  try {
    run()
  } catch (error) {
    return error as Error
  }
  throw new Error('expected a fault')
}

const CASEMENT = { type: 'casement-window', width: 400, height: 1200, sillHeight: 700 }

function storedBay(project: ReturnType<typeof projectWithBays>): Bay {
  const bay = groundBays(project)?.find((candidate) => candidate.id === 'bay-1')
  if (!bay) throw new Error('The project has no bay bay-1')
  return bay
}

function convert(bay: Bay, type: string): Bay {
  const project = projectWithBays({ ground: [bay] })
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', type))
  return storedBay(project)
}

describe('setBayType', () => {
  it('carries its type, its description, and the floor, the bay, and the bay type it was given', () => {
    const command = setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay')

    expect(command.type).toBe(SET_BAY_TYPE)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, bayId: 'bay-1', type: 'box-bay' })
    expect(command.description).toBe('Change bay type')
  })

  it('turns a canted bay into a box bay and drops both side angles', () => {
    const canted = sampleBay({ endSideAngle: 60 })

    const box = convert(canted, 'box-bay')

    expect(box.type).toBe('box-bay')
    expect('sideAngle' in box).toBe(false)
    expect('endSideAngle' in box).toBe(false)
  })

  it('turns a box bay into a canted bay at the default side angle of the canted bay', () => {
    expect(convert(sampleBoxBay({ width: 2400, depth: 600 }), 'canted-bay')).toMatchObject({
      type: 'canted-bay',
      sideAngle: 45,
    })
  })

  it('resets the side angles of a bay that keeps its type', () => {
    const converted = convert(sampleBay({ sideAngle: 30, endSideAngle: 60 }), 'canted-bay')

    expect(converted.sideAngle).toBe(45)
    expect('endSideAngle' in converted).toBe(false)
  })

  it('keeps the host, the place, the side, the size, and the default window', () => {
    const canted = sampleBay({ side: 'negative', position: 4400 })

    const box = convert(canted, 'box-bay')

    expect(box).toMatchObject({
      id: 'bay-1',
      hostWallId: canted.hostWallId,
      position: 4400,
      side: 'negative',
      width: canted.width,
      depth: canted.depth,
      glazing: canted.glazing,
    })
  })

  it('keeps the windows of the facets between the canted form and the box form', () => {
    const facets = [{ window: CASEMENT }, {}, { window: { ...CASEMENT, width: 300 } }]
    const canted = sampleBay({ facets })

    expect(convert(canted, 'box-bay').facets).toEqual(facets)
    expect(convert(sampleBoxBay({ facets }), 'canted-bay').facets).toEqual(facets)
  })

  it('takes the change back with one undo and restores it with one redo', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay'))

    dispatcher.undo()
    expect(project).toEqual(before)

    dispatcher.redo()
    expect(storedBay(project).type).toBe('box-bay')
  })
})

const REFUSED_COMMANDS: {
  label: string
  floorId?: string
  bayId?: string
  type?: string
  bay?: Bay
  rule: RuleName
  cause: RegExp | string
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    rule: 'floor/missing',
    cause: /Floor floor-missing does not exist/,
  },
  {
    label: 'a bay id that is not on the floor',
    bayId: 'bay-missing',
    rule: 'bay/not-on-floor',
    cause: /Bay bay-missing does not exist on floor floor-ground/,
  },
  {
    label: 'a box bay so deep that its canted form leaves no front facet',
    type: 'canted-bay',
    bay: sampleBoxBay({ width: 1800, depth: 900 }),
    rule: 'bay/front',
    cause: BAY_MESSAGES.frontTooShort,
  },
]

describe('setBayType refusals', () => {
  it.each(REFUSED_COMMANDS)(
    'refuses $label and leaves the project as it was',
    ({
      floorId = GROUND_FLOOR_ID,
      bayId = 'bay-1',
      type = 'box-bay',
      bay = sampleBay(),
      rule,
      cause,
    }) => {
      const project = projectWithBays({ ground: [bay] })
      const before = structuredClone(project)

      const rejection = refusalOf(bayDispatcher(project), setBayType(floorId, bayId, type))

      expect(rejection.rule).toBe(rule)
      expectCause(rejection, cause)
      expect(project).toEqual(before)
    },
  )

  it('fails for a bay type that is not in the registry and leaves the project as it was', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const before = structuredClone(project)

    const fault = faultOf(() =>
      bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'hexagon-bay')),
    )

    expect(fault.message).toMatch(/rolled back/)
    expect(fault.cause).toEqual(
      expect.objectContaining({ message: expect.stringMatching(/hexagon-bay/) }),
    )
    expect(project).toEqual(before)
  })
})
