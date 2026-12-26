import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'
import { cottageOfTwoStories, NOTHING_TO_PASTE_NOTICE } from './clipboard-test-support'
import { pressKey, settlePendingPaste } from './selection-keyboard-test-support'

afterEach(cleanup)

const WALL_AND_CHAIR = ['wall:ground-wall', 'furniture:chair']
const CUT_NOTICE = '1 selected element cannot be cut and stays in place.'

function planWithSelected(keys: readonly string[]) {
  const plan = mountRoofTool({ project: cottageOfTwoStories() })
  act(() => plan.selection.setSelection(keys.map(elementRefOf)))
  return plan
}

function pressCtrl(key: string): void {
  act(() => void pressKey(key, { ctrlKey: true }))
}

describe('the notice of a copy or a cut over the plan', () => {
  it('says what a cut left in place', () => {
    const plan = planWithSelected(WALL_AND_CHAIR)

    pressCtrl('x')

    expect(planNotice()).toBe(CUT_NOTICE)
    expect(plan.session.getProject().floors[0]!.walls).toEqual([])
    expect(plan.selection.getSelectedElements()).toEqual([elementRefOf('furniture:chair')])
  })

  it('shows the notice of a cut in place of the standing notice of an earlier copy', () => {
    planWithSelected(WALL_AND_CHAIR)
    pressCtrl('c')
    expect(planNotice()).toBe('1 selected element cannot be copied.')

    pressCtrl('x')

    expect(planNotice()).toBe(CUT_NOTICE)
  })
})

describe('the notice of a paste over the plan', () => {
  it('says that there is nothing to paste, and changes nothing', async () => {
    const plan = planWithSelected(WALL_AND_CHAIR)
    const before = plan.session.getProject()

    pressCtrl('v')
    await act(() => settlePendingPaste())

    expect(planNotice()).toBe(NOTHING_TO_PASTE_NOTICE)
    expect(plan.session.getProject()).toBe(before)
  })
})
