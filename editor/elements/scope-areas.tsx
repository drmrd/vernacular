import {
  addFinishRegion,
  finishRegionRef,
  finishRegionsOfRoom,
  finishRegionsOfStoryExterior,
  ownSurfacePaint,
  preferencesForUnits,
  removeFinishRegion,
  reorderFinishRegion,
  updateFinishRegion,
  type FinishRegion,
  type Project,
  type ProjectCommand,
  type SurfaceRef,
  type WallFaceId,
} from '../../core'
import { useSurfaceSelection } from '../../bridge'
import { isAreaOn, type AreaSurface } from '../paint/area-surface'
import {
  areaNameOf,
  shapesIn,
  startingShapes,
  type ShapeContext,
} from '../paint/finish-area-shapes'
import { FinishAreasSection, type FinishAreasSectionProps } from '../plan/finish-areas-section'
import { useLiveEdit } from '../plan/use-live-edit'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useAreasOnPlan, type AreasOnPlanProps, type AreasTarget } from './areas-on-plan'

interface ScopeAreasProps extends AreasOnPlanProps {
  /** The surface whose areas are listed. Absent, that is the walls. */
  on?: AreaSurface
  /** The wall that a shape of one wall starts on. Absent, that is the first one of the scope. */
  startFace?: WallFaceId
  chosen: FinishRegion | undefined
  /** Makes an area of the list the active surface. Absent, the surface selection does. */
  onChoose?: (area: SurfaceRef) => void
  dispatch: (command: ProjectCommand) => void
}

type AreaActions = Pick<
  FinishAreasSectionProps,
  'edit' | 'onChoose' | 'onAdd' | 'onUpdate' | 'onMove' | 'onRemove'
>

/** The areas that the list of a surface shows, in stored order. */
function areasOn(regions: readonly FinishRegion[], on: AreaSurface): FinishRegion[] {
  return regions.filter((region) => isAreaOn(region, on))
}

/** Speaks a text, or a change of one of the areas with its name. */
function useAreaAnnouncements(regions: readonly FinishRegion[]) {
  const { show } = useToolFeedback()
  const announce = (announcement: string): void => show({ announcement })
  const say = (id: string, change: string): void => {
    const region = regions.find((candidate) => candidate.id === id)
    if (region) announce(`${areaNameOf(region)} ${change}`)
  }
  return { announce, say }
}

/** What the list of areas does to the project and to the active surface, and what the plan speaks. */
function useAreaActions(
  { target, on = 'walls', onChoose, dispatch }: ScopeAreasProps,
  regions: readonly FinishRegion[],
  context: ShapeContext,
): AreaActions {
  const surfaceSelection = useSurfaceSelection()
  const activate = onChoose ?? surfaceSelection.select
  const { announce, say } = useAreaAnnouncements(regions)
  const edit = useLiveEdit()
  const choose = (regionId: string): void =>
    activate({ kind: 'finish-region', regionId, scope: target.kind })
  return {
    edit,
    onChoose: choose,
    onAdd({ label, parts }) {
      const command = addFinishRegion({
        id: globalThis.crypto.randomUUID(),
        name: label,
        parts: parts(context),
        target,
      })
      dispatch(command)
      choose(command.params.region.id)
      announce(`${label} added`)
    },
    onUpdate: (id, changes) => edit.apply(updateFinishRegion(id, changes)),
    onMove(id, by) {
      const listed = areasOn(regions, on)
      const neighbor = listed[listed.findIndex((region) => region.id === id) + by]
      if (!neighbor) return
      dispatch(reorderFinishRegion(id, regions.indexOf(neighbor)))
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
  room: { walls: startingShapes('room-walls'), ceiling: startingShapes('room-ceiling') },
  'story-exterior': { walls: startingShapes('story-exterior'), ceiling: [] },
}
/* eslint-enable @typescript-eslint/naming-convention */

/** The areas of the walls or of the ceiling of a room, or of the outside of a story. The last one
 *  stored lies over the others. */
export function ScopeAreas(props: ScopeAreasProps) {
  const { target, on = 'walls', startFace, project, chosen } = props
  const regions = regionsOf(project, target)
  const { walls, ceiling, scopeHeightMm, ...ofRegion } = useAreasOnPlan(props)
  const context = { faces: walls, ceiling, ...(startFace && { face: startFace }) }
  const actions = useAreaActions(props, regions, context)
  const surfaceSelection = useSurfaceSelection()
  const part = partInScope(target)
  return (
    <FinishAreasSection
      areas={areasOn(regions, on)
        .reverse()
        .map((region) => ({
          region,
          problems: ofRegion.problemsOf(region),
          backdropOf: ofRegion.backdropsOf(region),
          ceilingBackdrop: ofRegion.ceilingBackdropOf?.(region),
        }))}
      activeAreaId={chosen?.id}
      isFinished={(region) => ownSurfacePaint(project, finishRegionRef(region)) !== undefined}
      preferences={preferencesForUnits(project.meta.units)}
      words={HEIGHT_WORDS[target.kind]}
      on={on}
      shapes={shapesIn(SHAPES[target.kind][on], context)}
      walls={walls}
      ceiling={ceiling}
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
