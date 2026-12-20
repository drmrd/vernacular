import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { moveCandidateTo, mountArmed, press, stackTurnedAt } from './chimney-tool-test-support'

const CANDIDATE: Point = { x: 2000, y: 3000 }
const POINTER: Point = { x: 5000, y: 3000 }
const QUARTER_TURN = Math.PI / 2

describe('the Chimney ghost after R when the pointer leaves the plan', () => {
  it('stands at the keyboard candidate with the turned angle', async () => {
    const { candidate, moveTo, leavePlan, ghostCorners } = await mountArmed()
    await moveCandidateTo(candidate, CANDIDATE)
    moveTo(POINTER)
    await press('r')
    expect(ghostCorners()).toEqual(stackTurnedAt(POINTER, QUARTER_TURN))

    leavePlan()

    expect(ghostCorners()).toEqual(stackTurnedAt(CANDIDATE, QUARTER_TURN))
  })
})
