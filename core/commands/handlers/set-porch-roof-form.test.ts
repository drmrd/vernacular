import { describe, expect, it } from 'vitest'
import type { Porch } from '../../model/porch'
import * as core from '../../index'
import { porchOutlineForForm, porchRoofFormChange } from '../../porch/porch-roof-form'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { SET_PORCH_ROOF_FORM, setPorchRoofForm } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const PORCH_ID = 'porch-sample'
const STEEP_PITCH = 3
const SMALL_OVERHANG_MM = 60
const BREAK_HEIGHT_MM = 600
const PITCH_ABOVE_THE_PITCH = 4

/** A porch with gable ends and a plain roof, so a press on Mansard changes kinds and roof both. */
function gablePorch(): Porch {
  const porch = samplePorch()
  return { ...porch, outline: porchOutlineForForm(porch, 'gable') }
}

function mansardChange(porch: Porch) {
  return porchRoofFormChange(porch, 'mansard', 'victorian')
}

function storedPorch(project: ReturnType<typeof projectWithPorches>): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === PORCH_ID)
}

describe('setPorchRoofForm', () => {
  it('carries its type, the floor and porch, and the outline and roof it was given', () => {
    const change = mansardChange(gablePorch())
    const command = setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, change)

    expect(command.type).toBe(SET_PORCH_ROOF_FORM)
    expect(command.type).toBe('floor/set-porch-roof-form')
    expect(command.description).toBe('Set porch roof form')
    expect(command.params).toStrictEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: PORCH_ID,
      outline: change.outline,
      roof: change.roof,
    })
  })

  it('holds no function', () => {
    const command = setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, mansardChange(gablePorch()))

    expect(Object.values(command).filter((member) => typeof member === 'function')).toEqual([])
  })

  it('is exported from the core entry point', () => {
    expect(core.SET_PORCH_ROOF_FORM).toBe('floor/set-porch-roof-form')
    expect(core.setPorchRoofForm).toBe(setPorchRoofForm)
  })

  it('stores the edge kinds and the roof with the profile together and keeps every other field', () => {
    const porch = gablePorch()
    const change = mansardChange(porch)
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, change))

    expect(storedPorch(project)).toStrictEqual({
      ...porch,
      outline: change.outline,
      roof: change.roof,
    })
    expect(storedPorch(project)?.roof?.profile).toBeDefined()
    expect(storedPorch(project)?.outline).not.toStrictEqual(porch.outline)
  })

  it('puts back the edge kinds and the roof with one undo and sets both again with one redo', () => {
    const porch = gablePorch()
    const change = mansardChange(porch)
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, change))

    dispatcher.undo()
    expect(storedPorch(project)).toStrictEqual(porch)
    expect(storedPorch(project)?.roof).not.toHaveProperty('profile')
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()
    expect(storedPorch(project)).toStrictEqual({
      ...porch,
      outline: change.outline,
      roof: change.roof,
    })
  })

  it('makes two presses in a row two undo steps', () => {
    const porch = samplePorch()
    const mansard = mansardChange(porch)
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, mansard))
    const afterMansard = structuredClone(storedPorch(project))
    dispatcher.dispatch(
      setPorchRoofForm(
        GROUND_FLOOR_ID,
        PORCH_ID,
        porchRoofFormChange(afterMansard!, 'hip', 'victorian'),
      ),
    )

    dispatcher.undo()
    expect(storedPorch(project)).toStrictEqual(afterMansard)

    dispatcher.undo()
    expect(storedPorch(project)).toStrictEqual(porch)
  })

  it('leaves the other porches of the floor and the other floor as they were', () => {
    const other = samplePorch({ id: 'porch-other' })
    const project = projectWithPorches({ ground: [samplePorch(), other] })
    const upperBefore = project.floors[1]

    porchDispatcher(project).dispatch(
      setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, mansardChange(samplePorch())),
    )

    expect(groundPorches(project)?.find((porch) => porch.id === 'porch-other')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })
})

describe('setPorchRoofForm when the form does not fit', () => {
  it('refuses a roof whose upper pitch is not below its pitch, with the sentence of the roof rules', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const change = {
      outline: porch.outline,
      roof: {
        pitch: STEEP_PITCH,
        overhang: SMALL_OVERHANG_MM,
        profile: { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: PITCH_ABOVE_THE_PITCH }] },
      },
    }

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, change),
    )

    expect(rejection.rule).toBe('roof/upper-pitch')
    expect(rejection.message).toBe('Upper pitch must be at least 0 and below Pitch')
    expect(storedPorch(project)).toStrictEqual(porch)
  })

  it.each([
    {
      label: 'a porch that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-missing',
    },
    { label: 'a porch on another floor', floorId: UPPER_FLOOR_ID, porchId: PORCH_ID },
  ])('refuses a command naming $label', ({ floorId, porchId }) => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchRoofForm(floorId, porchId, mansardChange(porch)),
    )

    expect(rejection.rule).toBe('porch/not-on-floor')
    expect(rejection.message).toMatch(new RegExp(`Porch ${porchId} is not on floor ${floorId}`))
    expect(storedPorch(project)).toStrictEqual(porch)
  })
})
