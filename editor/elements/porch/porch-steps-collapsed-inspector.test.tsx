import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WALL_KIND_ID } from '../../../core'
import { press, pressEscape } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID } from '../roof/roof-tool-test-support'
import {
  activeToolName,
  clickAddSteps,
  mountSelectedPorch,
  switchToView,
} from './porch-steps-test-support'

const FRONT_WALL = { kind: WALL_KIND_ID, id: 'wall-0' }

/** Arms the placement in the split view, collapses the inspector, then shows only the 3D view. */
async function armThenCollapseThenShowOnly3D() {
  const mounted = mountSelectedPorch(undefined, { collapsibleInspector: true })
  await switchToView('split')
  await clickAddSteps()
  expect(activeToolName()).toBe('Add steps')
  await userEvent.click(screen.getByRole('button', { name: 'Collapse Inspector' }))
  expect(screen.queryByRole('button', { name: 'Add steps' })).toBeNull()
  await switchToView('preview')
  return mounted
}

const wallCount = (project: { floors: { id: string; walls: unknown[] }[] }): number =>
  project.floors.find((floor) => floor.id === GROUND_FLOOR_ID)!.walls.length

describe('the placement armed in the split view, then the inspector collapsed and the plan hidden', () => {
  it('returns to Select, as it does when the inspector stays open', async () => {
    await armThenCollapseThenShowOnly3D()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
  })

  it('lets Delete remove the selected wall', async () => {
    const { selection, session } = await armThenCollapseThenShowOnly3D()
    act(() => selection.setSelection([FRONT_WALL]))
    const wallsBefore = wallCount(session.getProject())

    await press('Delete')

    expect(wallCount(session.getProject())).toBe(wallsBefore - 1)
  })

  it('lets Escape clear the selected wall', async () => {
    const { selection } = await armThenCollapseThenShowOnly3D()
    act(() => selection.setSelection([FRONT_WALL]))

    await pressEscape()

    expect(selection.getSelectedElements()).toEqual([])
  })
})
