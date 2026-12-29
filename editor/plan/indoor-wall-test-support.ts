import { screen, within } from '@testing-library/react'
import {
  assignSurfaceTreatment,
  builtinInteriorWallCoverings,
  deriveSceneGraph,
  drawnIndoorFaces,
  getEntry,
  indoorFacesOfStory,
  preferencesForUnits,
  roomSurfaceRef,
  storyExteriorOf,
  treatmentForPattern,
  type IndoorFace,
  type Point,
  type Project,
  type SceneGraph,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { roomSurfaceAt } from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { createEditorSession } from '../../session/testing'
import type { IndoorWall } from './indoor-wall'

export const ALL_WALLS = 'All walls of the room'
export const THIS_WALL = 'This wall'
export const SAME_AS_THE_ROOM = 'Same as the room'
export const FOLLOWS_ITS_ROOM = 'This wall shows the finish of its room.'
export const FOLLOWS_ITS_ROOMS = 'This wall shows the finish of its rooms.'
export const KEEPS_ITS_OWN = 'This wall keeps its own finish.'
export const RUNS_ALONG_TWO_ROOMS =
  'This side runs along 2 rooms. Click the wall inside a room to choose that room.'
export const ROOMS_DIFFER = 'This wall runs along rooms with different finishes.'

export const COVERING_NAMES = [
  'Plain color',
  ...Object.values(builtinInteriorWallCoverings.entries).map((entry) => entry.name),
]

export const coveringGroup = (): HTMLElement => screen.getByRole('group', { name: 'Wall covering' })

export const coveringOption = (name: string): HTMLElement =>
  within(coveringGroup()).getByRole('radio', { name })

export const chosenCoverings = (): HTMLElement[] =>
  within(coveringGroup()).queryAllByRole('radio', { checked: true })

export const sameAsTheRoom = (): HTMLElement | null =>
  screen.queryByRole('button', { name: SAME_AS_THE_ROOM })

/** The button to click, which has to be there. */
export const sameAsTheRoomButton = (): HTMLElement =>
  screen.getByRole('button', { name: SAME_AS_THE_ROOM })

/** The live region that holds the line, or null when no live region says it. */
export const statusLine = (line: string): Element | null =>
  screen.queryByText(line)?.closest('[role="status"]') ?? null

/** The covering as a first pick stores it. */
export function coveringOf(patternId: string): SurfaceTreatment {
  return treatmentForPattern(getEntry(builtinInteriorWallCoverings, patternId)!)
}

/** A surface of the project as it is when its turn comes, with the finish to paint on it. */
export type Finish = readonly [
  surface: (project: Project) => SurfaceRef,
  treatment: SurfaceTreatment,
]

export const wallsOfRoomAt = (point: Point) => (project: Project) =>
  roomSurfaceAt(project, point, 'room-walls')

/** The project once each finish is painted in turn, with the records that its rooms get. */
export function painted(project: Project, ...finishes: Finish[]): Project {
  const session = createEditorSession(project)
  for (const [surface, treatment] of finishes) {
    session.dispatch(assignSurfaceTreatment(surface(session.getProject()), treatment))
  }
  return session.getProject()
}

export interface WallSide {
  wallId: string
  side: 'left' | 'right'
}

/** The first stretch of a wall side toward a room. */
export function indoorFaceBeside(
  graph: SceneGraph,
  { wallId, side }: WallSide,
  floorId = GROUND_FLOOR_ID,
): IndoorFace {
  const faces = indoorFacesOfStory(graph, floorId)
  return faces.find((face) => face.wallId === wallId && face.side === side)!
}

/** The walls of the room along the first stretch of a wall side. */
export function roomWallsBeside(
  graph: SceneGraph,
  wallSide: WallSide,
  floorId = GROUND_FLOOR_ID,
): SurfaceRef {
  return roomSurfaceRef('room-walls', indoorFaceBeside(graph, wallSide, floorId).room)
}

/** What a wall section is handed for the stretches of a wall toward rooms. */
export function indoorWallOf(
  project: Project,
  wallId: string,
  floorId = GROUND_FLOOR_ID,
): IndoorWall {
  const graph = deriveSceneGraph(project)
  const geometry = graph.planGeometry?.find((candidate) => candidate.floorId === floorId)
  const faces = geometry ? drawnIndoorFaces(geometry, project.paint) : []
  return {
    faces: faces.filter((face) => face.wallId === wallId),
    story: { ...storyExteriorOf(graph, floorId), paint: project.paint },
    preferences: preferencesForUnits(project.meta.units),
  }
}
