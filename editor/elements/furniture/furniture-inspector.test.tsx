import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createEmptyProject,
  createFloor,
  FURNITURE_KIND_ID,
  resizeFurniture,
  rotateFurniture,
  setFurnitureName,
  type FurnitureInstance,
  type Project,
} from '../../../core'
import { buildFurniture, FURNITURE_ID } from '../../plan/furniture-inspector-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { furnitureEditor } from './furniture-editor'

afterEach(cleanup)

const FURNITURE_REF = { kind: FURNITURE_KIND_ID, id: FURNITURE_ID }
const QUARTER_TURN_DEGREES = 90
const WIDER_FOOTPRINT = { width: 900, depth: 400 }

function projectOn(floors: { id: string; furniture: FurnitureInstance[] }[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = floors.map(({ id, furniture }) => {
    const floor = createFloor(id, { id })
    floor.furniture = furniture
    return floor
  })
  return project
}

function renderPieceOnGround(rotation?: number) {
  const piece = buildFurniture({ name: 'Chair', ...(rotation === undefined ? {} : { rotation }) })
  return renderElementInspector(furnitureEditor, {
    project: projectOn([{ id: 'g', furniture: [piece] }]),
    element: FURNITURE_REF,
  })
}

describe('Furniture editor inspector section', () => {
  it('shows the fields of the piece on the floor of its node', async () => {
    const user = userEvent.setup()
    const { session } = renderElementInspector(furnitureEditor, {
      project: projectOn([
        { id: 'g', furniture: [buildFurniture({ name: 'Chair' })] },
        { id: 'u', furniture: [buildFurniture({ name: 'Stool' })] },
      ]),
      element: FURNITURE_REF,
      activeFloorId: 'u',
    })
    expect(screen.getByLabelText('Name')).toHaveValue('Stool')

    const field = screen.getByLabelText('Name')
    await user.clear(field)
    await user.type(field, 'Bench{Enter}')

    const [ground, upper] = session.getProject().floors
    expect(ground?.furniture?.[0]?.name).toBe('Chair')
    expect(upper?.furniture?.[0]?.name).toBe('Bench')
  })

  it('finds a piece on a floor that is not the active one', () => {
    renderElementInspector(furnitureEditor, {
      project: projectOn([
        { id: 'g', furniture: [buildFurniture({ name: 'Chair' })] },
        { id: 'u', furniture: [] },
      ]),
      element: FURNITURE_REF,
      activeFloorId: 'u',
    })

    expect(screen.getByLabelText('Name')).toHaveValue('Chair')
  })

  it('shows the new name when the name of the piece changes', () => {
    const { session } = renderPieceOnGround()
    const field = screen.getByLabelText('Name')

    act(() => session.dispatch(setFurnitureName('g', FURNITURE_ID, 'Stool')))

    expect(screen.getByLabelText('Name')).toBe(field)
    expect(field).toHaveValue('Stool')
  })

  it('keeps the focus in the angle field when Enter commits the angle', async () => {
    const user = userEvent.setup()
    renderPieceOnGround()

    const field = screen.getByLabelText('Angle (deg)')
    await user.clear(field)
    await user.type(field, `${QUARTER_TURN_DEGREES}{Enter}`)

    expect(screen.getByLabelText('Angle (deg)')).toBe(field)
    expect(field).toHaveFocus()
    expect(field).toHaveValue('90')
  })

  it('keeps the fields mounted when the rotation of the piece changes', () => {
    const { session } = renderPieceOnGround()
    const field = screen.getByLabelText('Name')

    act(() => session.dispatch(rotateFurniture('g', FURNITURE_ID, QUARTER_TURN_DEGREES)))

    expect(screen.getByLabelText('Name')).toBe(field)
  })

  it('shows the angle that an undo of a turn of the piece restores', async () => {
    const user = userEvent.setup()
    const { session } = renderPieceOnGround()
    const field = screen.getByLabelText('Angle (deg)')
    await user.clear(field)
    await user.type(field, `${QUARTER_TURN_DEGREES}{Enter}`)
    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')

    act(() => session.undo())

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('0')
  })

  it('keeps the fields mounted when the footprint changes', () => {
    const { session } = renderPieceOnGround()
    const field = screen.getByLabelText('Name')

    act(() => session.dispatch(resizeFurniture('g', FURNITURE_ID, WIDER_FOOTPRINT)))

    expect(screen.getByLabelText('Name')).toBe(field)
    expect(screen.getByLabelText('Width')).toHaveValue('0.9')
  })

  it('shows nothing when the piece has no node', () => {
    renderElementInspector(furnitureEditor, {
      project: projectOn([{ id: 'g', furniture: [] }]),
      element: FURNITURE_REF,
    })

    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Fit' })).not.toBeInTheDocument()
  })
})

describe('Furniture editor angle, in degrees', () => {
  it.each([90, 30, -45, 22.5])(
    'turns the piece by exactly the %s degrees typed in the angle field',
    async (degrees) => {
      const user = userEvent.setup()
      const { session } = renderPieceOnGround()

      const field = screen.getByLabelText('Angle (deg)')
      await user.clear(field)
      await user.type(field, `${degrees}{Enter}`)

      expect(session.getProject().floors[0]?.furniture?.[0]?.rotation).toBe(degrees)
    },
  )

  it('shows in degrees the angle that a turn command gives the piece', () => {
    const { session } = renderPieceOnGround()

    act(() => session.dispatch(rotateFurniture('g', FURNITURE_ID, QUARTER_TURN_DEGREES)))

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('90')
  })

  it('shows the angle of a piece that is already turned, in degrees', () => {
    renderPieceOnGround(15)

    expect(screen.getByLabelText('Angle (deg)')).toHaveValue('15')
  })
})
