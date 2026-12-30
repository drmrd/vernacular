import { describe, expect, it } from 'vitest'
import { elementRefOf } from '../elements/element-ref-test-support'
import type { Point, RoomRecord, Wall } from '../model/types'
import { removeElements } from './handlers/element-commands'
import { addWall } from './handlers/wall-commands'
import {
  floorOf,
  move,
  namedRecord,
  namesShown,
  PARLOR,
  PARLOR_LABEL,
  projectOf,
  roomNamedOn,
  WIDE_L,
} from './testing/room-name-fixtures'
import {
  closedWalls,
  dispatcherFor,
  GROUND_FLOOR_ID,
  rectangleCorners,
} from './testing/room-record-fixtures'

/** A named room that moves whole, and a room that stands where its anchor stops. */
interface Arrival {
  readonly moving: readonly Wall[]
  readonly label: { readonly name: string; readonly anchor: Point }
  readonly delta: Point
  readonly standing: readonly Wall[]
}

const drawWall = (start: Point, end: Point) => addWall(GROUND_FLOOR_ID, start, end)
const deleteWall = (id: string) => removeElements([elementRefOf(`wall:${id}`)])

/** The floor after the named room moved, with the standing room named when `standingName` is given. */
function arrived({ moving, label, delta, standing }: Arrival, standingName?: string) {
  const floor = floorOf([...moving, ...standing])
  const anchor = { x: label.anchor.x + delta.x, y: label.anchor.y + delta.y }
  const standingRecords: RoomRecord[] =
    standingName === undefined
      ? []
      : [namedRecord(floor, standing[0]!.id, { name: standingName, anchor })]
  const project = projectOf(floor, [namedRecord(floor, moving[0]!.id, label), ...standingRecords])
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(move(moving, delta))
  return { project, dispatcher }
}

/** The parlor stops from (8000, 0) to (12000, 3000), around the closet. */
const PARLOR_ROUND_A_CLOSET: Arrival = {
  moving: PARLOR,
  label: PARLOR_LABEL,
  delta: { x: 8000, y: 0 },
  standing: closedWalls('closet', rectangleCorners({ x: 9500, y: 1000 }, { x: 10500, y: 2000 })),
}
const EDITS_OF_THE_PARLOR = [
  {
    edit: 'a partition divides it',
    commands: [drawWall({ x: 11200, y: 0 }, { x: 11200, y: 3000 })],
  },
  {
    edit: 'its east wall is deleted and drawn again',
    commands: [deleteWall('parlor-1'), drawWall({ x: 12000, y: 0 }, { x: 12000, y: 3000 })],
  },
]

/** The L stops across a pantry that reaches into it through its south wall. */
const L_ACROSS_A_PANTRY: Arrival = {
  moving: WIDE_L,
  label: { name: 'Study', anchor: { x: 1500, y: 1000 } },
  delta: { x: 0, y: -4500 },
  standing: closedWalls('pantry', rectangleCorners({ x: 500, y: -6000 }, { x: 2500, y: -3000 })),
}

const NAMES_OF_THE_STANDING_ROOM = [
  { standingName: undefined, what: 'a room with no name' },
  { standingName: 'Closet', what: 'a named room' },
]

describe('a named room that was moved so that its anchor stops in a room that stood still', () => {
  it.each(
    EDITS_OF_THE_PARLOR.flatMap((row) =>
      NAMES_OF_THE_STANDING_ROOM.map((standing) => ({ ...row, ...standing })),
    ),
  )('keeps its name round $what when $edit', ({ commands, standingName }) => {
    const { project, dispatcher } = arrived(PARLOR_ROUND_A_CLOSET, standingName)

    for (const command of commands) dispatcher.dispatch(command)

    expect(roomNamedOn(project, 'parlor-3').name).toBe('Parlor')
    expect(namesShown(project)).toEqual(
      standingName === undefined ? ['Parlor'] : [standingName, 'Parlor'],
    )
  })

  it.each(NAMES_OF_THE_STANDING_ROOM)(
    'keeps its name across $what when one of its walls is deleted and drawn again',
    ({ standingName }) => {
      const { project, dispatcher } = arrived(L_ACROSS_A_PANTRY, standingName)

      dispatcher.dispatch(deleteWall('l-1'))
      dispatcher.dispatch(drawWall({ x: 6000, y: -4500 }, { x: 6000, y: -1500 }))

      expect(roomNamedOn(project, 'l-4').name).toBe('Study')
      expect(namesShown(project)).toEqual(
        standingName === undefined ? ['Study'] : [standingName, 'Study'],
      )
    },
  )
})
