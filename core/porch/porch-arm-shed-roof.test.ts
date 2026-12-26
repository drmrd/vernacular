import { describe, expect, it } from 'vitest'
import { setPorchOutlineAndSteps } from '../commands/handlers/porch-commands'
import { porchDispatcher } from '../commands/handlers/porch-commands-test-support'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import type { Point } from '../model/types'
import {
  EAST_END,
  FRONT,
  PORCH_ID,
  SHED,
  WEST_END,
  addArm,
  addArmAfterSetting,
  drawnPorch,
  kindsOf,
  openKinds,
  projectWithShed,
  rectangle,
  type OpenKinds,
} from './porch-arm-shed-roof-test-support'

const EAST_ARM = rectangle([8100, -2100], [10100, 4000])
const WEST_ARM = rectangle([-2100, -2100], [-100, 4000])

const SHED_WITH_EAST_ARM = kindsOf(
  [FRONT, 'eave'],
  ['10100,-2100', 'eave'],
  ['10100,4000', 'gable'],
  [WEST_END, 'gable'],
)

describe('porchArmPlacement on a shed porch', () => {
  it('starts from a porch with its eave on the front and a gable at each end', () => {
    expect(openKinds(SHED.outline)).toStrictEqual(
      kindsOf([FRONT, 'eave'], [EAST_END, 'gable'], [WEST_END, 'gable']),
    )
  })

  it.each<[string, Point[], OpenKinds]>([
    ['an arm along the east face', EAST_ARM, SHED_WITH_EAST_ARM],
    [
      'an east arm that leaves part of the old end',
      rectangle([8100, -1500], [10100, 4000]),
      kindsOf(
        [FRONT, 'eave'],
        [EAST_END, 'eave'],
        ['8100,-1500', 'eave'],
        ['10100,-1500', 'eave'],
        ['10100,4000', 'gable'],
        [WEST_END, 'gable'],
      ),
    ],
    [
      'an arm along the west face',
      WEST_ARM,
      kindsOf(
        ['-2100,-2100', 'eave'],
        [EAST_END, 'gable'],
        ['-100,4000', 'gable'],
        ['-2100,4000', 'eave'],
      ),
    ],
    [
      'a bay on the front',
      rectangle([3000, -3600], [5000, -2100]),
      kindsOf(
        [FRONT, 'eave'],
        ['3000,-2100', 'eave'],
        ['3000,-3600', 'eave'],
        ['5000,-3600', 'eave'],
        ['5000,-2100', 'eave'],
        [EAST_END, 'gable'],
        [WEST_END, 'gable'],
      ),
    ],
  ])('gives %s the roof edges of a porch drawn that way', (_arm, arm, expected) => {
    const { outline } = addArm(projectWithShed(), arm)

    expect(openKinds(outline)).toStrictEqual(expected)
    expect(openKinds(drawnPorch(outline.map((edge) => edge.start)).outline)).toStrictEqual(expected)
  })

  it('gives a longer front the roof edges of a porch drawn that way', () => {
    const { outline } = addArm(projectWithShed(), rectangle([8100, -2100], [10100, -100]))

    const drawn = drawnPorch(outline.map((edge) => edge.start))

    expect(openKinds(outline)).toStrictEqual(openKinds(drawn.outline))
  })

  // A roof needs an eave, so the front can only be a gable when the eave is on another edge.
  it('keeps a gable that was set on the front, with the eave set on the east end', () => {
    const { outline } = addArmAfterSetting(EAST_ARM, kindsOf([FRONT, 'gable'], [EAST_END, 'eave']))

    expect(openKinds(outline)).toStrictEqual(new Map([...SHED_WITH_EAST_ARM, [FRONT, 'gable']]))
  })

  it('keeps an eave that was set on an end which the arm does not touch', () => {
    const { outline } = addArmAfterSetting(EAST_ARM, kindsOf([WEST_END, 'eave']))

    expect(openKinds(outline)).toStrictEqual(new Map([...SHED_WITH_EAST_ARM, [WEST_END, 'eave']]))
  })

  it('gives a second arm the roof edges of a porch drawn with both arms', () => {
    const project = projectWithShed()
    const first = setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, addArm(project, EAST_ARM))
    expect(porchDispatcher(project).dispatch(first).status).toBe('applied')

    const { outline } = addArm(project, WEST_ARM)

    const expected = kindsOf(
      ['-2100,-2100', 'eave'],
      ['10100,-2100', 'eave'],
      ['10100,4000', 'gable'],
      ['-100,4000', 'gable'],
      ['-2100,4000', 'eave'],
    )
    expect(openKinds(outline)).toStrictEqual(expected)
    expect(openKinds(drawnPorch(outline.map((edge) => edge.start)).outline)).toStrictEqual(expected)
  })

  it('leaves a hip porch with an eave on every open edge', () => {
    const { outline } = addArmAfterSetting(
      EAST_ARM,
      kindsOf([EAST_END, 'eave'], [WEST_END, 'eave']),
    )

    expect(openKinds(outline)).toStrictEqual(
      kindsOf([FRONT, 'eave'], ['10100,-2100', 'eave'], ['10100,4000', 'eave'], [WEST_END, 'eave']),
    )
  })

  it('leaves a porch whose only gable is the front with that one gable', () => {
    const { outline } = addArmAfterSetting(
      EAST_ARM,
      kindsOf([FRONT, 'gable'], [EAST_END, 'eave'], [WEST_END, 'eave']),
    )

    expect(openKinds(outline)).toStrictEqual(
      kindsOf(
        [FRONT, 'gable'],
        ['10100,-2100', 'eave'],
        ['10100,4000', 'eave'],
        [WEST_END, 'eave'],
      ),
    )
  })

  it('stores the shed edges of the arm in one command, which one undo takes back', () => {
    const project = projectWithShed()
    const result = addArm(project, EAST_ARM)
    const dispatcher = porchDispatcher(project)

    dispatcher.dispatch(setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, result))
    expect(openKinds(project.floors[0]?.porches?.[0]?.outline ?? [])).toStrictEqual(
      SHED_WITH_EAST_ARM,
    )

    dispatcher.undo()
    expect(project.floors[0]?.porches).toStrictEqual([SHED])
  })
})
