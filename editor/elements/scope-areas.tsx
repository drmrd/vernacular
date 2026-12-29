import { useMemo } from 'react'
import {
  addFinishRegion,
  faceExtent,
  finishRegionProblems,
  finishRegionRef,
  finishRegionsOfRoom,
  finishRegionsOfStoryExterior,
  outlineEdgeFacing,
  ownSurfacePaint,
  preferencesForUnits,
  removeFinishRegion,
  reorderFinishRegion,
  scopeFaces,
  storyWallTopMm,
  surfaceKey,
  updateFinishRegion,
  type CompassPoint,
  type FinishRegion,
  type FinishRegionScope,
  type FloorPlanGeometry,
  type NewFinishRegion,
  type Project,
  type ProjectCommand,
  type SceneGraph,
  type ScopeFace,
  type SurfaceRef,
  type WallFaceId,
  type WallPath,
} from '../../core'
import { useSurfaceSelection } from '../../bridge'
import { areaNameOf, startingShapes } from '../paint/finish-area-shapes'
import { faceBackdrops } from '../plan/face-backdrops'
import type { NamedWall } from '../plan/finish-area-walls'
import { FinishAreasSection, type FinishAreasSectionProps } from '../plan/finish-areas-section'
import { useLiveEdit } from '../plan/use-live-edit'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { namesBySide } from './compass-side-names'

type AreasTarget = NewFinishRegion['target']
type TargetRoom = Extract<AreasTarget, { kind: 'room' }>['room']

interface ScopeAreasProps {
  /** The room, or the outside of the story, whose areas are listed. */
  target: AreasTarget
  /** The wall that a shape of one wall starts on. Absent, that is the first one of the scope. */
  startFace?: WallFaceId
  chosen: FinishRegion | undefined
  project: Readonly<Project>
  graph: SceneGraph
  /** The plan of the story of the target. */
  geometry: FloorPlanGeometry
  dispatch: (command: ProjectCommand) => void
}

function wallFaceRef(face: WallFaceId): SurfaceRef {
  return { kind: 'wall-face', ...face }
}

interface ScopeOfSides {
  kind: FinishRegionScope['kind']
  northBearing: number | undefined
}

/** The compass side that a wall face is on: of its room, or of its house for one outdoors. */
function sideOfFace(
  { side }: WallFaceId,
  { start, end }: WallPath,
  { kind, northBearing }: ScopeOfSides,
): CompassPoint {
  // Along this direction the room or the house is on the left, so the outside of the edge faces
  // away from it.
  const [from, to] = (side === 'left') === (kind === 'room') ? [start, end] : [end, start]
  const edge = [
    { id: 'wall', start: from },
    { id: 'back', start: to },
  ]
  return outlineEdgeFacing(edge, 'wall', northBearing) ?? 'north'
}

interface NamedScope extends ScopeOfSides {
  extentOf: (face: WallFaceId) => ReturnType<typeof faceExtent>
}

/** The walls with their lengths, and their names by the side that each is on. */
function namedWalls(
  faces: readonly ScopeFace[],
  { network }: FloorPlanGeometry,
  { extentOf, ...scope }: NamedScope,
): NamedWall[] {
  const pathOf = new Map(network.walls.map(({ id, path }) => [id, path]))
  const sides = faces.flatMap((scopeFace) => {
    const { face } = scopeFace
    const path = pathOf.get(face.wallId)
    const extent = extentOf(face)
    if (path === undefined || extent === undefined) return []
    const wall = { ...scopeFace, lengthMm: extent.toMm - extent.fromMm }
    return [{ id: surfaceKey(wallFaceRef(face)), wall, side: sideOfFace(face, path, scope) }]
  })
  const names = namesBySide(sides, 'wall')
  return sides.map(({ id, wall }) => ({ ...wall, name: names.get(id) ?? '' }))
}

/** The scope of the areas of a room, or of the outside of the story when there is none. A room with no
 *  record yet goes by its own id. */
function scopeOf(room: TargetRoom | undefined, floorId: string): FinishRegionScope {
  return room === undefined
    ? { kind: 'story-exterior', floorId }
    : { kind: 'room', roomRecordId: room.recordId ?? room.id }
}

/** The plan with a room that has no record yet under the name that `scopeOf` gives it. */
function planWithScope(
  geometry: FloorPlanGeometry,
  room: TargetRoom | undefined,
): FloorPlanGeometry {
  if (room === undefined || room.recordId !== undefined) return geometry
  const rooms = geometry.rooms.map((other) =>
    other.id === room.id ? { ...other, recordId: room.id } : other,
  )
  return { ...geometry, rooms }
}

/** The walls of the scope, the height that its areas can have, and the problems of an area. */
function useAreasOnPlan({ target, project, graph, geometry }: ScopeAreasProps) {
  const { floorId } = geometry
  const { finishRegions: regions, paint, site } = project
  const room = target.kind === 'room' ? target.room : undefined
  const wallTopMm = storyWallTopMm(graph.walls.filter((wall) => wall.floorId === floorId))
  const northBearing = site?.northBearing
  const { openings } = graph
  return useMemo(() => {
    const scope = scopeOf(room, floorId)
    const input = { geometry: planWithScope(geometry, room), wallTopMm, regions, paint }
    const faces = scopeFaces(input, scope)
    const problems = finishRegionProblems(input)
    const extentOf = (face: WallFaceId) => faceExtent(input, scope, face)
    return {
      faces,
      walls: namedWalls(faces, geometry, { kind: scope.kind, northBearing, extentOf }),
      scopeHeightMm: faces[0] && extentOf(faces[0].face)?.topMm,
      problemsOf: ({ id }: FinishRegion) => problems.filter(({ regionId }) => regionId === id),
      backdropsOf: faceBackdrops(input, { extentOf, openings }),
    }
  }, [geometry, floorId, room, wallTopMm, regions, paint, northBearing, openings])
}

type AreaActions = Pick<
  FinishAreasSectionProps,
  'edit' | 'onChoose' | 'onAdd' | 'onUpdate' | 'onMove' | 'onRemove'
>

/** What the list of areas does to the project and to the active surface, and what the plan speaks. */
function useAreaActions(
  { target, startFace, dispatch }: ScopeAreasProps,
  regions: readonly FinishRegion[],
  faces: readonly ScopeFace[],
): AreaActions {
  const surfaceSelection = useSurfaceSelection()
  const { show } = useToolFeedback()
  const edit = useLiveEdit()
  const say = (id: string, change: string): void => {
    const region = regions.find((candidate) => candidate.id === id)
    if (region) show({ announcement: `${areaNameOf(region)} ${change}` })
  }
  const choose = (regionId: string): void =>
    surfaceSelection.select({ kind: 'finish-region', regionId, scope: target.kind })
  return {
    edit,
    onChoose: choose,
    onAdd({ label, parts }) {
      const command = addFinishRegion({
        id: globalThis.crypto.randomUUID(),
        name: label,
        parts: parts({ faces, ...(startFace && { face: startFace }) }),
        target,
      })
      dispatch(command)
      choose(command.params.region.id)
      show({ announcement: `${label} added` })
    },
    onUpdate: (id, changes) => edit.apply(updateFinishRegion(id, changes)),
    onMove(id, by) {
      dispatch(reorderFinishRegion(id, regions.findIndex((region) => region.id === id) + by))
      say(id, by === 1 ? 'moved up' : 'moved down')
    },
    onRemove(id) {
      dispatch(removeFinishRegion(id))
      say(id, 'removed')
    },
  }
}

/** The areas of the scope, in stored order. */
function regionsOf(project: Readonly<Project>, target: AreasTarget): FinishRegion[] {
  if (target.kind === 'story-exterior') return finishRegionsOfStoryExterior(project, target.floorId)
  const { recordId } = target.room
  return recordId === undefined ? [] : finishRegionsOfRoom(project, recordId)
}

/** The part of a wall face that belongs to the scope, as a `wall-face` ref names it. */
function partInScope(target: AreasTarget) {
  return target.kind === 'room' ? { towardRoom: target.room.id } : { region: 'exterior' as const }
}

/* eslint-disable @typescript-eslint/naming-convention -- the keys are kinds of scope, which are data. */
const HEIGHT_WORDS = {
  room: { bottom: 'above the floor', top: 'below the ceiling' },
  'story-exterior': { bottom: 'above the floor level', top: 'below the top of the wall' },
}
const SHAPES = {
  room: startingShapes('room-walls'),
  'story-exterior': startingShapes('story-exterior'),
}
/* eslint-enable @typescript-eslint/naming-convention */

/** The areas of the walls of a room, or of the outside of a story. The last one stored lies over the
 *  others. */
export function ScopeAreas(props: ScopeAreasProps) {
  const { target, startFace, project, chosen } = props
  const regions = regionsOf(project, target)
  const { faces, walls, scopeHeightMm, problemsOf, backdropsOf } = useAreasOnPlan(props)
  const actions = useAreaActions(props, regions, faces)
  const surfaceSelection = useSurfaceSelection()
  const part = partInScope(target)
  return (
    <FinishAreasSection
      areas={[...regions].reverse().map((region) => ({
        region,
        problems: problemsOf(region),
        backdropOf: backdropsOf(region),
      }))}
      activeAreaId={chosen?.id}
      isFinished={(region) => ownSurfacePaint(project, finishRegionRef(region)) !== undefined}
      preferences={preferencesForUnits(project.meta.units)}
      words={HEIGHT_WORDS[target.kind]}
      shapes={SHAPES[target.kind]}
      walls={walls}
      startFace={startFace}
      scopeHeightMm={scopeHeightMm}
      onPointAtWall={(face) =>
        face
          ? surfaceSelection.highlight({ kind: 'wall-face', ...face, ...part })
          : surfaceSelection.clearHighlight()
      }
      {...actions}
    />
  )
}
