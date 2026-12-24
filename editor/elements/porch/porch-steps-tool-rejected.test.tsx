import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Point, Rejection } from '../../../core'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { eastOf, mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import {
  aimInScene,
  groundAimAt,
  heldPlacement,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import {
  activeToolName,
  clickAddSteps,
  mountSelectedPorch,
  switchToView,
} from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

const REFUSAL: Rejection<'porch/steps-overlap'> = {
  rule: 'porch/steps-overlap',
  message: 'Two flights of steps on one side must not overlap',
  detail: null,
}

/** A press 20 mm outside the edge opposite the wall, where a flight fits. */
const BESIDE_FAR_EDGE: Point = { x: 2000, y: EAST_OUT.y - 20 }
const JUST_OUTSIDE_MM = 20
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
/** Far from every side of the porch, beyond the reach of the ghost. */
const OUT_OF_REACH: Point = { x: 4000, y: -9000 }

type Refusable = Pick<ReturnType<typeof mountSelectedPorch>, 'session'>

/** From now on the session refuses every command with the rule's sentence. */
function refuseEveryCommand({ session }: Refusable): void {
  vi.spyOn(session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))
}

/** The tool says the rule and nothing else, stays armed, and the porch is as it was. */
function expectRefusalShown(storedPorch: unknown, porch: unknown): void {
  expect(storedPorch).toStrictEqual(porch)
  expect(planNotice()).toBe(REFUSAL.message)
  expect(liveRegionText()).toBe(REFUSAL.message)
  expect(activeToolName()).toBe('Add steps')
}

describe('a flight the Porch steps tool adds when a rule refuses the command', () => {
  it('shows the sentence of the rule, keeps the tool armed, and does not say "Steps added"', async () => {
    const { session, pressAt, storedPorch, porch } = mountSelectedPorch()
    await clickAddSteps()
    vi.spyOn(session, 'dispatch').mockReturnValue(rejectedOutcome(REFUSAL))

    pressAt(BESIDE_FAR_EDGE)

    expect(storedPorch()).toStrictEqual(porch)
    expect(planNotice()).toBe(REFUSAL.message)
    expect(liveRegionText()).toBe(REFUSAL.message)
    expect(activeToolName()).toBe('Add steps')
  })

  it('shows the rule and keeps the ghost, which the arrow keys still move, when Enter adds it after a keyboard arm', async () => {
    const mounted = mountPorchWithGround()
    await pressOnAddSteps('{Enter}')
    expect(mounted.ghostTreads()).not.toEqual([])
    refuseEveryCommand(mounted)

    await pressOnAddSteps('{Enter}')

    expectRefusalShown(mounted.storedPorch(), mounted.porch)
    const refusedGhost = mounted.ghostTreads()
    expect(refusedGhost).not.toEqual([])
    await pressOnAddSteps('{ArrowUp}')
    expect(mounted.ghostTreads()).not.toEqual(refusedGhost)
  })

  it('shows the rule and keeps the placement and its ghost held when a click in the 3D pane adds it', async () => {
    const mounted = await mountArmedPorch()
    await switchToView('split')
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    aimInScene(mounted, aim)
    refuseEveryCommand(mounted)

    act(() => heldPlacement(mounted).onPlace(aim))

    expectRefusalShown(mounted.storedPorch(), mounted.porch)
    expect(sceneGhost(mounted)).toMatchObject({ snapped: true })
  })

  it('keeps the point of a floating ghost that Enter refuses, so the arrow keys move it on', async () => {
    const mounted = await mountArmedPorch()
    mounted.moveTo(OUT_OF_REACH)
    expect(mounted.ghostFloats()).toBe(true)

    await pressOnAddSteps('{Enter}')
    expect(planNotice()).toBe(OPEN_EDGE)
    const refusedGhost = mounted.ghostTreads()
    await pressOnAddSteps('{ArrowUp}')

    expect(mounted.ghostTreads()).not.toEqual(refusedGhost)
    expect(mounted.dispatched()).toEqual([])
  })
})
