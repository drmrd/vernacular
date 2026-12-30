import { describe, expect, it } from 'vitest'
import {
  addFinishRegion,
  finishRegionRef,
  type FinishRegionPart,
  roomSurfaceRef,
  type Point,
  type SurfaceRef,
} from '../../core'
import { wainscotParts } from '../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { createEditorSession } from '../../session/testing'
import { isSurfaceOfSelection, paintTargetForSelection } from './entity-surface'

const WEST = 'wall:g-west'
const EAST = 'wall:g-east'
const SOUTH = 'wall:g-south'
const PARTITION = 'wall:g-partition'

type Place = 'the left room' | 'the right room' | 'the outside'

const ROOMS: [Place, Point][] = [
  ['the left room', LEFT_POINT],
  ['the right room', RIGHT_POINT],
]

/** The two room house with an area in each room and one outside, as the paint target sees it. */
function houseWithAreas() {
  const session = createEditorSession(twoRoomProject())
  for (const [name, point] of ROOMS) {
    const target = { kind: 'room' as const, room: roomNodeAt(session.getProject(), point) }
    session.dispatch(addFinishRegion({ id: name, parts: wainscotParts(), target }))
  }
  const outside = { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID }
  session.dispatch(addFinishRegion({ id: 'the outside', parts: wainscotParts(), target: outside }))
  const { finishRegions = [], paint } = session.getProject()
  const graph = { ...session.getSceneGraph(), finishRegions }
  const areaOf = (place: Place): SurfaceRef =>
    finishRegionRef(finishRegions.find((region) => region.id === place)!)
  return { graph, scene: { graph, paint, finishRegions }, areaOf }
}

const CEILING_BAND: FinishRegionPart = { kind: 'ceiling-band', run: { kind: 'all' }, depthMm: 450 }

/** The two room house with one area, of the room at the point, that has these parts. */
function houseWithAreaAt(point: Point, parts: readonly FinishRegionPart[]) {
  const session = createEditorSession(twoRoomProject())
  const target = { kind: 'room' as const, room: roomNodeAt(session.getProject(), point) }
  session.dispatch(addFinishRegion({ id: 'the only one', parts: [...parts], target }))
  const { finishRegions = [], paint } = session.getProject()
  const graph = { ...session.getSceneGraph(), finishRegions }
  const area = finishRegionRef(finishRegions[0]!)
  const walls = roomSurfaceRef('room-walls', roomNodeAt(session.getProject(), point))
  return { graph, scene: { graph, paint, finishRegions }, area, walls }
}

const only = (id: string): ReadonlySet<string> => new Set([id])

describe('the areas that belong to a selected wall', () => {
  it.each<[Place, string, string]>([
    ['the left room', 'the wall between the rooms', PARTITION],
    ['the right room', 'the wall between the rooms', PARTITION],
    ['the left room', 'an outer wall of that room', WEST],
    ['the outside', 'a wall with an outdoor face', WEST],
  ])('include one of %s on %s', (place, _, wall) => {
    const { graph, areaOf } = houseWithAreas()

    expect(isSurfaceOfSelection(areaOf(place), only(wall), graph)).toBe(true)
  })

  it.each<[Place, string, string]>([
    ['the right room', 'a wall that does not face it', WEST],
    ['the left room', 'a wall that does not face it', EAST],
    ['the outside', 'a wall with no outdoor face', PARTITION],
  ])('leave out one of %s on %s', (place, _, wall) => {
    const { graph, areaOf } = houseWithAreas()

    expect(isSurfaceOfSelection(areaOf(place), only(wall), graph)).toBe(false)
  })

  it.each([
    ['the wall between the rooms', PARTITION],
    ['an outer wall of that room', WEST],
  ])('leave out one that is only on the ceiling on %s', (_, wall) => {
    const { graph, area } = houseWithAreaAt(LEFT_POINT, [CEILING_BAND])

    expect(isSurfaceOfSelection(area, only(wall), graph)).toBe(false)
  })

  it.each([
    ['the wall between the rooms', PARTITION],
    ['an outer wall of that room', WEST],
  ])('include one that is on the walls and on the ceiling on %s', (_, wall) => {
    const { graph, area } = houseWithAreaAt(LEFT_POINT, [...wainscotParts(), CEILING_BAND])

    expect(isSurfaceOfSelection(area, only(wall), graph)).toBe(true)
  })
})

describe('the paint target while an area is the target', () => {
  it.each<[Place, string, string | undefined]>([
    ['the left room', 'is selected', undefined],
    ['the left room', 'is selected again', SOUTH],
    ['the left room', 'takes over from another wall', EAST],
    ['the outside', 'is selected', undefined],
    ['the outside', 'is selected again', SOUTH],
  ])('stays on one of %s when a wall that has it %s', (place, _, before) => {
    const { scene, areaOf } = houseWithAreas()

    const change = paintTargetForSelection(only(SOUTH), areaOf(place), {
      ...scene,
      selectedBefore: before,
    })

    expect(change).toEqual({ kind: 'keep' })
  })

  it.each(ROOMS)(
    'gives way on an outer wall to the walls of %s when it is only on that ceiling',
    (_, point) => {
      const { scene, area, walls } = houseWithAreaAt(point, [CEILING_BAND])

      const change = paintTargetForSelection(only(SOUTH), area, {
        ...scene,
        selectedBefore: undefined,
      })

      expect(change).toEqual({ kind: 'select', surface: walls })
    },
  )

  it('leaves it for a wall of another room', () => {
    const { scene, areaOf } = houseWithAreas()

    const change = paintTargetForSelection(only(EAST), areaOf('the left room'), {
      ...scene,
      selectedBefore: WEST,
    })

    expect(change.kind).toBe('select')
  })
})
