import { useEffect, useMemo } from 'react'
import {
  addFinishRegion,
  faceExtent,
  finishRegionProblems,
  finishRegionRef,
  outlineEdgeFacing,
  ownSurfacePaint,
  preferencesForUnits,
  removeFinishRegion,
  reorderFinishRegion,
  scopeFaces,
  storyWallTopMm,
  surfaceKey,
  updateFinishRegion,
  type FinishRegion,
  type FinishRegionScope,
  type FloorPlanGeometry,
  type Project,
  type ProjectCommand,
  type RoomSceneNode,
  type SceneGraph,
  type ScopeFace,
  type SurfaceRef,
  type WallFaceId,
} from '../../../core'
import { useSurfaceSelection } from '../../../bridge'
import { areaNameOf, startingShapes } from '../../paint/finish-area-shapes'
import type { NamedWall } from '../../plan/finish-area-fields'
import { FinishAreasSection, type FinishAreasSectionProps } from '../../plan/finish-areas-section'
import { useLiveEdit } from '../../plan/use-live-edit'
import { useToolFeedback } from '../../tools/tool-feedback-context'
import { namesBySide } from '../compass-side-names'

export interface RoomFinishProps {
  roomNode: RoomSceneNode
  project: Readonly<Project>
  graph: SceneGraph
  dispatch: (command: ProjectCommand) => void
}

export interface RoomAreasProps extends RoomFinishProps {
  /** The plan of the story of the room. */
  geometry: FloorPlanGeometry
  /** The areas of the room, in stored order. */
  regions: readonly FinishRegion[]
  chosen: FinishRegion | undefined
}

function wallFaceRef(face: WallFaceId): SurfaceRef {
  return { kind: 'wall-face', ...face }
}

/** The walls with their names, by the side of the room that each stands on. */
function namedWalls(
  faces: readonly ScopeFace[],
  { network }: FloorPlanGeometry,
  northBearing: number | undefined,
): NamedWall[] {
  const pathOf = new Map(network.walls.map(({ id, path }) => [id, path]))
  const sides = faces.flatMap(({ face }) => {
    const path = pathOf.get(face.wallId)
    if (path === undefined) return []
    // Along this direction the room is on the left, so the outside of the edge faces away from it.
    const [from, to] = face.side === 'left' ? [path.start, path.end] : [path.end, path.start]
    const edge = [
      { id: 'wall', start: from },
      { id: 'back', start: to },
    ]
    const side = outlineEdgeFacing(edge, 'wall', northBearing) ?? 'north'
    return [{ id: surfaceKey(wallFaceRef(face)), face, side }]
  })
  const names = namesBySide(sides, 'wall')
  return sides.map(({ id, face }) => ({ face, name: names.get(id) ?? '' }))
}

/** The walls of the room, the height that its areas can have, and the problems of an area. */
function useAreasOnPlan({ roomNode, project, graph, geometry }: RoomAreasProps) {
  const { floorId, recordId = '' } = roomNode
  const { finishRegions: regions, paint, site } = project
  const wallTopMm = storyWallTopMm(graph.walls.filter((wall) => wall.floorId === floorId))
  return useMemo(() => {
    const input = { geometry, wallTopMm, regions, paint }
    const scope: FinishRegionScope = { kind: 'room', roomRecordId: recordId }
    const faces = scopeFaces(input, scope)
    const problems = finishRegionProblems(input)
    return {
      faces,
      walls: namedWalls(faces, geometry, site?.northBearing),
      scopeHeightMm: faces[0] && faceExtent(input, scope, faces[0].face)?.topMm,
      problemsOf: ({ id }: FinishRegion) => problems.filter(({ regionId }) => regionId === id),
    }
  }, [geometry, wallTopMm, regions, paint, site, recordId])
}

type AreaActions = Pick<
  FinishAreasSectionProps,
  'edit' | 'onChoose' | 'onAdd' | 'onUpdate' | 'onMove' | 'onRemove'
>

/** What the list of areas does to the project and to the active surface, and what the plan speaks. */
function useAreaActions(
  { roomNode, regions, dispatch }: RoomAreasProps,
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
    surfaceSelection.select({ kind: 'finish-region', regionId, scope: 'room' })
  return {
    edit,
    onChoose: choose,
    onAdd({ label, parts }) {
      const command = addFinishRegion({
        id: globalThis.crypto.randomUUID(),
        name: label,
        parts: parts({ faces }),
        target: { kind: 'room', room: roomNode },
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

const HEIGHT_WORDS = { bottom: 'above the floor', top: 'below the ceiling' }
const SHAPES = startingShapes('room-walls')

/** The areas of the walls of a selected room. The last one stored lies over the others. */
export function RoomAreas(props: RoomAreasProps) {
  const { project, regions, chosen } = props
  const { faces, walls, scopeHeightMm, problemsOf } = useAreasOnPlan(props)
  const actions = useAreaActions(props, faces)
  const surfaceSelection = useSurfaceSelection()
  // The list can go away under the pointer, which then reports no leave.
  useEffect(() => () => surfaceSelection.clearHighlight(), [surfaceSelection])
  return (
    <FinishAreasSection
      areas={[...regions].reverse().map((region) => ({ region, problems: problemsOf(region) }))}
      activeAreaId={chosen?.id}
      isFinished={(region) => ownSurfacePaint(project, finishRegionRef(region)) !== undefined}
      preferences={preferencesForUnits(project.meta.units)}
      words={HEIGHT_WORDS}
      shapes={SHAPES}
      walls={walls}
      scopeHeightMm={scopeHeightMm}
      onPointAtWall={(face) =>
        face ? surfaceSelection.highlight(wallFaceRef(face)) : surfaceSelection.clearHighlight()
      }
      {...actions}
    />
  )
}
