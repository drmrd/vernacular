import { describe, expect, it } from 'vitest'
import {
  assignSurfaceTreatment,
  colorFromHex,
  deriveSceneGraph,
  patternTreatment,
  solidTreatment,
  tiledImageTreatment,
  type Project,
  type SurfaceTreatment,
} from '../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  leftRoomSession,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { roomFillColors } from './room-fill-colors'

const RED = '#aa2211'
const BLUE = '#1133cc'
const GREEN = '#227744'
const STORY_FLOOR = { kind: 'floor', floorId: GROUND_FLOOR_ID } as const
const STORY_CEILING = { kind: 'ceiling', floorId: GROUND_FLOOR_ID } as const

const solid = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

/** The fills of every room of the project, on both floors. */
const fillsOf = (project: Project) => roomFillColors(project.paint, deriveSceneGraph(project).rooms)

const OTHER_TREATMENTS: { shows: string; treatment: SurfaceTreatment }[] = [
  {
    shows: 'the first color of a pattern',
    treatment: patternTreatment('plank', 120, [colorFromHex(BLUE), colorFromHex(GREEN)]),
  },
  {
    shows: 'the tint of a tiled image',
    treatment: tiledImageTreatment(
      { scope: 'project', contentHash: 'room-image' },
      { tint: colorFromHex(BLUE) },
    ),
  },
]

describe('roomFillColors', () => {
  it('gives a room its own floor color and its neighbor the color of the story', () => {
    const { project, dispatcher, finish, room } = leftRoomSession()
    dispatcher.dispatch(assignSurfaceTreatment(STORY_FLOOR, solid(RED)))
    finish(solid(BLUE))

    const fills = fillsOf(project)

    expect(fills).toEqual(
      new Map([
        [room().id, BLUE],
        [roomNodeAt(project, RIGHT_POINT).id, RED],
      ]),
    )
  })

  it('holds the room with its own finish alone when the story has none', () => {
    const { project, finish, room } = leftRoomSession()
    finish(solid(BLUE))

    expect(fillsOf(project)).toEqual(new Map([[room().id, BLUE]]))
  })

  it('holds no room when the project has no paint', () => {
    const project = twoRoomProject()

    expect(fillsOf(project)).toEqual(new Map())
  })

  it('takes no color from the ceiling finish of the story or of a room', () => {
    const { project, dispatcher, finish } = leftRoomSession()
    dispatcher.dispatch(assignSurfaceTreatment(STORY_CEILING, solid(RED)))
    finish(solid(BLUE), 'room-ceiling')

    expect(fillsOf(project)).toEqual(new Map())
  })

  it.each(OTHER_TREATMENTS)('gives a room $shows', ({ treatment }) => {
    const { project, finish } = leftRoomSession()
    finish(treatment)

    expect(fillsOf(project).get(roomNodeAt(project, LEFT_POINT).id)).toBe(BLUE)
  })
})
