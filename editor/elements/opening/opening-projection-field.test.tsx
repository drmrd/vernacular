import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  OPENING_KIND_ID,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Opening,
  type Project,
} from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'

afterEach(cleanup)

// The project is metric, so a bare number in a length field is read as meters.
const OPENING_ID = 'window-1'
const OPENING_REF = { kind: OPENING_KIND_ID, id: OPENING_ID }
const STORED_PROJECTION_MM = 450
const NEW_PROJECTION_MM = 500

function projectWith(type: string, projection?: number): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 6000, y: 0 })
  const opening: Opening = {
    ...createOpening({
      id: OPENING_ID,
      type,
      hostWallId: wall.id,
      position: 3000,
      width: 900,
    }),
    ...(projection === undefined ? {} : { projection }),
  }
  project.floors = [{ ...createFloor('Ground', { id: 'g', walls: [wall] }), openings: [opening] }]
  return project
}

function storedOpening(session: { getProject(): Project }): Opening | undefined {
  return session.getProject().floors[0]?.openings[0]
}

describe('the projection field of the opening inspector', () => {
  it('shows the default projection of the type for a garden window that stores none', () => {
    renderElementInspector(openingEditor, {
      project: projectWith('garden-window'),
      element: OPENING_REF,
    })

    expect(screen.getByLabelText('Projection')).toHaveValue('0.35')
  })

  it('shows the stored projection of a garden window', () => {
    renderElementInspector(openingEditor, {
      project: projectWith('garden-window', STORED_PROJECTION_MM),
      element: OPENING_REF,
    })

    expect(screen.getByLabelText('Projection')).toHaveValue('0.45')
  })

  it('stores a committed projection on the opening, in one undo step', async () => {
    const user = userEvent.setup()
    const { session } = renderElementInspector(openingEditor, {
      project: projectWith('garden-window'),
      element: OPENING_REF,
    })

    const field = screen.getByLabelText('Projection')
    await user.clear(field)
    await user.type(field, '0.5{Enter}')

    expect(storedOpening(session)?.projection).toBeCloseTo(NEW_PROJECTION_MM)
    session.undo()
    expect(storedOpening(session)).not.toHaveProperty('projection')
    expect(session.canUndo()).toBe(false)
  })

  it('has no projection field for a window of a type that does not project', () => {
    renderElementInspector(openingEditor, {
      project: projectWith('double-hung-window'),
      element: OPENING_REF,
    })

    expect(screen.getByLabelText('Width')).toBeInTheDocument()
    expect(screen.queryByLabelText('Projection')).not.toBeInTheDocument()
  })

  it('has no projection field for a door', () => {
    renderElementInspector(openingEditor, {
      project: projectWith('single-swing-door'),
      element: OPENING_REF,
    })

    expect(screen.queryByLabelText('Projection')).not.toBeInTheDocument()
  })
})
