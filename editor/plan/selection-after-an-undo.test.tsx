import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSurfaceSelectionStore, SurfaceSelectionProvider } from '../../bridge'
import { addFloor, addWall, type Point } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { Inspector } from '../shell/inspector'
import { GROUND, mountDragPlan, WALL_END } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The wall that a test adds, clear of the invented plan. */
const NEW_START: Point = { x: 0, y: -1500 }
const NEW_END: Point = { x: WALL_END.x, y: -1500 }
const ON_THE_NEW_WALL: Point = { x: 3000, y: NEW_START.y }
/** A point of the first wall clear of its door. */
const ON_THE_FIRST_WALL: Point = { x: 5000, y: 0 }
const FIRST_WALL = elementRefOf('wall:wall-a')

const inspector = (
  <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
    <Inspector />
  </SurfaceSelectionProvider>
)

describe('the plan and the inspector after an undo that removes the selected wall', () => {
  it('select one wall with a Shift-click on another, and show its wall section', () => {
    const plan = mountDragPlan('wall', { beside: inspector })
    act(() => void plan.session.dispatch(addWall(GROUND, NEW_START, NEW_END)))
    plan.pressAt(ON_THE_NEW_WALL)
    expect(plan.selection.getSelectedElements()).not.toEqual([FIRST_WALL])

    act(() => plan.session.undo())
    plan.pressAt(ON_THE_FIRST_WALL, { shiftKey: true })

    expect(plan.selection.getSelectedElements()).toEqual([FIRST_WALL])
    expect(screen.getByText('1 selected')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Thickness' })).toBeInTheDocument()
  })

  it('have nothing selected when the undo removes the floor of a wall selected off the plan', () => {
    const plan = mountDragPlan('wall', { beside: inspector })
    const addAttic = addFloor('Attic', { elevation: 5400 })
    const addAtticWall = addWall(addAttic.params.floor.id, NEW_START, NEW_END)
    act(() => void plan.session.transact('Add the attic', [addAttic, addAtticWall]))
    // The 3D view selects a wall of any floor, while the plan stays on the floor it shows.
    act(() => plan.selection.select(elementRefOf(`wall:${addAtticWall.params.wall.id}`)))
    expect(screen.getByText('1 selected')).toBeInTheDocument()

    act(() => plan.session.undo())

    expect(plan.selection.getSelectedElements()).toEqual([])
    expect(screen.queryByText(/^\d+ selected$/)).toBeNull()
  })
})
