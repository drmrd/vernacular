import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addFloor, addWall } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GROUND, mountPlan, point } from '../plan/plan-view-wall-test-support'
import { addGroundWall, renderEditorShell } from './editor-shell-test-support'
import { ceilingField } from './floor-heights-test-support'

const REMOVED_MESSAGE = 'The floor you were on was removed. Now showing Ground.'
const SEVEN_FEET_MM = 2133.6
const STORY_MM = 3000

/** What the alert and status regions of the page hold, which is what a screen reader is told. */
function toldToTheUser(): string {
  const regions = [...screen.queryAllByRole('alert'), ...screen.queryAllByRole('status')]
  return regions.map((region) => region.textContent).join(' ')
}

const floorTab = (name: RegExp) => screen.getByRole('button', { name })

/** Lets go of the focused control, which would otherwise own the next key press. */
function releaseFocus() {
  act(() => (document.activeElement as HTMLElement).blur())
}

/**
 * The shell with a ground floor wall on the clipboard, on the last of the floors added above it.
 * Each floor is a story above the one before, as "Add floor" places it: floors at one elevation
 * would tie for the place of a removed one.
 */
async function renderOnTheLastAddedFloor(...names: string[]) {
  const user = userEvent.setup()
  const rendered = renderEditorShell()
  const { session, selection } = rendered
  act(() => {
    const wallKey = addGroundWall(session)
    selection.select(elementRefOf(wallKey))
  })
  await user.keyboard('{Control>}c{/Control}')
  act(() => {
    names.forEach((name, index) => {
      session.dispatch(addFloor(name, { elevation: (index + 1) * STORY_MM }))
    })
  })
  const lastTab = floorTab(new RegExp(names.at(-1)!))
  await user.click(lastTab)
  releaseFocus()
  expect(lastTab).toHaveAttribute('aria-pressed', 'true')
  return { user, session }
}

describe('EditorShell when the active floor is removed', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {})
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('marks the floor below and says which floor is shown after an undo', async () => {
    const { session } = await renderOnTheLastAddedFloor('Upper')

    act(() => {
      session.undo()
    })

    expect(floorTab(/Ground/)).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(toldToTheUser()).toContain(REMOVED_MESSAGE))
  })

  it('stops saying that a floor is shown once another undo removes that floor too', async () => {
    const { session } = await renderOnTheLastAddedFloor('Upper', 'Attic')

    act(() => {
      session.undo()
    })
    act(() => {
      session.undo()
    })

    await waitFor(() => expect(toldToTheUser()).toContain(REMOVED_MESSAGE))
    expect(toldToTheUser()).not.toContain('Now showing Upper')
  })

  it('edits and pastes on the floor that is shown, not on the first floor', async () => {
    const { user, session } = await renderOnTheLastAddedFloor('Upper', 'Attic')
    act(() => {
      session.undo()
    })
    const floor = (index: number) => session.getProject().floors[index]!
    const groundCeiling = floor(0).defaultCeilingHeight

    await user.clear(ceilingField())
    await user.type(ceilingField(), '7{Enter}')
    releaseFocus()
    await user.keyboard('{Control>}v{/Control}')

    expect(floor(1).defaultCeilingHeight).toBeCloseTo(SEVEN_FEET_MM)
    expect(floor(0).defaultCeilingHeight).toBe(groundCeiling)
    await waitFor(() => expect(floor(1).walls).toHaveLength(1))
    expect(floor(0).walls).toHaveLength(1)
  })

  it('stays on the upper floor, without a message, when an undo removes only its wall', async () => {
    const { session } = await renderOnTheLastAddedFloor('Upper')
    const upperId = session.getProject().floors[1]!.id
    act(() => {
      session.dispatch(addWall(upperId, point(0), point(1000)))
    })
    expect(session.getProject().floors[1]!.walls).toHaveLength(1)

    act(() => {
      session.undo()
    })

    expect(session.getProject().floors[1]!.walls).toHaveLength(0)
    expect(floorTab(/Upper/)).toHaveAttribute('aria-pressed', 'true')
    expect(toldToTheUser()).not.toContain('was removed')
  })
})

describe('a wall run on a floor that is removed', () => {
  afterEach(cleanup)

  it('ends, and the next clicks draw on the floor that is shown', () => {
    const plan = mountPlan()
    plan.changeFloor()
    plan.clickAt(300)

    plan.removeUpperFloor()
    plan.clickAt(400)

    expect(plan.activeFloorId()).toBe(GROUND)
    expect(plan.walls()).toHaveLength(1)

    plan.clickAt(500)

    expect(plan.walls().map((wall) => [wall.start, wall.end])).toEqual([
      [point(0), point(150)],
      [point(400), point(500)],
    ])
  })
})
