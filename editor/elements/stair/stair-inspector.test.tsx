import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createEmptyProject,
  createStair,
  rotateStair,
  STAIR_KIND_ID,
  type Project,
  type Stair,
} from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { stairEditor } from './stair-editor'

afterEach(cleanup)

const STAIR_ID = 's1'
const STAIR_REF = { kind: STAIR_KIND_ID, id: STAIR_ID }
const QUARTER_TURN_RADIANS = Math.PI / 2
const ENTERED_DEGREES = '45'
const ENTERED_RADIANS = Math.PI / 4

function stairAt(rotation: number): Stair {
  return createStair({
    id: STAIR_ID,
    rotation,
    connection: { fromFloorId: 'ground', toFloorId: 'upper' },
  })
}

function projectWith(stairs: Stair[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.stairs = stairs
  return project
}

function renderStairAt(rotation: number) {
  return renderElementInspector(stairEditor, {
    project: projectWith([stairAt(rotation)]),
    element: STAIR_REF,
  })
}

describe('Stair editor inspector section', () => {
  it('shows the angle of the stair', () => {
    renderStairAt(QUARTER_TURN_RADIANS)

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  })

  it('rotates the stair with one command', async () => {
    const user = userEvent.setup()
    const { session } = renderStairAt(0)

    const field = screen.getByLabelText('Angle (deg)')
    await user.clear(field)
    await user.type(field, `${ENTERED_DEGREES}{Enter}`)

    expect(session.getProject().stairs[0]?.rotation).toBeCloseTo(ENTERED_RADIANS)
    act(() => session.undo())
    expect(session.getProject().stairs[0]?.rotation).toBe(0)
  })

  it('shows the angle that an undo restores', async () => {
    const user = userEvent.setup()
    const { session } = renderStairAt(0)
    const field = screen.getByLabelText('Angle (deg)')
    await user.clear(field)
    await user.type(field, `${ENTERED_DEGREES}{Enter}`)

    act(() => session.undo())

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('0')
  })

  it('keeps the focus in the field when Enter commits the angle', async () => {
    const user = userEvent.setup()
    renderStairAt(0)

    const field = screen.getByLabelText('Angle (deg)')
    await user.clear(field)
    await user.type(field, `${ENTERED_DEGREES}{Enter}`)

    expect(screen.getByLabelText('Angle (deg)')).toHaveFocus()
    expect(screen.getByLabelText('Angle (deg)')).toHaveValue(ENTERED_DEGREES)
  })

  it('shows an angle that changes outside the field', () => {
    const { session } = renderStairAt(0)

    act(() => session.dispatch(rotateStair(STAIR_ID, QUARTER_TURN_RADIANS)))

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  })

  it('shows nothing when the project holds no stair with the id', () => {
    renderElementInspector(stairEditor, {
      project: projectWith([]),
      element: STAIR_REF,
    })

    expect(screen.queryByLabelText('Angle (deg)')).not.toBeInTheDocument()
  })
})
