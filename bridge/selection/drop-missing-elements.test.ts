import { describe, expect, it, vi } from 'vitest'
import {
  addChimney,
  addWall,
  createChimney,
  removeElements,
  roomTarget,
  setRoomName,
  type ElementRef,
  type ProjectCommand,
} from '../../core'
import {
  GROUND_FLOOR_ID,
  loopFloor,
  twoLoopsWithoutRecords,
  UPPER_FLOOR_ID,
} from '../../core/commands/testing/room-record-fixtures'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  CHAIR,
  CHAIR_REF,
  EAST_WALL,
  NORTH_WALL,
  PLACE_CHAIR,
  roomIdOn,
  roomRefOn,
  SOUTH_WALL,
  watching,
} from './drop-missing-elements-test-support'

const RECORD_ID = 'kitchen-record'
/** A wall well outside the loop, so it closes no room. */
const OUTSIDE_START = { x: 0, y: -2000 }
const OUTSIDE_END = { x: 4000, y: -2000 }

interface Placement {
  readonly element: string
  readonly place: ProjectCommand
  readonly ref: ElementRef
}

function placedWall(): Placement {
  const place = addWall(GROUND_FLOOR_ID, OUTSIDE_START, OUTSIDE_END)
  return { element: 'wall', place, ref: elementRefOf(`wall:${place.params.wall.id}`) }
}

function placedChimney(): Placement {
  const chimney = createChimney({ position: { x: 1000, y: 1000 }, baseFloorId: GROUND_FLOOR_ID })
  const ref = elementRefOf(`chimney:${chimney.id}`)
  return { element: 'chimney', place: addChimney(chimney), ref }
}

const PLACEMENTS: readonly Placement[] = [
  placedChimney(),
  placedWall(),
  { element: 'chair', place: PLACE_CHAIR, ref: CHAIR_REF },
]

/** The ground floor loop with its last wall not drawn yet, and the command that draws it. */
function loopWithoutItsLastWall() {
  const loop = loopFloor(GROUND_FLOOR_ID)
  const last = loop.walls.at(-1)!
  const open = { ...loop, walls: loop.walls.slice(0, -1) }
  const project = { ...twoLoopsWithoutRecords(), floors: [open] }
  return { project, drawLastWall: addWall(GROUND_FLOOR_ID, last.start, last.end) }
}

describe('the selection after a complete change of the project', () => {
  it('drops a room when a command removes one of its walls', () => {
    const { session, select, selected } = watching()
    select(roomRefOn(session, GROUND_FLOOR_ID))

    session.dispatch(removeElements([SOUTH_WALL]))

    expect(selected()).toEqual([])
  })

  it('drops a room when an undo takes its last wall away', () => {
    const { project, drawLastWall } = loopWithoutItsLastWall()
    const { session, select, selected } = watching(project)
    session.dispatch(drawLastWall)
    select(roomRefOn(session, GROUND_FLOOR_ID))

    session.undo()

    expect(selected()).toEqual([])
  })

  it.each(PLACEMENTS)('drops a $element when an undo takes its placement back', (placement) => {
    const { session, select, selected } = watching()
    session.dispatch(placement.place)
    select(placement.ref)

    session.undo()

    expect(selected()).toEqual([])
  })

  it('keeps the other references, in the order they were selected', () => {
    const { session, select, selected } = watching()
    select(NORTH_WALL, SOUTH_WALL, EAST_WALL)

    session.dispatch(removeElements([SOUTH_WALL]))

    expect(selected()).toEqual([NORTH_WALL, EAST_WALL])
  })

  it('does not select an element again when a redo brings it back', () => {
    const { session, select, selected } = watching()
    session.dispatch(PLACE_CHAIR)
    select(CHAIR_REF)

    session.undo()
    session.redo()

    expect(session.getProject().floors[0]?.furniture).toEqual([CHAIR])
    expect(selected()).toEqual([])
  })

  it('keeps a room selected whose id moves between its faces and its record', () => {
    const { session, select, selected } = watching()
    const byFaces = roomIdOn(session, GROUND_FLOOR_ID)
    select(elementRefOf(byFaces))
    const target = roomTarget({ id: byFaces, recordId: RECORD_ID })

    session.dispatch(setRoomName(target, 'Kitchen'))

    expect(roomIdOn(session, GROUND_FLOOR_ID)).not.toBe(byFaces)
    expect(selected()).toEqual([roomRefOn(session, GROUND_FLOOR_ID)])

    session.undo()

    expect(selected()).toEqual([elementRefOf(byFaces)])
  })

  it('does not notify the selection when nothing selected is gone', () => {
    const { session, selection, select } = watching()
    select(roomRefOn(session, GROUND_FLOOR_ID), roomRefOn(session, UPPER_FLOOR_ID), EAST_WALL)
    const onSelectionChange = vi.fn()
    selection.subscribe(onSelectionChange)
    const { place, ref } = placedWall()

    session.dispatch(place)
    session.dispatch(removeElements([ref]))

    expect(onSelectionChange).not.toHaveBeenCalled()
  })

  it('drops nothing once the returned function is called', () => {
    const { session, select, selected, stop } = watching()
    select(SOUTH_WALL)

    stop()
    session.dispatch(removeElements([SOUTH_WALL]))

    expect(selected()).toEqual([SOUTH_WALL])
  })
})
