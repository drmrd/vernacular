import { useMemo, type ReactElement } from 'react'
import {
  openingProjection,
  openingStoneStatesOfGraph,
  preferencesForUnits,
  sceneGraphForFloor,
  setOpeningProjection,
  type Opening,
  type Project,
  type ProjectCommand,
  type SceneGraph,
  type UnitSystem,
} from '../../../core'
import { Stack } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import { OpeningInspector as OpeningFieldsInspector } from '../../plan/opening-inspector'
import type { CommitOutcome } from '../../plan/rejection-message'
import {
  floorBays,
  floorOpenings,
  floorWallHeight,
  floorWalls,
  modelOpeningById,
  selectedOpeningContext,
} from '../../plan/opening-inspector-context'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { OpeningSillAndLintelFields } from './opening-sill-and-lintel-fields'

interface ProjectionFieldProps {
  floorId: string
  opening: Opening
  units: UnitSystem
  dispatch: (command: ProjectCommand) => CommitOutcome
}

/** How far a window that projects stands out from its wall; nothing for any other opening. */
function ProjectionField({
  floorId,
  opening,
  units,
  dispatch,
}: ProjectionFieldProps): ReactElement | null {
  const projection = openingProjection(opening)
  if (projection === undefined) return null
  return (
    <LengthField
      inputId={`opening-projection-${opening.id}`}
      label="Projection"
      valueMm={projection}
      preferences={preferencesForUnits(units)}
      onCommitMm={(value) => dispatch(setOpeningProjection(floorId, opening.id, value))}
    />
  )
}

interface StoneFieldsProps {
  floorId: string
  opening: Opening
  /** The id of the scene node of the opening, by which its sill and lintel are found. */
  nodeId: string
  project: Readonly<Project>
  graph: SceneGraph
  dispatch: (command: ProjectCommand) => CommitOutcome
}

/** The sill and lintel fields of an opening, as its outdoor face draws the two parts. */
function StoneFields({ floorId, opening, nodeId, project, graph, dispatch }: StoneFieldsProps) {
  const { paint, meta } = project
  // An opening on another floor can have the same id.
  const states = useMemo(
    () => openingStoneStatesOfGraph(sceneGraphForFloor(graph, floorId), paint),
    [graph, floorId, paint],
  )
  return (
    <OpeningSillAndLintelFields
      floorId={floorId}
      opening={opening}
      units={meta.units}
      state={states.get(nodeId)}
      dispatch={dispatch}
    />
  )
}

export function OpeningInspector({
  element,
  nodes,
  project,
  graph,
  activeFloorId,
  dispatch,
}: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return null
  const selectedOpening = modelOpeningById(element.id, project, node.floorId)
  if (selectedOpening === null) return null
  const { opening } = selectedOpening
  return (
    <Stack gap="space-2">
      {/* The key names the opening and none of its values: the fields follow those, and a
          remount would drop the focus and the picked unit. */}
      <OpeningFieldsInspector
        key={opening.id}
        {...selectedOpeningContext(selectedOpening, graph)}
        units={project.meta.units}
        siblingOpenings={floorOpenings(project, selectedOpening.floorId)}
        siblingBays={floorBays(project, selectedOpening.floorId)}
        siblingWalls={floorWalls(project, selectedOpening.floorId)}
        wallHeightMm={floorWallHeight(project, selectedOpening.floorId)}
        dispatch={dispatch}
      />
      <ProjectionField {...selectedOpening} units={project.meta.units} dispatch={dispatch} />
      <StoneFields
        {...selectedOpening}
        nodeId={node.id}
        project={project}
        graph={graph}
        dispatch={dispatch}
      />
    </Stack>
  )
}
