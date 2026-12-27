import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createEmptyProject,
  createFloor,
  createWall,
  WALL_KIND_ID,
  type Project,
  type Wall,
} from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { wallEditor } from './wall-editor'

afterEach(cleanup)

// The fixture project is imperial and a length field defaults to feet, so
// 304.8 mm reads as "1".
const ONE_FOOT_MM = 304.8
const TWO_FEET_MM = 609.6
const WALL_ID = 'wall-a'
const WALL_START = { x: 0, y: 0 }
const WALL_END = { x: 4000, y: 0 }

function projectOnFloors(floors: { id: string; walls: Wall[] }[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = floors.map(({ id, walls }) => createFloor(id, { id, walls }))
  return project
}

function wallOf(thickness: number): Wall {
  return createWall(WALL_START, WALL_END, { id: WALL_ID, thickness })
}

const WALL_REF = { kind: WALL_KIND_ID, id: WALL_ID }

describe('Wall editor inspector section', () => {
  it('shows the thickness of the wall in the "Thickness" field', () => {
    renderElementInspector(wallEditor, {
      project: projectOnFloors([{ id: 'g', walls: [wallOf(ONE_FOOT_MM)] }]),
      element: WALL_REF,
    })

    expect(screen.getByLabelText('Thickness')).toHaveValue('1')
  })

  it('changes the thickness on the floor of the wall', async () => {
    const user = userEvent.setup()
    const { session } = renderElementInspector(wallEditor, {
      project: projectOnFloors([
        { id: 'g', walls: [] },
        { id: 'u', walls: [wallOf(ONE_FOOT_MM)] },
      ]),
      element: WALL_REF,
      activeFloorId: 'g',
    })

    const field = screen.getByLabelText('Thickness')
    await user.clear(field)
    await user.type(field, '2{Enter}')

    const upper = session.getProject().floors.find((floor) => floor.id === 'u')
    expect(upper?.walls[0]?.thickness).toBeCloseTo(TWO_FEET_MM)
  })

  it('shows the wall finish section', () => {
    renderElementInspector(wallEditor, {
      project: projectOnFloors([{ id: 'g', walls: [wallOf(ONE_FOOT_MM)] }]),
      element: WALL_REF,
    })

    expect(screen.getByText('Finish')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Outside A' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Outside B' })).toBeInTheDocument()
  })

  it('reads the wall on the active floor when two floors hold the id', () => {
    renderElementInspector(wallEditor, {
      project: projectOnFloors([
        { id: 'g', walls: [wallOf(ONE_FOOT_MM)] },
        { id: 'u', walls: [wallOf(TWO_FEET_MM)] },
      ]),
      element: WALL_REF,
      activeFloorId: 'u',
    })

    expect(screen.getByLabelText('Thickness')).toHaveValue('2')
  })

  it('shows nothing when the wall has no node', () => {
    renderElementInspector(wallEditor, {
      project: projectOnFloors([{ id: 'g', walls: [] }]),
      element: WALL_REF,
    })

    expect(screen.queryByLabelText('Thickness')).not.toBeInTheDocument()
    expect(screen.queryByText('Finish')).not.toBeInTheDocument()
  })
})
