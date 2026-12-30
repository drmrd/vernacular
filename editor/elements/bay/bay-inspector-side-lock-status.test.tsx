import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import { BAY_KIND_ID } from '../../../core'
import { houseFloor, houseProject, southBay } from '../../../core/bay/bay-house-test-support'
import type { EditorSession } from '../../../bridge'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import {
  BAY_REF,
  enter,
  lockButton,
  renderBayInspector,
  statusText,
  pressLock,
  storedBay,
} from './bay-inspector-test-support'

afterEach(cleanup)

/** A bay with two stored angles, pressed once, so the status line says what the press changed. */
async function lockAnUnequalBay(): Promise<{ session: EditorSession }> {
  const rendered = renderBayInspector(southBay({ endSideAngle: 60 }))
  await pressLock()
  expect(statusText()).toBe('Right side set to 0.693 m to match the left side.')
  return rendered
}

describe('the status line of the lock, after it has said what a press changed', () => {
  it.each<{ change: string; make: (session: EditorSession) => Promise<void> | void }>([
    { change: 'a typed depth', make: () => enter('Depth', '900 mm') },
    { change: 'an undo of the press', make: (session) => act(() => void session.undo()) },
  ])('empties at the next change of the bay, $change', async ({ make }) => {
    const { session } = await lockAnUnequalBay()

    await make(session)

    expect(statusText()).toBe('')
  })

  it('empties at the next press of the lock, which changes no side', async () => {
    await lockAnUnequalBay()

    await pressLock()

    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
    expect(statusText()).toBe('')
  })

  // A side at 60 degrees on a depth of 600 mm is 692.8 mm long, or 2.273 ft.
  it('gives the length in feet in an imperial project', async () => {
    const project = houseProject(houseFloor([southBay({ endSideAngle: 60 })]))
    renderElementInspector(bayEditor, {
      project: { ...project, meta: { ...project.meta, units: 'imperial' } },
      element: BAY_REF,
    })

    await pressLock()

    expect(screen.getByLabelText('Right side')).toHaveValue('2.273')
    expect(statusText()).toBe('Right side set to 2.273 ft to match the left side.')
  })
})

describe('the lock of a released canted bay', () => {
  it('keeps both sides equal again when it is pressed after a typed right side', async () => {
    renderBayInspector()
    await pressLock()
    await enter('Right side', '1200 mm')
    expect(screen.getByLabelText('Right side angle')).toHaveValue('30')

    await pressLock()

    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Right side')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Right side angle')).toHaveValue('45')
  })

  it('is pressed on another bay, and pressed again on the return, with no status text', async () => {
    const other = southBay({ id: 'bay-2', hostWallId: 'north' })
    const { select } = renderElementInspector(bayEditor, {
      project: houseProject(houseFloor([southBay(), other])),
      element: BAY_REF,
    })
    await pressLock()

    select({ kind: BAY_KIND_ID, id: other.id })
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    select(BAY_REF)

    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(statusText()).toBe('')
  })
})

describe('the lock of a canted bay pressed for side angles that nearly match', () => {
  // At 45.01 degrees the left side is 848.38 mm long, and the right side at 45 is 848.53 mm.
  it('says so when the side angles differ by only a hundredth of a degree', async () => {
    const { session } = renderBayInspector(southBay({ endSideAngle: 45.01 }))

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endSideAngle')
    expect(statusText()).toBe('Right side set to 0.848 m to match the left side.')
  })

  // 3e-7 degrees is about 5e-9 radians: inside the angle tolerance only when read as radians.
  it('says nothing when the side angles differ by less than the tolerance in radians', async () => {
    const { session } = renderBayInspector(southBay({ endSideAngle: 45 + 3e-7 }))

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endSideAngle')
    expect(statusText()).toBe('')
  })
})
