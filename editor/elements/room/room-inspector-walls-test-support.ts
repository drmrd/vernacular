// Test-only support for the suites of the walls in the room inspector.
import { act } from '@testing-library/react'
import type { Point, Project } from '../../../core'
import { houseFloor, houseProject, houseWall } from '../../../core/bay/bay-house-test-support'
import { LEFT_POINT, roomNodeAt } from '../../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../../core/elements/element-ref-test-support'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { renderInspectorOn } from '../../shell/inspector-test-support'

const MAIN_EAST_MM = 8000
const WING_EAST_MM = 12000
const DEPTH_MM = 6000

/**
 * A main house under a gable roof, with a wing to its east. The wall `middle` between them has a
 * room on each side, and the east gable of the roof stands over it, facing east like its right side.
 */
export function houseWithGableOverInnerWall(): Project {
  const corner = (x: number, y: number) => ({ x, y })
  const walls = [
    houseWall('south', corner(0, 0), corner(MAIN_EAST_MM, 0)),
    houseWall('middle', corner(MAIN_EAST_MM, 0), corner(MAIN_EAST_MM, DEPTH_MM)),
    houseWall('north', corner(MAIN_EAST_MM, DEPTH_MM), corner(0, DEPTH_MM)),
    houseWall('west', corner(0, DEPTH_MM), corner(0, 0)),
    houseWall('wing-south', corner(MAIN_EAST_MM, 0), corner(WING_EAST_MM, 0)),
    houseWall('wing-east', corner(WING_EAST_MM, 0), corner(WING_EAST_MM, DEPTH_MM)),
    houseWall('wing-north', corner(WING_EAST_MM, DEPTH_MM), corner(MAIN_EAST_MM, DEPTH_MM)),
  ]
  const roof = sampleRoof(GABLE_KINDS)
  const outline = roof.outline.map((edge) => ({
    ...edge,
    start: { x: Math.min(edge.start.x, MAIN_EAST_MM), y: edge.start.y },
  }))
  const floor = houseFloor([], { id: GROUND_FLOOR_ID, walls, roofs: [{ ...roof, outline }] })
  return houseProject(floor)
}

/**
 * The room that holds the point. Without one, that is the only room there is, or else the one that
 * holds the left point of the two room house.
 */
function roomRefOf(project: Project, at?: Point) {
  const rooms = createEditorSession(project).getSceneGraph().rooms
  const onlyOne = at === undefined && rooms.length === 1
  const id = onlyOne ? rooms[0]!.id : roomNodeAt(project, at ?? LEFT_POINT).id
  return elementRefOf(id)
}

/**
 * The inspector over a live session with one room selected, the one at `at` or else the left one of
 * the two room house, and the paint target following the selection.
 */
export function renderWithRoomSelected(
  project: Project,
  { at, ...options }: { planLiveRegion?: boolean; at?: Point | undefined } = {},
) {
  const rendered = renderInspectorOn(project, { ...options, followsPaintTarget: true })
  act(() => {
    rendered.selection.select(roomRefOf(project, at))
  })
  const current = () => rendered.session.getProject()
  return { ...rendered, current }
}
