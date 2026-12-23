import type { ReactElement } from 'react'
import {
  openingProjection,
  preferencesForUnits,
  setOpeningProjection,
  widestOnHostWall,
  type Opening,
  type ProjectCommand,
  type UnitSystem,
} from '../../../core'
import { Stack } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import { OpeningInspector as OpeningFieldsInspector } from '../../plan/opening-inspector'
import type { CommitOutcome } from '../../plan/rejection-message'
import {
  floorBays,
  floorOpenings,
  floorWalls,
  modelOpeningById,
  selectedOpeningContext,
} from '../../plan/opening-inspector-context'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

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
      {/* Key on the opening's editable values so the inspector remounts when the selected
          opening changes or an undo restores different ones; its dimension fields seed from
          the opening at mount and never re-read it afterwards. */}
      <OpeningFieldsInspector
        key={`${opening.id}:${opening.width}:${opening.height}:${opening.sillHeight}:${opening.type}`}
        {...selectedOpeningContext(selectedOpening, graph)}
        units={project.meta.units}
        siblingOpenings={floorOpenings(project, selectedOpening.floorId)}
        siblingBays={floorBays(project, selectedOpening.floorId)}
        wallLimitMm={widestOnHostWall(opening, floorWalls(project, selectedOpening.floorId))}
        dispatch={dispatch}
      />
      <ProjectionField
        floorId={selectedOpening.floorId}
        opening={opening}
        units={project.meta.units}
        dispatch={dispatch}
      />
    </Stack>
  )
}
