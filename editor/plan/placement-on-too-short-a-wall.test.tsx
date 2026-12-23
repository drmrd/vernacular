import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { WALL_NODE_PREFIX, createWall } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { liveRegionText } from '../elements/chimney/chimney-tool-test-support'
import { mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'
import { pressKey } from './selection-keyboard-test-support'

afterEach(cleanup)

const TOO_NARROW = 'An opening must be at least 50 mm wide'
// Shorter than the narrowest opening, so none fits on it.
const STUB_LENGTH_MM = 40

type Plan = ReturnType<typeof mountRoofTool>

/** The opening tool over one very short wall, which is selected. */
function mountOpeningToolOverStub() {
  const stub = createWall({ x: 0, y: 0 }, { x: STUB_LENGTH_MM, y: 0 }, { id: 'stub' })
  const plan = mountRoofTool({ walls: [stub] })
  plan.changeTool('place-opening')
  plan.turnSnappingOff()
  const selected = [elementRefOf(`${WALL_NODE_PREFIX}stub`)]
  act(() => plan.selection.setSelection(selected))
  return { ...plan, selected, openings: () => plan.session.getProject().floors[0]!.openings }
}

describe('an opening placed on a wall that is too short for any opening', () => {
  it.each([
    ['a press', (plan: Plan) => plan.pressAt({ x: STUB_LENGTH_MM / 2, y: 0 })],
    ['Enter', () => act(() => void pressKey('Enter'))],
  ])('is refused with a sentence after %s, and the selection stays', (_how, place) => {
    const plan = mountOpeningToolOverStub()

    place(plan)

    expect(plan.openings()).toHaveLength(0)
    expect(planNotice()).toBe(TOO_NARROW)
    expect(liveRegionText()).toBe(TOO_NARROW)
    expect(plan.selection.getSelectedElements()).toEqual(plan.selected)
  })
})
