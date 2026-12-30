import { describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import {
  deriveFloorPlanGeometry,
  drawnIndoorFacesOfStory,
  outdoorFaces,
  type Project,
  type SceneGraph,
} from '../../../core'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import { markOf } from '../../plan/marked-faces'
import { button } from '../../plan/room-finish-section-test-support'
import {
  addArea,
  renderOnAreas,
  twoRoomsWithRoundCeilings,
} from './room-inspector-areas-test-support'

installFakeClock()

const SOUTH_FACE = { kind: 'wall-face', wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' }

// The south wall runs 4000 mm, and the partition meets it half way along.
const BESIDE_THE_LEFT_ROOM = { wallId: SOUTH_FACE.wallId, side: 'left', alongMm: 1000 } as const
const BESIDE_THE_RIGHT_ROOM = { ...BESIDE_THE_LEFT_ROOM, alongMm: 3000 } as const

/** The wall faces of the ground floor, as the plan asks them what to mark. */
function storyFaces(project: Readonly<Project>, graph: SceneGraph) {
  const floor = project.floors[0]!
  const geometry = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  return {
    floorId: floor.id,
    faces: outdoorFaces(geometry),
    indoor: drawnIndoorFacesOfStory(graph, floor.id, project.paint),
  }
}

/** A wainscot in the left room, with the pointer on the row of its south wall. */
async function pointAtSouthWall() {
  const rendered = await renderOnAreas(twoRoomsWithRoundCeilings())
  await addArea('Wainscot')
  const user = typingUser()
  const row = screen.getByRole('checkbox', { name: 'South wall' })
  await user.hover(row)
  const lit = () => rendered.surfaceSelection.getHighlightedSurface()
  return { ...rendered, user, row, lit }
}

describe('the wall that a row of an area points at', () => {
  it('is lit until the pointer leaves its row', async () => {
    const { user, row, lit } = await pointAtSouthWall()
    expect(lit()).toMatchObject(SOUTH_FACE)

    await user.unhover(row)

    expect(lit()).toBeNull()
  })

  it('is lit along the room of the area and not along the next room', async () => {
    const { current, session, lit } = await pointAtSouthWall()

    const faces = storyFaces(current(), session.getSceneGraph())
    const mark = markOf(lit(), faces, 'highlighted')

    expect(mark?.(BESIDE_THE_LEFT_ROOM)).toBe(true)
    expect(mark?.(BESIDE_THE_RIGHT_ROOM)).toBe(false)
  })

  it('is no longer lit after an undo takes the area away under the pointer', async () => {
    const { session, row, lit } = await pointAtSouthWall()

    act(() => void session.undo())

    expect(row).not.toBeInTheDocument()
    expect(lit()).toBeNull()
  })

  it('is no longer lit after an undo takes the area away under the focus', async () => {
    const { session, user, row, lit } = await pointAtSouthWall()
    await user.unhover(row)
    act(() => row.focus())
    expect(lit()).toMatchObject(SOUTH_FACE)

    act(() => void session.undo())

    expect(row).not.toBeInTheDocument()
    expect(lit()).toBeNull()
  })

  it('is no longer lit after "This room", which reports no leave of the row', async () => {
    const { lit } = await pointAtSouthWall()

    fireEvent.click(button('This room'))

    expect(lit()).toBeNull()
  })
})
