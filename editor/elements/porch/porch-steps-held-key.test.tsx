import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  frontPorch,
  mountSelectedPorch,
} from './porch-steps-test-support'

type HeldKey = 'Enter' | ' '

const SPACE: readonly [string, HeldKey] = ['Space', ' ']
const EVERY_KEY: readonly (readonly [string, HeldKey])[] = [['Enter', 'Enter'], SPACE]
const HELD_PRESSES = 4

/**
 * Holds the key on the focused "Add steps" as a browser does: the first keydown and then
 * `event.repeat` ones, with the click that Enter makes on each keydown that no handler prevented
 * and the click that Space makes once, on release. The user-event library sets no `repeat`, so the
 * events are dispatched here.
 */
function holdOnAddSteps(key: HeldKey, presses: number): void {
  const button = addStepsButton()
  act(() => button.focus())
  const init = { key, code: key === ' ' ? 'Space' : key }
  let firstKeydownWentThrough = false
  for (let press = 0; press < presses; press += 1) {
    const unprevented = fireEvent.keyDown(button, { ...init, repeat: press > 0 })
    if (press === 0) firstKeydownWentThrough = unprevented
    if (key === 'Enter' && unprevented) fireEvent.click(button, { detail: 0 })
  }
  fireEvent.keyUp(button, init)
  if (key === ' ' && firstKeydownWentThrough) fireEvent.click(button, { detail: 0 })
}

describe('a held Enter or Space on "Add steps" from Select', () => {
  it.each(EVERY_KEY)('%s adds one flight, however long it is held', (_name, key) => {
    const { dispatched, storedPorch, session } = mountSelectedPorch()
    const flightsBefore = frontPorch().steps.length

    holdOnAddSteps(key, HELD_PRESSES)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
    expect(activeToolName()).toBe('Select')
    act(() => session.undo())
    expect(storedPorch()?.steps).toHaveLength(flightsBefore)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a held Enter or Space on "Add steps" while the placement is armed', () => {
  it.each(EVERY_KEY)(
    '%s adds one flight and returns to Select, and no more',
    async (_name, key) => {
      const { dispatched, storedPorch } = mountSelectedPorch()
      const flightsBefore = frontPorch().steps.length
      await clickAddSteps()
      expect(activeToolName()).toBe('Add steps')

      holdOnAddSteps(key, HELD_PRESSES)

      expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
      expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
      expect(activeToolName()).toBe('Select')
    },
  )
})

describe('two separate presses of Enter or Space on "Add steps"', () => {
  it.each(EVERY_KEY)('%s adds one flight for each press', (_name, key) => {
    const { dispatched, storedPorch } = mountSelectedPorch()
    const flightsBefore = frontPorch().steps.length

    holdOnAddSteps(key, 1)
    holdOnAddSteps(key, 1)

    expect(dispatched().map((command) => command.type)).toEqual([
      'floor/add-porch-steps',
      'floor/add-porch-steps',
    ])
    expect(storedPorch()?.steps).toHaveLength(flightsBefore + 2)
  })
})
