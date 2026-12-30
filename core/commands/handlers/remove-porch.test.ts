import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import type { Project } from '../../model/types'
import { porchFlightSurface } from '../../scene/porch-node-id'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { REMOVE_PORCH, removePorch } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

function paintKeysOf(porchId: string): string[] {
  const refs: SurfaceRef[] = [
    { kind: 'porch-floor', porchId },
    { kind: 'porch-ceiling', porchId },
    { kind: 'porch-roof', porchId },
    { kind: 'porch-roof', porchId, edgeId: 'south' },
    { kind: 'porch-roof', porchId, edgeId: 'south', tier: 1 },
    { kind: 'porch-roof-deck', porchId },
    { kind: 'porch-gutter', porchId },
    { kind: 'porch-part', porchId, part: 'columns' },
    { kind: 'porch-part', porchId, part: 'railing' },
  ]
  return refs.map(surfaceKey)
}

const PAINT_OF_P1 = paintKeysOf('p1')
const PAINT_TO_KEEP = [
  surfaceKey({ kind: 'wall-face', wallId: 'p1', side: 'left' }),
  ...paintKeysOf('p10'),
]

function paintFor(keys: string[]): Record<string, typeof SAGE> {
  return Object.fromEntries(keys.map((key) => [key, SAGE]))
}

function projectWithTwoPorchesAndPaint(): Project {
  const project = projectWithPorches({
    ground: [samplePorch({ id: 'p1' }), samplePorch({ id: 'p2' })],
  })
  project.paint = paintFor([...PAINT_OF_P1, ...PAINT_TO_KEEP])
  return project
}

describe('removePorch', () => {
  it('carries its type and the floor and porch it was given', () => {
    const command = removePorch(GROUND_FLOOR_ID, 'p1')

    expect(command.type).toBe(REMOVE_PORCH)
    expect(command.type).toBe('floor/remove-porch')
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, porchId: 'p1' })
  })

  it('describes itself as removing a porch', () => {
    expect(removePorch(GROUND_FLOOR_ID, 'p1').description).toBe('Remove porch')
  })

  it('takes the porch off the floor and leaves the other porches', () => {
    const project = projectWithTwoPorchesAndPaint()

    porchDispatcher(project).dispatch(removePorch(GROUND_FLOOR_ID, 'p1'))

    expect(groundPorches(project)?.map((porch) => porch.id)).toEqual(['p2'])
  })

  it('removes the paint keys of the porch and keeps a wall-face key and the keys of porch p10', () => {
    const project = projectWithTwoPorchesAndPaint()

    porchDispatcher(project).dispatch(removePorch(GROUND_FLOOR_ID, 'p1'))

    expect(Object.keys(project.paint ?? {}).sort()).toEqual([...PAINT_TO_KEEP].sort())
  })

  it('removes the paint key of a flight of the porch and keeps that of a flight of porch p10', () => {
    const project = projectWithTwoPorchesAndPaint()
    project.paint = paintFor(
      ['p1', 'p10'].map((porchId) => surfaceKey(porchFlightSurface(porchId, 'front-steps'))),
    )

    porchDispatcher(project).dispatch(removePorch(GROUND_FLOOR_ID, 'p1'))

    expect(Object.keys(project.paint ?? {})).toEqual(['porch-part:p10:steps:front-steps'])
  })

  it('restores the porch and its paint keys together with one undo', () => {
    const project = projectWithTwoPorchesAndPaint()
    const before = structuredClone(project)
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(removePorch(GROUND_FLOOR_ID, 'p1'))

    dispatcher.undo()

    expect(project).toStrictEqual(before)
  })

  it('removes the porches key of a floor whose last porch is removed', () => {
    const project = projectWithPorches({ ground: [samplePorch({ id: 'p1' })] })

    porchDispatcher(project).dispatch(removePorch(GROUND_FLOOR_ID, 'p1'))

    expect('porches' in (project.floors[0] ?? {})).toBe(false)
  })

  it('leaves the paint as the same object when the porch had none', () => {
    const project = projectWithPorches({ ground: [samplePorch({ id: 'p1' })] })
    project.paint = paintFor(PAINT_TO_KEEP)
    const paintBefore = project.paint

    porchDispatcher(project).dispatch(removePorch(GROUND_FLOOR_ID, 'p1'))

    expect(project.paint).toBe(paintBefore)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      porchId: 'p1',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a porch id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      porchId: 'p9',
      rule: 'porch/not-on-floor',
      message: /Porch p9 is not on floor/,
    },
    {
      label: 'a porch id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      porchId: 'p1',
      rule: 'porch/not-on-floor',
      message: /Porch p1 is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, porchId, rule, message }) => {
    const project = projectWithTwoPorchesAndPaint()
    const before = structuredClone(project)

    const rejection = refusalOf(porchDispatcher(project), removePorch(floorId, porchId))

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
