import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import { boxRoof } from '../testing/box-roof'
import { REMOVE_ROOF, removeRoof } from './roof-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

const PAINT_OF_R1 = [
  'roof-plane:r1',
  'roof-plane:r1:south',
  'roof-plane:r1:south:upper-1',
  'roof-deck:r1',
  'gable-wall:r1:east:outside',
  'roof-trim:r1',
  'roof-gutter:r1',
]
const PAINT_TO_KEEP = [
  'wall-face:r1:left',
  'roof-plane:r10',
  'roof-deck:r10',
  'roof-trim:r10',
  'roof-gutter:r10',
]

function paintFor(keys: string[]): Record<string, typeof SAGE> {
  return Object.fromEntries(keys.map((key) => [key, SAGE]))
}

function projectWithTwoRoofsAndPaint(): Project {
  const project = projectWithRoofs([boxRoof('r1'), boxRoof('r2', { southMm: 20_000 })])
  project.paint = paintFor([...PAINT_OF_R1, ...PAINT_TO_KEEP])
  return project
}

function groundRoofIds(project: Project): string[] | undefined {
  return project.floors[0]?.roofs?.map((roof) => roof.id)
}

describe('removeRoof', () => {
  it('carries its type and the floor and roof it was given', () => {
    const command = removeRoof(GROUND_FLOOR_ID, 'r1')

    expect(command.type).toBe(REMOVE_ROOF)
    expect(command.type).toBe('floor/remove-roof')
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, roofId: 'r1' })
  })

  it('describes itself as removing a roof', () => {
    expect(removeRoof(GROUND_FLOOR_ID, 'r1').description).toBe('Remove roof')
  })

  it('takes the roof off the floor and leaves the other roofs', () => {
    const project = projectWithTwoRoofsAndPaint()

    roofDispatcher(project).dispatch(removeRoof(GROUND_FLOOR_ID, 'r1'))

    expect(groundRoofIds(project)).toEqual(['r2'])
  })

  it('removes the paint keys of the roof and keeps wall-face keys and the keys of roof r10', () => {
    const project = projectWithTwoRoofsAndPaint()

    roofDispatcher(project).dispatch(removeRoof(GROUND_FLOOR_ID, 'r1'))

    expect(Object.keys(project.paint ?? {}).sort()).toEqual([...PAINT_TO_KEEP].sort())
  })

  it('restores the roof and its paint keys together with one undo', () => {
    const project = projectWithTwoRoofsAndPaint()
    const before = structuredClone(project)
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(removeRoof(GROUND_FLOOR_ID, 'r1'))

    dispatcher.undo()

    expect(project).toStrictEqual(before)
  })

  it('leaves no paint map when the roof held the only paint, and one undo restores the map', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    project.paint = paintFor(PAINT_OF_R1)
    const before = structuredClone(project)
    const dispatcher = roofDispatcher(project)

    dispatcher.dispatch(removeRoof(GROUND_FLOOR_ID, 'r1'))
    expect(project.paint).toBeUndefined()

    dispatcher.undo()
    expect(project).toStrictEqual(before)
  })

  it('removes the roofs key of a floor whose last roof is removed', () => {
    const project = projectWithRoofs([boxRoof('r1')])

    roofDispatcher(project).dispatch(removeRoof(GROUND_FLOOR_ID, 'r1'))

    expect('roofs' in (project.floors[0] ?? {})).toBe(false)
  })

  it('leaves the paint as the same object when the roof had none', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    project.paint = paintFor(PAINT_TO_KEEP)
    const paintBefore = project.paint

    roofDispatcher(project).dispatch(removeRoof(GROUND_FLOOR_ID, 'r1'))

    expect(project.paint).toBe(paintBefore)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      roofId: 'r1',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a roof id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      roofId: 'r9',
      rule: 'roof/not-on-floor',
      message: /Roof r9 is not on floor/,
    },
    {
      label: 'a roof id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      roofId: 'r1',
      rule: 'roof/not-on-floor',
      message: /Roof r1 is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, roofId, rule, message }) => {
    const project = projectWithTwoRoofsAndPaint()
    const before = structuredClone(project)

    const rejection = refusalOf(roofDispatcher(project), removeRoof(floorId, roofId))

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
