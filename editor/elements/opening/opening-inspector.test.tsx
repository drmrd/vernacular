import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  OPENING_KIND_ID,
  type Opening,
  type Project,
  type Wall,
} from '../../../core'
import { renderElementInspector } from '../element-editor-test-support'
import { openingEditor } from './opening-editor'

afterEach(cleanup)

// The fixture project is imperial and a length field defaults to feet, so
// 914.4 mm reads as "3", 1219.2 mm as "4", and 1524 mm as "5".
const THREE_FEET_MM = 914.4
const FOUR_FEET_MM = 1219.2
const FIVE_FEET_MM = 1524
const OPENING_ID = 'copied-door'
const OPENING_REF = { kind: OPENING_KIND_ID, id: OPENING_ID }
const WALL_LENGTH_MM = 4000
const DOOR_POSITION_MM = 2000
const NEIGHBOR_POSITION_MM = 2900
const NEIGHBOR_WIDTH_MM = 200
// The neighbor's near edge is at 2800, so a door of 8 feet fits only with its middle moved back.
const EIGHT_FEET_MM = 2438.4
const SLID_BESIDE_NEIGHBOR_MM = 1580.8
// Lower than 7 feet and higher than the usual door.
const LOW_CEILING_MM = 2100
const SEVEN_FEET_MM = 2133.6

interface FloorSpec {
  id: string
  wall: Wall
  openings: Opening[]
}

function wallOnFloor(): Wall {
  return createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 })
}

function doorOn(wall: Wall, width: number, id: string = OPENING_ID): Opening {
  return createOpening({
    id,
    type: 'single-swing-door',
    hostWallId: wall.id,
    position: DOOR_POSITION_MM,
    width,
  })
}

function floorWithDoor(id: string, width: number): FloorSpec {
  const wall = wallOnFloor()
  return { id, wall, openings: [doorOn(wall, width)] }
}

function projectOn(floors: FloorSpec[]): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = floors.map(({ id, wall, openings }) => {
    const floor = createFloor(id, { id, walls: [wall] })
    floor.openings = openings
    return floor
  })
  return project
}

describe('Opening editor inspector section', () => {
  it('shows the opening on the active floor when two floors hold the id', () => {
    renderElementInspector(openingEditor, {
      project: projectOn([floorWithDoor('g', THREE_FEET_MM), floorWithDoor('u', FOUR_FEET_MM)]),
      element: OPENING_REF,
      activeFloorId: 'u',
    })

    expect(screen.getByLabelText('Width')).toHaveValue('4')
  })

  it('shows the opening of another floor when the active floor has none with the id', () => {
    const upper = wallOnFloor()
    renderElementInspector(openingEditor, {
      project: projectOn([
        floorWithDoor('g', THREE_FEET_MM),
        { id: 'u', wall: upper, openings: [] },
      ]),
      element: OPENING_REF,
      activeFloorId: 'u',
    })

    expect(screen.getByLabelText('Width')).toHaveValue('3')
  })

  it('changes the opening on the floor it was read from', async () => {
    const user = userEvent.setup()
    const { session } = renderElementInspector(openingEditor, {
      project: projectOn([floorWithDoor('g', THREE_FEET_MM), floorWithDoor('u', FOUR_FEET_MM)]),
      element: OPENING_REF,
      activeFloorId: 'u',
    })

    const field = screen.getByLabelText('Width')
    await user.clear(field)
    await user.type(field, '5{Enter}')

    const [ground, upper] = session.getProject().floors
    expect(ground?.openings[0]?.width).toBeCloseTo(THREE_FEET_MM)
    expect(upper?.openings[0]?.width).toBeCloseTo(FIVE_FEET_MM)
  })

  it('passes the sibling openings of that floor', async () => {
    const user = userEvent.setup()
    const wall = wallOnFloor()
    const neighbor = doorOn(wall, NEIGHBOR_WIDTH_MM, 'neighbor')
    neighbor.position = NEIGHBOR_POSITION_MM
    const { session } = renderElementInspector(openingEditor, {
      project: projectOn([
        { id: 'g', wall: wallOnFloor(), openings: [] },
        { id: 'u', wall, openings: [doorOn(wall, THREE_FEET_MM), neighbor] },
      ]),
      element: OPENING_REF,
      activeFloorId: 'g',
    })

    const field = screen.getByLabelText('Width')
    await user.clear(field)
    await user.type(field, '8{Enter}')

    const upper = session.getProject().floors.find((floor) => floor.id === 'u')
    expect(upper?.openings[0]?.width).toBeCloseTo(EIGHT_FEET_MM)
    expect(upper?.openings[0]?.position).toBeCloseTo(SLID_BESIDE_NEIGHBOR_MM)
  })

  it('notes a height typed above the walls of the story that holds the opening', async () => {
    const user = userEvent.setup()
    const project = projectOn([
      { id: 'g', wall: wallOnFloor(), openings: [] },
      floorWithDoor('u', THREE_FEET_MM),
    ])
    project.floors[1]!.defaultCeilingHeight = LOW_CEILING_MM
    const { session } = renderElementInspector(openingEditor, {
      project,
      element: OPENING_REF,
      activeFloorId: 'g',
    })
    expect(screen.getByLabelText('Height')).not.toHaveAccessibleDescription()

    await user.clear(screen.getByLabelText('Height'))
    await user.type(screen.getByLabelText('Height'), '7{Enter}')

    expect(session.getProject().floors[1]?.openings[0]?.height).toBeCloseTo(SEVEN_FEET_MM)
    expect(screen.getByLabelText('Height')).toHaveAccessibleDescription(
      'The head is above the top of the wall, so the opening is cut off there.',
    )
  })

  it('shows nothing when the document holds no opening with the id', () => {
    renderElementInspector(openingEditor, {
      project: projectOn([{ id: 'g', wall: wallOnFloor(), openings: [] }]),
      element: OPENING_REF,
    })

    expect(screen.queryByLabelText('Width')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Opening type')).not.toBeInTheDocument()
  })
})
