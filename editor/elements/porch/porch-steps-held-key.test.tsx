import { describe, expect, it } from 'vitest'
import { holdOnAddSteps, ON_THE_SOUTH_SIDE, type HeldKey } from './porch-steps-ghost-test-support'
import {
  activeToolName,
  clickAddSteps,
  frontPorch,
  mountSelectedPorch,
} from './porch-steps-test-support'

const SPACE: readonly [string, HeldKey] = ['Space', ' ']
const EVERY_KEY: readonly (readonly [string, HeldKey])[] = [['Enter', 'Enter'], SPACE]
const HELD_PRESSES = 4

describe('a held Enter or Space on "Add steps" from Select', () => {
  it.each(EVERY_KEY)(
    '%s arms the placement once and adds nothing, however long it is held',
    (_name, key) => {
      const { dispatched, storedPorch, session } = mountSelectedPorch()
      const flightsBefore = frontPorch().steps.length

      holdOnAddSteps(key, HELD_PRESSES)

      expect(dispatched()).toEqual([])
      expect(storedPorch()?.steps).toHaveLength(flightsBefore)
      expect(activeToolName()).toBe('Add steps')
      expect(session.canUndo()).toBe(false)
    },
  )
})

describe('a held Enter or Space on "Add steps" while the placement is armed', () => {
  it.each(EVERY_KEY)(
    '%s adds one flight and returns to Select, and no more',
    async (_name, key) => {
      const { dispatched, storedPorch, moveTo } = mountSelectedPorch()
      const flightsBefore = frontPorch().steps.length
      await clickAddSteps()
      expect(activeToolName()).toBe('Add steps')
      moveTo(ON_THE_SOUTH_SIDE)

      holdOnAddSteps(key, HELD_PRESSES)

      expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
      expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
      expect(activeToolName()).toBe('Select')
    },
  )
})

describe('two separate presses of Enter or Space on "Add steps" from Select', () => {
  it.each(EVERY_KEY)(
    '%s arms with the first press and adds one flight with the second',
    (_name, key) => {
      const { dispatched, storedPorch } = mountSelectedPorch()
      const flightsBefore = frontPorch().steps.length

      holdOnAddSteps(key, 1)
      expect(dispatched()).toEqual([])
      holdOnAddSteps(key, 1)

      expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
      expect(storedPorch()?.steps).toHaveLength(flightsBefore + 1)
      expect(activeToolName()).toBe('Select')
    },
  )
})
