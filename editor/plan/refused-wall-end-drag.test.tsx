import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { WALL_NODE_PREFIX, createWall, type Point } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { liveRegionText } from '../elements/chimney/chimney-tool-test-support'
import { mountRoofTool, planNotice } from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const TWO_POINTS = 'A wall must run between two different points'
const START: Point = { x: 0, y: 0 }
const END: Point = { x: 4000, y: 0 }
const NORTH_OF_END: Point = { x: 4000, y: 1000 }

function mountSelectedWall() {
  const plan = mountRoofTool({ walls: [createWall(START, END, { id: 'south' })] })
  plan.turnSnappingOff()
  act(() => plan.selection.setSelection([elementRefOf(`${WALL_NODE_PREFIX}south`)]))
  return { ...plan, wall: () => plan.session.getProject().floors[0]!.walls[0]! }
}

describe.each([
  ['end', END, START],
  ['start', START, END],
] as const)('a drag of the %s of a wall onto its other end', (end, from, onto) => {
  it('says why while the pointer is still held, and keeps the wall', () => {
    const plan = mountSelectedWall()

    plan.pressDown(from)
    plan.dragTo(onto)

    expect(plan.wall()[end]).toEqual(from)
    expect(planNotice()).toBe(TWO_POINTS)
    expect(liveRegionText()).toBe(TWO_POINTS)
  })
})

describe('a drag of a wall end that a rule refused', () => {
  it('takes the sentence away at a later step that is allowed', () => {
    const plan = mountSelectedWall()
    plan.pressDown(END)
    plan.dragTo(START)
    expect(planNotice()).toBe(TWO_POINTS)

    plan.dragTo(NORTH_OF_END)

    expect(plan.wall().end.x).toBeCloseTo(NORTH_OF_END.x, 6)
    expect(plan.wall().end.y).toBeCloseTo(NORTH_OF_END.y, 6)
    expect(planNotice()).toBeNull()
  })
})
