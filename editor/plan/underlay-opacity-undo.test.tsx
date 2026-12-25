import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useEditorSession, useSceneGraph } from '../../bridge'
import { createUnderlay, type Project } from '../../core'
import { UnderlayRow } from './underlay-panel'
import { renderWithSession, sessionWithUnderlays } from './underlay-test-support'

const FLOOR_ID = 'g'
const OPACITY_BEFORE = 1

afterEach(cleanup)

/**
 * The row on the underlay as the project holds it now, so the slider follows each value. The
 * project changes in place, so the scene graph is what tells the row to draw again, as it does for
 * the underlay menu of the editor.
 */
function StoredRow() {
  const session = useEditorSession()
  useSceneGraph()
  const project = session.getProject()
  return (
    <UnderlayRow
      floorId={FLOOR_ID}
      underlay={project.floors[0]!.underlays[0]!}
      label="Plan scan"
      dispatch={(command) => session.dispatch(command)}
      onCalibrate={() => {}}
    />
  )
}

function opacityIn(project: Readonly<Project>): number {
  return project.floors[0]!.underlays[0]!.opacity
}

function renderStoredRow() {
  const image = { scope: 'project', contentHash: 'deadbeef' } as const
  const underlay = createUnderlay({ image, width: 1024, height: 768 })
  const session = sessionWithUnderlays(FLOOR_ID, [underlay])
  const view = renderWithSession(<StoredRow />, session)
  const slider = screen.getByRole('slider', { name: /opacity/i })
  const moveThrough = (...values: number[]) => {
    for (const value of values) {
      fireEvent.input(slider, { target: { value: String(value) } })
    }
  }
  // A browser fires the native change event once, when the drag ends.
  const release = () => fireEvent.change(slider)
  const undo = () => act(() => void session.undo())
  return { session, view, slider, moveThrough, release, undo }
}

describe('a drag of the underlay opacity slider', () => {
  it('shows each value in the project and is undone as one step', () => {
    const { session, moveThrough, release, undo } = renderStoredRow()

    for (const value of [0.9, 0.75, 0.6, 0.5, 0.4]) {
      moveThrough(value)
      expect(opacityIn(session.getProject())).toBeCloseTo(value)
    }
    release()

    expect(opacityIn(session.getCommittedProject())).toBeCloseTo(0.4)
    undo()
    expect(opacityIn(session.getProject())).toBe(OPACITY_BEFORE)
    expect(session.canUndo()).toBe(false)
  })

  it('is a step of its own beside the drag after it', () => {
    const { session, moveThrough, release, undo } = renderStoredRow()

    moveThrough(0.8, 0.6)
    release()
    moveThrough(0.4, 0.2)
    release()

    undo()
    expect(opacityIn(session.getProject())).toBeCloseTo(0.6)
    undo()
    expect(opacityIn(session.getProject())).toBe(OPACITY_BEFORE)
    expect(session.canUndo()).toBe(false)
  })

  it('records no step when it ends where it began', () => {
    const { session, moveThrough, release } = renderStoredRow()

    moveThrough(0.75, 0.5, 0.75, OPACITY_BEFORE)
    release()

    expect(opacityIn(session.getCommittedProject())).toBe(OPACITY_BEFORE)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a drag of the underlay opacity slider that gets no change event', () => {
  it('keeps the value as one step when the row goes away', () => {
    const { session, view, moveThrough, undo } = renderStoredRow()
    moveThrough(0.75, 0.5)

    view.unmount()

    expect(opacityIn(session.getCommittedProject())).toBeCloseTo(0.5)
    undo()
    expect(opacityIn(session.getProject())).toBe(OPACITY_BEFORE)
    expect(session.canUndo()).toBe(false)
  })

  it('records the value as one step when the slider loses the focus', () => {
    const { session, slider, moveThrough, undo } = renderStoredRow()
    moveThrough(0.75, 0.5)

    fireEvent.blur(slider)

    expect(opacityIn(session.getCommittedProject())).toBeCloseTo(0.5)
    undo()
    expect(opacityIn(session.getProject())).toBe(OPACITY_BEFORE)
    expect(session.canUndo()).toBe(false)
  })
})
