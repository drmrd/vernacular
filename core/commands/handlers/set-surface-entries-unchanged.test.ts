import { describe, expect, it } from 'vitest'
import type { SurfaceEntryChange } from './paint-commands'
import { change, dispatcherFor, projectHolding } from './set-surface-entries-test-support'
import { colorFromHex } from '../../color/color'
import { patternTreatment, solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'

const GROUND: SurfaceRef = { kind: 'story-exterior', floorId: 'floor-ground' }
const UPPER: SurfaceRef = { kind: 'story-exterior', floorId: 'floor-upper' }
const WALL = exteriorRegionRef('wall-1', 'left')

const STONE = patternTreatment('coursed-stone', 150, [
  colorFromHex('#9a968c'),
  colorFromHex('#c9c4b6'),
])
const SAGE = solidTreatment(colorFromHex('#9aa583'), 'matte')

const CLAD_BOTH: SurfaceEntryChange[] = [
  { surface: GROUND, treatment: STONE },
  { surface: UPPER, treatment: STONE },
]

describe('writing several surfaces with what they hold already', () => {
  it('is unchanged the second time, for equal copies of the treatments', () => {
    const project = projectHolding()
    const dispatcher = dispatcherFor(project)
    const first = dispatcher.dispatch(change(CLAD_BOTH))
    const held = project.paint

    const second = dispatcher.dispatch(change(structuredClone(CLAD_BOTH)))

    expect(first.status).toBe('applied')
    expect(second).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(1)
    expect(project.paint).toBe(held)
  })

  it('leaves the step that was taken back to be done again', () => {
    const project = projectHolding({ [surfaceKey(GROUND)]: STONE })
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(change([{ surface: WALL, treatment: SAGE }]))
    dispatcher.undo()

    dispatcher.dispatch(change([{ surface: GROUND, treatment: structuredClone(STONE) }]))

    expect(dispatcher.canRedo()).toBe(true)
    dispatcher.redo()
    expect(project.paint).toEqual({ [surfaceKey(GROUND)]: STONE, [surfaceKey(WALL)]: SAGE })
  })

  it('takes back only the surface that did not hold the treatment yet', () => {
    const project = projectHolding({ [surfaceKey(GROUND)]: STONE })
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(change(structuredClone(CLAD_BOTH)))

    expect(outcome.status).toBe('applied')
    expect(dispatcher.history()).toHaveLength(1)
    expect(project.paint).toEqual({ [surfaceKey(GROUND)]: STONE, [surfaceKey(UPPER)]: STONE })
    dispatcher.undo()
    expect(project.paint).toEqual({ [surfaceKey(GROUND)]: STONE })
    expect(dispatcher.canUndo()).toBe(false)
  })
})
