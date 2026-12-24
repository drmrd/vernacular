import { describe, expect, it } from 'vitest'
import {
  roomTarget,
  setRoomCustomPolygon,
  setRoomName,
  setRoomPurpose,
} from '../commands/handlers/room-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { createOpening } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import {
  ALL_OF_INSIDE,
  INSIDE,
  LOWER,
  NARROW,
  PARTS_OF_SET_BACK,
  SET_BACK,
  UPPER,
  WEST_OF_INSIDE,
  WIDE,
  ceilingRuns,
  floorWith,
  houseWith,
  loop,
  lower,
  onlyRoomOf,
} from './sides-over-ceiling-test-support'

/** The upper room before and after the edit, from one deriver that saw both projects. */
function upperRoomAcross(before: Project, after: Project) {
  const derive = createSceneGraphDeriver()
  const previous = onlyRoomOf(derive(before), UPPER)
  return { previous, next: onlyRoomOf(derive(after), UPPER) }
}

const wide = lower(WIDE)
const narrow = lower(NARROW)
/** A second floor at the elevation of the lower one, with the narrow room. */
const annex = floorWith('annex', NARROW)
const FAR = { x: 9000, y: 0 }
const FARTHER = { x: 11000, y: 2000 }

describe('a warm scene graph deriver after an edit below that changes the sides over a ceiling', () => {
  it.each([
    {
      edit: 'the room below gets narrower',
      below: [wide],
      edited: [narrow],
      runs: [ALL_OF_INSIDE, WEST_OF_INSIDE],
    },
    {
      edit: 'the room below gets wider',
      below: [narrow],
      edited: [wide],
      runs: [WEST_OF_INSIDE, ALL_OF_INSIDE],
    },
    { edit: 'a floor is added below', below: [], edited: [wide], runs: [[], ALL_OF_INSIDE] },
    { edit: 'the floor below is removed', below: [wide], edited: [], runs: [ALL_OF_INSIDE, []] },
    {
      edit: 'another floor at that elevation comes first in the list',
      below: [wide, annex],
      edited: [annex, wide],
      runs: [ALL_OF_INSIDE, WEST_OF_INSIDE],
    },
  ])('gives the room a new node when $edit', ({ below, edited, runs }) => {
    const { previous, next } = upperRoomAcross(
      houseWith(...below, INSIDE),
      houseWith(...edited, INSIDE),
    )

    expect([ceilingRuns(previous), ceilingRuns(next)]).toEqual(runs)
    expect(next).not.toBe(previous)
  })

  it.each([
    [
      'is opened to the sky',
      (target: ReturnType<typeof roomTarget>) => setRoomPurpose(target, 'courtyard'),
      [],
    ],
    [
      'gets a custom outline over its west part',
      (target: ReturnType<typeof roomTarget>) =>
        setRoomCustomPolygon(target, [
          { x: 100, y: 100 },
          { x: 2900, y: 100 },
          { x: 2900, y: 3900 },
          { x: 100, y: 3900 },
        ]),
      WEST_OF_INSIDE,
    ],
  ])('follows the command when the room below %s, and its undo', (_edit, command, edited) => {
    const project = houseWith(lower(WIDE), INSIDE)
    const dispatcher = projectDispatcher(project)
    const derive = createSceneGraphDeriver()
    const upperRoom = () => onlyRoomOf(derive(project), UPPER)
    const below = onlyRoomOf(derive(project), LOWER)

    dispatcher.dispatch(command(roomTarget(below)))
    const after = upperRoom()
    dispatcher.undo()

    expect(ceilingRuns(after)).toEqual(edited)
    expect(ceilingRuns(upperRoom())).toEqual(ALL_OF_INSIDE)
  })
})

describe('a warm scene graph deriver after an edit below that leaves those sides as they are', () => {
  const door = createOpening({
    type: 'single-swing-door',
    hostWallId: 'ground-0',
    position: 1500,
    width: 800,
  })

  it.each<[string, Floor]>([
    [
      'the room below grows away from the upper room',
      lower(loop({ x: 0, y: 0 }, { x: 8000, y: 4000 })),
    ],
    ['a room is added away from the upper room', lower([...WIDE, ...loop(FAR, FARTHER)])],
    ['the floor below is renamed', { ...wide, name: 'Parlor floor' }],
    ['a door goes into a wall below', { ...wide, openings: [door] }],
  ])('leaves the upper room equal when %s', (_edit, edited) => {
    const { previous, next } = upperRoomAcross(
      houseWith(wide, SET_BACK),
      houseWith(edited, SET_BACK),
    )

    expect(ceilingRuns(previous)).toEqual(PARTS_OF_SET_BACK)
    expect(next).toEqual(previous)
  })

  it('leaves the upper room equal when the room below gets a name', () => {
    const project = houseWith(lower(WIDE), SET_BACK)
    const derive = createSceneGraphDeriver()
    const before = derive(project)
    const previous = onlyRoomOf(before, UPPER)

    projectDispatcher(project).dispatch(
      setRoomName(roomTarget(onlyRoomOf(before, LOWER)), 'Parlor'),
    )
    const next = onlyRoomOf(derive(project), UPPER)

    expect(ceilingRuns(previous)).toEqual(PARTS_OF_SET_BACK)
    expect(next).toEqual(previous)
  })
})
