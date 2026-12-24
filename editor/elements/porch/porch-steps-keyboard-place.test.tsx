import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, type Point, type PorchSteps } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  mountArmedPorch,
  mountPorchWithGround,
  ON_THE_SOUTH_SIDE,
} from './porch-steps-ghost-test-support'
import {
  ghostAt,
  pressOnAddSteps,
  pressOnThePorchProxy,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { activeToolName, addStepsButton, switchToView } from './porch-steps-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
/** Far from every side of the porch, beyond the reach of the ghost. */
const OUT_OF_REACH: Point = { x: 4000, y: -9000 }

const KEYS: readonly (readonly [string, string])[] = [
  ['Enter', '{Enter}'],
  ['Space', ' '],
]
const VIEWS: readonly ViewMode[] = ['plan', 'split']

type Armed = Awaited<ReturnType<typeof mountArmedPorch>>

/** The flight the porch holds now that it did not hold when it was mounted. */
function addedFlight(mounted: Armed): PorchSteps {
  const added = mounted
    .current()
    .steps.filter(({ id }) => !mounted.porch.steps.some((s) => s.id === id))
  if (added.length !== 1) throw new Error(`Expected one added flight, found ${added.length}`)
  return added[0]!
}

describe('Enter or Space on the armed "Add steps" after the keyboard armed it', () => {
  it.each(VIEWS.flatMap((mode) => KEYS.map(([key, keys]) => ({ mode, key, keys }))))(
    '$key adds the flight of the ghost in one undo step, says so, and returns to Select in the $mode view',
    async ({ mode, keys }) => {
      const mounted = mountPorchWithGround()
      await switchToView(mode)
      await pressOnAddSteps(keys)
      const ghost = ghostAt(mounted, startingPoint(mounted)).flight

      await pressOnAddSteps(keys)

      expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
      const added = addedFlight(mounted)
      expect(added.edgeId).toBe(ghost.edgeId)
      expect(added.position).toBeCloseTo(ghost.position, 0)
      expect(activeToolName()).toBe('Select')
      expect(liveRegionText()).toBe(STEPS_ADDED)
      expect(mounted.selection.getSelectedElements()).toEqual([
        { kind: PORCH_KIND_ID, id: mounted.porch.id },
      ])
      act(() => void mounted.session.undo())
      expect(mounted.current()).toStrictEqual(mounted.porch)
    },
  )

  it.each(KEYS)(
    '%s keeps the focus on "Add steps" once it has added the flight',
    async (_key, keys) => {
      mountPorchWithGround()
      await pressOnAddSteps(keys)

      await pressOnAddSteps(keys)

      expect(document.activeElement).toBe(addStepsButton())
    },
  )

  it.each(KEYS)(
    '%s on the porch proxy of the plan adds the flight of the ghost too',
    async (_key, keys) => {
      const mounted = mountPorchWithGround()
      await pressOnAddSteps(keys)
      const ghost = ghostAt(mounted, startingPoint(mounted)).flight

      await pressOnThePorchProxy(keys)

      expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
      expect(addedFlight(mounted).edgeId).toBe(ghost.edgeId)
      expect(activeToolName()).toBe('Select')
      expect(liveRegionText()).toBe(STEPS_ADDED)
    },
  )

  it.each(KEYS)(
    '%s on the porch proxy returns the focus to "Add steps" once it has added the flight',
    async (_key, keys) => {
      mountPorchWithGround()
      await pressOnAddSteps(keys)

      await pressOnThePorchProxy(keys)

      expect(document.activeElement).toBe(addStepsButton())
    },
  )
})

describe('Enter or Space on the armed "Add steps" after the pointer armed it and moved', () => {
  it.each(KEYS)('%s adds the flight where the pointer put the ghost', async (_key, keys) => {
    const mounted = await mountArmedPorch()
    mounted.moveTo(ON_THE_SOUTH_SIDE)
    const ghost = ghostAt(mounted, ON_THE_SOUTH_SIDE).flight

    await pressOnAddSteps(keys)

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    const added = addedFlight(mounted)
    expect(added.edgeId).toBe(ghost.edgeId)
    expect(added.position).toBeCloseTo(ghost.position, 0)
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).toBe(STEPS_ADDED)
  })
})

describe('Enter or Space on the armed "Add steps" with no snapped ghost', () => {
  it.each(KEYS)(
    '%s refuses while the ghost floats and the tool stays armed',
    async (_key, keys) => {
      const mounted = await mountArmedPorch()
      mounted.moveTo(OUT_OF_REACH)
      expect(mounted.ghostFloats()).toBe(true)

      await pressOnAddSteps(keys)

      expect(planNotice()).toBe(OPEN_EDGE)
      expect(mounted.dispatched()).toEqual([])
      expect(mounted.current()).toStrictEqual(mounted.porch)
      expect(activeToolName()).toBe('Add steps')
    },
  )

  it.each(KEYS)(
    '%s refuses while the pointer has not been over the plan and shows no ghost',
    async (_key, keys) => {
      const mounted = await mountArmedPorch()
      expect(mounted.ghostTreads()).toEqual([])

      await pressOnAddSteps(keys)

      expect(planNotice()).toBe(OPEN_EDGE)
      expect(mounted.dispatched()).toEqual([])
      expect(activeToolName()).toBe('Add steps')
    },
  )
})

describe('a held Space on the armed "Add steps"', () => {
  it('adds nothing at its first key repeat, which belongs to a press that began before the arming', async () => {
    const mounted = mountPorchWithGround()
    await pressOnAddSteps(' ')
    expect(activeToolName()).toBe('Add steps')

    fireEvent.keyDown(addStepsButton(), { key: ' ', code: 'Space', repeat: true })

    expect(mounted.dispatched()).toEqual([])
    expect(mounted.current()).toStrictEqual(mounted.porch)
    expect(activeToolName()).toBe('Add steps')
  })
})

describe('Escape while "Add steps" is armed', () => {
  it('returns to Select in one press with nothing added and the ghost gone, and is not claimed', async () => {
    const mounted = mountPorchWithGround()
    await pressOnAddSteps('{Enter}')
    mounted.expectGhostToShow(mounted.drawnAt(startingPoint(mounted)))

    const { claimed } = await pressEscape()

    expect(activeToolName()).toBe('Select')
    expect(mounted.dispatched()).toEqual([])
    expect(mounted.ghostTreads()).toEqual([])
    expect(mounted.ghostLines()).toEqual([])
    expect(claimed).toBe(false)
    expect(mounted.current()).toStrictEqual(mounted.porch)
  })

  it('does the same when the pointer armed it and put the ghost somewhere', async () => {
    const mounted = await mountArmedPorch()
    mounted.moveTo(ON_THE_SOUTH_SIDE)

    const { claimed } = await pressEscape()

    expect(activeToolName()).toBe('Select')
    expect(mounted.dispatched()).toEqual([])
    expect(mounted.ghostTreads()).toEqual([])
    expect(claimed).toBe(false)
  })
})
