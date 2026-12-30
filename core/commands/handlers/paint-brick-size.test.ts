import { describe, expect, it } from 'vitest'
import { addFinishRegion } from './finish-region-commands'
import { assignSurfaceTreatment, setSurfaceEntries } from './paint-commands'
import { colorFromHex } from '../../color/color'
import {
  surfaceKey,
  type BrickSize,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../model/paint'
import { ruleBreaksOf } from '../../model/rule-breaks-of'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import type { PatternFinish } from '../../paint/pattern-colors'
import { MODULAR_COURSE_MM, runningBond } from '../testing/brick-bond-fixture'
import { wainscotParts } from '../testing/finish-region-fixture'
import { rejectionOfOutcome } from '../testing/outcome-of'
import type { ProjectCommand } from '../project-command-map'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  twoLoopsWithoutRecords,
} from '../testing/room-record-fixtures'

const WALL = exteriorRegionRef(`${GROUND_FLOOR_ID}-south`, 'right')
const OTHER = exteriorRegionRef(`${GROUND_FLOOR_ID}-east`, 'right')
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID }
const NEW_COLOR = colorFromHex('#6e3226')
const JOINT_RULE = {
  rule: 'brick/joint-fits',
  message: 'The joint must be thinner than a course and shorter than a brick',
}

const SIDES: [keyof BrickSize, string][] = [
  ['length', 'Brick length'],
  ['width', 'Brick width'],
  ['joint', 'Joint width'],
]

function projectHolding(entry?: SurfaceTreatment, surface: SurfaceRef = WALL): Project {
  const paint = entry === undefined ? {} : { [surfaceKey(surface)]: entry }
  return { ...twoLoopsWithoutRecords(), paint }
}

function expectRefused(project: Project, command: ProjectCommand) {
  const before = structuredClone(project)
  const dispatcher = dispatcherFor(project)

  const outcome = dispatcher.dispatch(command)

  const rejection = rejectionOfOutcome(outcome)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
  return rejection
}

function assigned(project: Project, treatment: SurfaceTreatment) {
  dispatcherFor(project).dispatch(assignSurfaceTreatment(WALL, treatment))
  return project.paint?.[surfaceKey(WALL)]
}

describe.each(SIDES)('the %s of a brick that paint/assign takes', (side, label) => {
  it.each([0, 0.5, -1, Number.NaN, Number.POSITIVE_INFINITY, 100_001])('is not %s mm', (mm) => {
    const command = assignSurfaceTreatment(WALL, runningBond({ [side]: mm }))

    const rejection = expectRefused(projectHolding(), command)

    expect(rejection.rule).toBe('length/positive')
    expect(rejection.detail).toEqual({ label, valueMm: mm })
  })
})

describe('a brick at the limits of the rules', () => {
  it.each([
    ['a width of 1 mm', runningBond({ width: 1 })],
    ['a width of 100 m', runningBond({ width: 100_000 })],
    ['a length of 100 m', runningBond({ length: 100_000 })],
    ['a joint of 1 mm', runningBond({ joint: 1 })],
    ['a joint just thinner than a course', runningBond({ joint: 67.6 })],
  ])('can have %s', (_name, treatment) => {
    expect(assigned(projectHolding(), treatment)).toEqual(treatment)
  })

  it.each([
    ['as thick as a course', runningBond({ joint: MODULAR_COURSE_MM })],
    ['thicker than a course', runningBond({ joint: 80 })],
    ['as long as the brick', runningBond({ length: 9.5 })],
    ['longer than the brick', runningBond({ length: 8 })],
  ])('cannot have a joint %s', (_name, treatment) => {
    const command = assignSurfaceTreatment(WALL, treatment)

    expect(expectRefused(projectHolding(), command)).toMatchObject(JOINT_RULE)
  })

  it('is judged by its lengths before its joint is judged', () => {
    const command = assignSurfaceTreatment(WALL, runningBond({ length: 0 }))

    const rejection = expectRefused(projectHolding(), command)

    expect(rejection.rule).toBe('length/positive')
    expect(rejection.detail).toEqual({ label: 'Brick length', valueMm: 0 })
  })
})

function inNewColor(held: PatternFinish): PatternFinish {
  return { ...held, colors: [NEW_COLOR, ...held.colors.slice(1)] }
}

const BAD_BRICKS: [string, PatternFinish][] = [
  ['a joint thicker than a course', runningBond({ joint: 80 })],
  ['a length of 0', runningBond({ length: 0 })],
]

describe.each(BAD_BRICKS)('a bond that is stored with %s', (_name, held) => {
  it('is taken in a new color by a wall that inherits it from its story', () => {
    const treatment = inNewColor(held)

    expect(assigned(projectHolding(held, STORY), treatment)).toEqual(treatment)
  })

  it('takes another bond with the same brick and course', () => {
    const treatment: PatternFinish = { ...held, patternId: 'brick-common-bond' }

    expect(assigned(projectHolding(held), treatment)).toEqual(treatment)
  })
})

describe('a bad brick that the entry already has', () => {
  it.each([
    ['a length of 0', runningBond({ length: 0 })],
    ['a joint thicker than a course', runningBond({ joint: 80 })],
  ])('takes a new color with %s', (_name, held) => {
    const treatment = inNewColor(held)

    expect(assigned(projectHolding(held), treatment)).toEqual(treatment)
  })

  it.each([
    ['another length beside a width of 0', { width: 0 }, { width: 0, joint: 10 }],
    ['another width beside a joint that does not fit', { joint: 80 }, { joint: 80, width: 100 }],
  ])('takes %s', (_name, held, sent) => {
    const treatment = runningBond(sent)

    expect(assigned(projectHolding(runningBond(held)), treatment)).toEqual(treatment)
  })

  it('cannot go from one bad length to another', () => {
    const command = assignSurfaceTreatment(WALL, runningBond({ length: -5 }))

    const rejection = expectRefused(projectHolding(runningBond({ length: 0 })), command)

    expect(rejection.detail).toEqual({ label: 'Brick length', valueMm: -5 })
  })

  it.each([
    ['a course thinner than the joint', runningBond(), runningBond({}, 9)],
    ['a brick shorter than the joint', runningBond(), runningBond({ length: 9 })],
    [
      'another course that the joint still does not fit',
      runningBond({ joint: 80 }),
      runningBond({ joint: 80 }, 60),
    ],
  ])('is judged again for %s', (_name, held, sent) => {
    const command = assignSurfaceTreatment(WALL, sent)

    expect(expectRefused(projectHolding(held), command)).toMatchObject(JOINT_RULE)
  })
})

describe('the brick of a pattern that is no bond', () => {
  const slate: SurfaceTreatment = {
    ...runningBond({ length: 0, joint: 80 }),
    patternId: 'slate',
  }

  it('is taken as it is', () => {
    expect(assigned(projectHolding(), slate)).toEqual(slate)
  })

  it('is no break of a stored project', () => {
    expect(ruleBreaksOf(projectHolding(slate))).toEqual([])
  })
})

describe.each([
  ['a length of 0', { length: 0 }, 'length/positive'],
  ['a joint of 80 mm', { joint: 80 }, 'brick/joint-fits'],
])('a slate that holds a brick with %s', (_name, changed: Partial<BrickSize>, rule) => {
  it('excuses no bond with that brick', () => {
    const stray: SurfaceTreatment = { ...runningBond(changed), patternId: 'slate' }
    const command = assignSurfaceTreatment(WALL, runningBond(changed))

    expect(expectRefused(projectHolding(stray), command).rule).toBe(rule)
  })
})

describe('a bond that is sent with no brick', () => {
  function withoutBrick(scale: number): SurfaceTreatment {
    const { kind, patternId, colors } = runningBond()
    return { kind, patternId, scale, colors }
  }

  it('is refused in courses of 9 mm, which the default joint does not fit', () => {
    const command = assignSurfaceTreatment(WALL, withoutBrick(9))

    expect(expectRefused(projectHolding(), command)).toMatchObject(JOINT_RULE)
  })

  it('is taken in courses of 81 mm and stored with no brick', () => {
    expect(assigned(projectHolding(), withoutBrick(81))).toStrictEqual(withoutBrick(81))
  })
})

describe.each([
  ['a brick length of 0', { length: 0 }, 'length/positive'],
  ['a joint thicker than a course', { joint: 80 }, 'brick/joint-fits'],
])('a bond with %s', (_name, changed: Partial<BrickSize>, rule) => {
  it('is refused among the entries of several surfaces, and none of them changes', () => {
    const command = setSurfaceEntries(
      [
        { surface: OTHER, treatment: runningBond() },
        { surface: WALL, treatment: runningBond(changed) },
      ],
      'Paint surfaces',
    )

    expect(expectRefused(projectHolding(), command).rule).toBe(rule)
  })

  it('is refused as the finish of a new area', () => {
    const area = {
      id: 'finish-region-added',
      parts: wainscotParts(),
      target: { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID },
    }
    const command = addFinishRegion(area, runningBond(changed))

    expect(expectRefused(projectHolding(), command).rule).toBe(rule)
  })
})
