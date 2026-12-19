import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addChimney, createChimney, type Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  armChimneyTool,
  GROUND_FLOOR_ID,
  liveRegionText,
  mountChimneyTool,
  planNotice,
  stackAround,
} from './chimney-tool-test-support'

const CHIMNEY_PLACED = 'Chimney placed'
const OCCUPIED = 'A chimney already stands there'

const ORIGIN: Point = { x: 0, y: 0 }
const ALONG_SOUTH_WALL: Point = { x: 1000, y: 0 }
const FLUSH_ON_SOUTH: Point = { x: 1000, y: 405 }
const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
const TWO_STEPS_EAST: Point = { x: 2 * CANDIDATE_STEP_MM, y: 0 }
const NEAR_SOUTH_WALL: Point = { x: 4000, y: 150 }

async function mountArmed() {
  const mounted = mountChimneyTool()
  await armChimneyTool()
  return mounted
}

async function press(key: string, times = 1, modifiers: KeyboardEventInit = {}): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }),
      )
    })
  }
}

/** Arrow keys from the origin to `point`, which is a whole number of steps east and north of it. */
async function moveCandidateTo(point: Point): Promise<void> {
  await press('ArrowRight', point.x / CANDIDATE_STEP_MM)
  await press('ArrowUp', point.y / CANDIDATE_STEP_MM)
}

function holdAlt(): void {
  act(() => {
    fireEvent.keyDown(window, { key: 'Alt', altKey: true })
  })
}

function releaseAlt(): void {
  act(() => {
    fireEvent.keyUp(window, { key: 'Alt', altKey: false })
  })
}

function roundedPosition(chimney: { readonly position: Point }): Point {
  return { x: Math.round(chimney.position.x), y: Math.round(chimney.position.y) }
}

describe('the candidate ghost of the Chimney tool next to a wall face', () => {
  it('shows, before any arrow key, the stack that the plan origin snaps to', async () => {
    const { candidate, ghostCorners, stackWhereItSnaps } = await mountArmed()

    expect(stackWhereItSnaps(ORIGIN)).not.toEqual(stackAround(ORIGIN))
    expect(ghostCorners()).toEqual(stackWhereItSnaps(ORIGIN))
    expect(candidate()).toEqual(ORIGIN)
  })

  it('shows the stack flush on the wall face after arrow keys bring the candidate near it', async () => {
    const { candidate, ghostCorners } = await mountArmed()

    await moveCandidateTo(ALONG_SOUTH_WALL)

    expect(candidate()).toEqual(ALONG_SOUTH_WALL)
    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))
  })
})

describe('Enter with the Chimney tool at a candidate near a wall face', () => {
  // Enter already places through the snapping pose, so this guards behavior that holds today.
  it('places the stack flush on the face, unturned, and says it was placed', async () => {
    const { chimneys } = await mountArmed()
    await moveCandidateTo(ALONG_SOUTH_WALL)

    await press('Enter')

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(FLUSH_ON_SOUTH)
    expect(chimneys()[0]!.rotation).toBe(0)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
  })

  it('places a stack centered on a candidate that lies far from every face', async () => {
    const { chimneys } = await mountArmed()
    await moveCandidateTo(OPEN_FLOOR)

    await press('Enter')

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  // The refusal already reads the snapped center, so this guards behavior that holds today.
  it('is refused where the snapped center lies inside a stack that already stands', async () => {
    const { chimneys, session } = await mountArmed()
    act(() =>
      session.dispatch(
        addChimney(createChimney({ position: FLUSH_ON_SOUTH, baseFloorId: GROUND_FLOOR_ID })),
      ),
    )
    await moveCandidateTo(ALONG_SOUTH_WALL)

    await press('Enter')

    expect(chimneys()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)
  })
})

describe('Alt with Enter with the Chimney tool', () => {
  it('places the stack at the candidate, unturned, not flush on the face', async () => {
    const { chimneys } = await mountArmed()
    await moveCandidateTo(ALONG_SOUTH_WALL)

    await press('Enter', 1, { altKey: true })

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(ALONG_SOUTH_WALL)
    expect(chimneys()[0]!.rotation).toBe(0)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
  })

  it('lands where the ghost showed it while Alt was held', async () => {
    const { ghostCorners, chimneys } = await mountArmed()
    await moveCandidateTo(ALONG_SOUTH_WALL)
    holdAlt()
    const shownBeforeEnter = ghostCorners()

    await press('Enter', 1, { altKey: true })

    expect(shownBeforeEnter).toEqual(stackAround(ALONG_SOUTH_WALL))
    expect(chimneys()).toHaveLength(1)
    expect(ghostCorners()).toEqual(shownBeforeEnter)
  })
})

describe('the ghost of the Chimney tool after an arrow key while the pointer rests on the plan', () => {
  async function mountWithCandidateMovedAwayFromPointer() {
    const mounted = await mountArmed()
    mounted.moveTo(OPEN_FLOOR)
    await moveCandidateTo(TWO_STEPS_EAST)
    expect(mounted.candidate()).toEqual(TWO_STEPS_EAST)
    expect(mounted.stackWhereItSnaps(TWO_STEPS_EAST)).not.toEqual(stackAround(TWO_STEPS_EAST))
    expect(mounted.ghostCorners()).toEqual(mounted.stackWhereItSnaps(TWO_STEPS_EAST))
    return mounted
  }

  it('shows the raw keyboard candidate, not the pointer point, when Alt is held', async () => {
    const { ghostCorners } = await mountWithCandidateMovedAwayFromPointer()

    holdAlt()

    expect(ghostCorners()).toEqual(stackAround(TWO_STEPS_EAST))
  })

  it('lets Alt with Enter place the stack where that ghost showed', async () => {
    const { ghostCorners, chimneys } = await mountWithCandidateMovedAwayFromPointer()
    holdAlt()
    const shownBeforeEnter = ghostCorners()

    await press('Enter', 1, { altKey: true })

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(TWO_STEPS_EAST)
    expect(ghostCorners()).toEqual(shownBeforeEnter)
  })

  it('shows the keyboard candidate where it snaps when Alt is released', async () => {
    const { ghostCorners, stackWhereItSnaps } = await mountWithCandidateMovedAwayFromPointer()
    holdAlt()

    releaseAlt()

    expect(ghostCorners()).toEqual(stackWhereItSnaps(TWO_STEPS_EAST))
  })

  it('makes the pointer the candidate again once it moves', async () => {
    const { moveTo, ghostCorners, stackWhereItSnaps } =
      await mountWithCandidateMovedAwayFromPointer()

    moveTo(NEAR_SOUTH_WALL)
    holdAlt()
    expect(ghostCorners()).toEqual(stackAround(NEAR_SOUTH_WALL))

    releaseAlt()
    expect(ghostCorners()).toEqual(stackWhereItSnaps(NEAR_SOUTH_WALL))
  })

  it('shows the raw keyboard candidate, not the last pointer point, when Alt is held after the pointer left the plan', async () => {
    const { moveTo, leavePlan, ghostCorners, stackWhereItSnaps } =
      await mountWithCandidateMovedAwayFromPointer()
    moveTo(NEAR_SOUTH_WALL)

    leavePlan()
    expect(ghostCorners()).toEqual(stackWhereItSnaps(TWO_STEPS_EAST))

    holdAlt()
    expect(ghostCorners()).toEqual(stackAround(TWO_STEPS_EAST))
  })
})

describe('the ghost of the Chimney tool after Enter while the pointer rests on the plan', () => {
  it('shows the raw keyboard candidate, not the pointer point, when Alt is held', async () => {
    const { moveTo, ghostCorners, chimneys, stackWhereItSnaps } = await mountArmed()
    moveTo(OPEN_FLOOR)

    await press('Enter')
    expect(chimneys()).toHaveLength(1)
    expect(ghostCorners()).toEqual(stackWhereItSnaps(ORIGIN))

    holdAlt()
    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
  })
})
