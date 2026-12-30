// Test-only support for the suites of the areas on a ceiling: invented rooms with walls 100 mm
// thick, so a face of a room lies 50 mm inside the center line of its wall.
import {
  type CeilingPoint,
  type FinishRegionInput,
  type FinishRegionPart,
  type Point,
  type Project,
  type Wall,
} from '../../../core'
import { houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { GROUND_FLOOR_ID } from '../../../core/commands/testing/room-record-fixtures'
import { L_WALLS, loopWalls } from '../../../core/scene/finish-region-ceiling-covers-test-support'
import { cornersOnCeiling } from '../../../core/scene/finish-region-ceiling-covers'
import { wall } from '../../../core/scene/outdoor-faces-test-support'
import { turned } from '../../../core/scene/scope-faces-test-support'
import type { EditorSession } from '../../../session'
import { button } from '../../plan/room-finish-section-test-support'
import { click, onlyRegion } from './room-inspector-areas-test-support'
import { renderWithRoomSelected } from './room-inspector-walls-test-support'

export const CEILING_SHAPES = ['Border', 'Divide the ceiling', 'Panel']

const roomOf = (walls: readonly Wall[]): Project =>
  houseProject(houseFloor([], { id: GROUND_FLOOR_ID, walls: [...walls] }))

const rectangleTo = ({ x, y }: Point): Project =>
  roomOf(
    loopWalls({
      south: { x: 0, y: 0 },
      east: { x, y: 0 },
      north: { x, y },
      west: { x: 0, y },
    }),
  )

// A session changes the project that it is given, so each of these makes a new project. One that
// two tests shared would bring the areas of the first test into the second.

/** 4900 mm from west to east and 3900 mm from south to north between the faces. */
export const plainRoom = (): Project => rectangleTo({ x: 5000, y: 4000 })
/** 1500 mm across both ways between the faces. */
export const narrowRoom = (): Project => rectangleTo({ x: 1600, y: 1600 })
export const ellRoom = (): Project => roomOf(L_WALLS)
const FIVE_WALLS = loopWalls({
  south: { x: 0, y: 0 },
  east: { x: 4000, y: 0 },
  northeast: { x: 4000, y: 2000 },
  north: { x: 2500, y: 3500 },
  west: { x: 0, y: 3000 },
})
export const fiveWallRoom = (): Project => roomOf(FIVE_WALLS)

const FIVE_WALLS_CLOCKWISE = FIVE_WALLS.reduce<Wall[]>(
  (walls, { id }) => turned(walls, id),
  [...FIVE_WALLS],
)
/** The five wall room with every wall drawn clockwise, so that the room is on its right. */
export const clockwiseRoom = (): Project => roomOf(FIVE_WALLS_CLOCKWISE)
/** The clockwise room with its west wall drawn back, so that the room is on the left of that one. */
export const clockwiseRoomButTheWestWall = (): Project =>
  roomOf(turned(FIVE_WALLS_CLOCKWISE, 'west'))
export const threeWallRoom = (): Project =>
  roomOf(
    loopWalls({
      south: { x: 0, y: 0 },
      east: { x: 5000, y: 0 },
      west: { x: 1000, y: 3000 },
    }),
  )

const plainWalls = (): Wall[] => [...plainRoom().floors[0]!.walls]

/** The plain room around a smaller one, whose outer faces are 1500 by 1100 mm. */
export const roomAroundARoom = (): Project =>
  roomOf([
    ...plainWalls(),
    ...loopWalls({
      innerSouth: { x: 2500, y: 2000 },
      innerEast: { x: 3900, y: 2000 },
      innerNorth: { x: 3900, y: 3000 },
      innerWest: { x: 2500, y: 3000 },
    }),
  ])

/** The plain room with a thin wall from its south-west corner to the middle of the east wall. North
 *  of it, 8 mm of the south wall is in sight between the west wall and the thin wall. */
export const roomNorthOfAThinWall = (): Project =>
  roomOf([
    ...plainWalls(),
    { ...wall('across', { x: 0, y: 0 }, { x: 5000, y: 2000 }), thickness: 50 },
  ])

/**
 * A house 6000 by 4000 mm with a south wall 450 mm thick and two walls 50 mm thick that cross its
 * south-west corner, so that they leave a sliver of a room there.
 */
export const sliverHouse = (): Project => {
  const [south, ...others] = loopWalls({
    south: { x: 0, y: 0 },
    east: { x: 6000, y: 0 },
    north: { x: 6000, y: 4000 },
    west: { x: 0, y: 4000 },
  })
  return roomOf([
    { ...south!, thickness: 450 },
    ...others,
    { ...wall('long', { x: 0, y: 0 }, { x: 6000, y: 600 }), thickness: 50 },
    { ...wall('cross', { x: 5000, y: 4000 }, { x: 500, y: 0 }), thickness: 50 },
  ])
}
/** A point that only the sliver of the sliver house holds. */
export const IN_THE_SLIVER: Point = { x: 650, y: 150 }
/** A point that only the thin room beside that sliver holds. */
export const IN_THE_THIN_ROOM: Point = { x: 3000, y: 250 }

/** A room of 13.2 square meters whose south side steps 55 mm where its thicker wall ends. */
export const steppedRoom = (): Project => {
  const [south, ...others] = loopWalls({
    south: { x: 0, y: 0 },
    step: { x: 4000, y: 0 },
    east: { x: 5000, y: 0 },
    north: { x: 1200, y: 4600 },
    west: { x: 0, y: 4600 },
  })
  return roomOf([{ ...south!, thickness: 210 }, ...others])
}

/** The inspector with the room selected and "An area" chosen for its ceiling. A project with more
 *  rooms than one takes a point that picks the room. */
export async function renderOnCeilingAreas(project: Project = plainRoom(), at?: Point) {
  const rendered = renderWithRoomSelected(project, { at })
  await click(button('Ceiling'))
  await click(button('An area'))
  return rendered
}

function inputOf(session: EditorSession): FinishRegionInput {
  const { finishRegions, paint } = session.getProject()
  const geometry = session.getSceneGraph().planGeometry![0]!
  return { geometry, wallTopMm: 2700, regions: finishRegions, paint }
}

/** Where the corners of the only area stand in the plan. */
export function placesOf(session: EditorSession, corners: readonly CeilingPoint[]): Point[] {
  const { scope } = onlyRegion(session.getProject())
  return cornersOnCeiling(inputOf(session), scope, corners)
}

type PartOf<Kind> = Extract<FinishRegionPart, { kind: Kind }>

function onlyPartOfKind<Kind extends FinishRegionPart['kind']>(
  session: EditorSession,
  kind: Kind,
): PartOf<Kind> {
  const [part, ...others] = onlyRegion(session.getProject()).parts
  if (part?.kind !== kind || others.length > 0) throw new Error(`expected one ${kind}`)
  return part as PartOf<Kind>
}

export const bandOf = (session: EditorSession) => onlyPartOfKind(session, 'ceiling-band')

export const outlineCornersOf = (session: EditorSession): readonly CeilingPoint[] =>
  onlyPartOfKind(session, 'ceiling-outline').corners

export function lineOf(session: EditorSession) {
  const [line, ...others] = onlyPartOfKind(session, 'ceiling-side').lines
  if (line === undefined || others.length > 0) throw new Error('expected one line')
  return line
}

/** The two ends of the only line, as places in the plan. */
export function endsOf(session: EditorSession): [Point, Point] {
  const { from, to } = lineOf(session)
  const [start, end] = placesOf(session, [from, to])
  if (start === undefined || end === undefined) throw new Error('an end faces no room')
  return [start, end]
}

/** How far a place lies to the left of the center line of a wall of the first floor. */
export function insideOf(session: EditorSession, wallId: string, { x, y }: Point): number {
  const wall = session.getProject().floors[0]!.walls.find(({ id }) => id === wallId)!
  const [dx, dy] = [wall.end.x - wall.start.x, wall.end.y - wall.start.y]
  return (dx * (y - wall.start.y) - dy * (x - wall.start.x)) / Math.hypot(dx, dy)
}
