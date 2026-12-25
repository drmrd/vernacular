import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import * as core from '../../index'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { RoofGutter } from '../../model/roof'
import { PORCH_GUTTER, withStoredValues } from '../../porch/porch-gutter-samples-test-support'
import { entryBayPorch } from '../../porch/porch-inside-corner-samples-test-support'
import { clockwiseForm, samplePorch } from '../../porch/porch-samples-test-support'
import { SET_PORCH_ROOF_GUTTERS, setPorchRoofGutters } from './porch-commands'
import { GROUND_FLOOR_ID } from './porch-commands-test-support'
import {
  houseWithPorch,
  setGutters,
  storedGutters,
  storedPorch,
} from './set-porch-roof-gutters-test-support'

const OTHER_GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'copper' }
const THREE_SIDES = { south: PORCH_GUTTER, east: PORCH_GUTTER, west: PORCH_GUTTER }
const FRONT_WEST = 'front-west'
const FRONT_EAST = 'front-east'

describe('setPorchRoofGutters', () => {
  it('carries its type, its description, and the floor, porch, and gutters it was given', () => {
    const command = setGutters({ south: PORCH_GUTTER, east: null })

    expect(command.type).toBe(SET_PORCH_ROOF_GUTTERS)
    expect(command.type).toBe('floor/set-porch-roof-gutters')
    expect(command.description).toBe('Set porch gutters')
    expect(command.params).toStrictEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-sample',
      gutters: { south: PORCH_GUTTER, east: null },
    })
  })

  it('is exported from the core entry point', () => {
    expect(core.SET_PORCH_ROOF_GUTTERS).toBe('floor/set-porch-roof-gutters')
    expect(core.setPorchRoofGutters).toBe(setPorchRoofGutters)
  })

  it('stores the gutter on the edge of the named side and changes nothing else', () => {
    const { project, dispatcher } = houseWithPorch()

    dispatcher.dispatch(setGutters({ south: PORCH_GUTTER }))

    expect(storedPorch(project)).toStrictEqual(
      withStoredValues(samplePorch(), ['south'], { gutter: PORCH_GUTTER }),
    )
  })

  it('is one undo step that redo sets again', () => {
    const { project, dispatcher } = houseWithPorch()
    dispatcher.dispatch(setGutters({ south: PORCH_GUTTER }))
    expect(dispatcher.history().map((entry) => entry.description)).toEqual(['Set porch gutters'])

    dispatcher.undo()
    expect(storedPorch(project)).toStrictEqual(samplePorch())
    dispatcher.redo()

    expect(storedGutters(project)).toEqual({ south: PORCH_GUTTER })
  })

  it('sets the gutters of three sides as one undo step', () => {
    const { project, dispatcher } = houseWithPorch()

    dispatcher.dispatch(setGutters(THREE_SIDES))

    expect(storedGutters(project)).toEqual(THREE_SIDES)
    dispatcher.undo()
    expect(storedPorch(project)).toStrictEqual(samplePorch())
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('replaces a gutter, removes one given null, and keeps a side it does not name', () => {
    const { project, dispatcher } = houseWithPorch()
    dispatcher.dispatch(setGutters(THREE_SIDES))

    dispatcher.dispatch(setGutters({ south: OTHER_GUTTER, east: null }))

    expect(storedGutters(project)).toStrictEqual({ south: OTHER_GUTTER, west: PORCH_GUTTER })
  })

  it('writes the gutter of a side of two edges to both and removes both', () => {
    const { project, dispatcher } = houseWithPorch(entryBayPorch())

    dispatcher.dispatch(setGutters({ [FRONT_WEST]: PORCH_GUTTER }, 'porch-entry-bay'))
    expect(storedGutters(project)).toStrictEqual({
      [FRONT_WEST]: PORCH_GUTTER,
      [FRONT_EAST]: PORCH_GUTTER,
    })
    dispatcher.dispatch(setGutters({ [FRONT_WEST]: null }, 'porch-entry-bay'))

    expect(storedPorch(project)).toStrictEqual(entryBayPorch())
  })

  it('writes to both edges of a side of a porch stored clockwise', () => {
    const { project, dispatcher } = houseWithPorch(clockwiseForm(entryBayPorch()))

    dispatcher.dispatch(setGutters({ [FRONT_WEST]: PORCH_GUTTER }, 'porch-entry-bay'))

    expect(storedGutters(project)).toStrictEqual({
      [FRONT_WEST]: PORCH_GUTTER,
      [FRONT_EAST]: PORCH_GUTTER,
    })
  })

  it('accepts null for a gable side and changes nothing on it', () => {
    const porch = withStoredValues(samplePorch(), ['east'], { roofEdge: 'gable' })
    const { project, dispatcher } = houseWithPorch(porch)

    const outcome = dispatcher.dispatch(setGutters({ east: null, south: PORCH_GUTTER }))

    expect(outcome.status).toBe('applied')
    expect(storedPorch(project)).toStrictEqual(
      withStoredValues(porch, ['south'], { gutter: PORCH_GUTTER }),
    )
  })

  it.each([
    { label: 'a gable edge', edgeId: 'east', roofEdge: 'gable' as const },
    { label: 'an attached edge that stores an eave', edgeId: 'north', roofEdge: 'eave' as const },
  ])('drops the stray gutter that the porch stores on $label', ({ edgeId, roofEdge }) => {
    const porch = withStoredValues(samplePorch(), [edgeId], { roofEdge, gutter: PORCH_GUTTER })
    const { project, dispatcher } = houseWithPorch(porch)

    dispatcher.dispatch(setGutters({ south: PORCH_GUTTER }))

    expect(storedGutters(project)).toStrictEqual({ south: PORCH_GUTTER })
  })

  it('keeps a saved lining finish when the last gutter goes', () => {
    const { project, dispatcher } = houseWithPorch()
    dispatcher.dispatch(setGutters({ south: PORCH_GUTTER }))
    const finish = solidTreatment(colorFromHex('#2f6f4f'), 'matte')
    const paint = { [surfaceKey({ kind: 'porch-gutter', porchId: 'porch-sample' })]: finish }
    project.paint = paint

    dispatcher.dispatch(setGutters({ south: null }))

    expect(storedGutters(project)).toEqual({})
    expect(project.paint).toBe(paint)
  })
})
