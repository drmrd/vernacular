import {
  preferencesForUnits,
  resolveSurfacePaint,
  setChimney,
  type Chimney,
  type ChimneyChanges,
  type Floor,
  type UnitPreferences,
} from '../../../core'
import { Field, Stack } from '../../design-system'
import { AngleField } from '../../plan/angle-field'
import { LengthField } from '../../plan/length-field'
import type { ElementInspectorProps } from '../element-editor'
import { ChimneyFinishSection } from './chimney-finish-section'
import { rejectionMessage, type CommitOutcome } from '../../plan/rejection-message'
import { useToolFeedback } from '../../tools/tool-feedback-context'

interface ChimneyMeasureFieldsProps {
  chimney: Chimney
  preferences: UnitPreferences
  onChange: (changes: ChimneyChanges) => CommitOutcome
}

function ChimneyMeasureFields({ chimney, preferences, onChange }: ChimneyMeasureFieldsProps) {
  return (
    <>
      <LengthField
        inputId={`chimney-width-${chimney.id}`}
        label="Width"
        valueMm={chimney.width}
        preferences={preferences}
        onCommitMm={(width) => onChange({ width })}
      />
      <LengthField
        inputId={`chimney-depth-${chimney.id}`}
        label="Depth"
        valueMm={chimney.depth}
        preferences={preferences}
        onCommitMm={(depth) => onChange({ depth })}
      />
      <AngleField
        inputId={`chimney-angle-${chimney.id}`}
        rotation={chimney.rotation}
        onCommit={(rotation) => onChange({ rotation })}
      />
      <LengthField
        inputId={`chimney-height-above-roof-${chimney.id}`}
        label="Height above roof"
        valueMm={chimney.heightAboveRoof}
        preferences={preferences}
        onCommitMm={(heightAboveRoof) => onChange({ heightAboveRoof })}
      />
    </>
  )
}

interface BaseFloorFieldProps {
  chimney: Chimney
  floors: readonly Floor[]
  onChange: (changes: ChimneyChanges) => CommitOutcome
}

function BaseFloorField({ chimney, floors, onChange }: BaseFloorFieldProps) {
  const { show } = useToolFeedback()
  const selectId = `chimney-base-floor-${chimney.id}`
  const choose = (baseFloorId: string): void => {
    if (baseFloorId === chimney.baseFloorId) return
    const refusal = rejectionMessage(onChange({ baseFloorId }))
    if (refusal !== null) show({ notice: refusal })
  }
  return (
    <Field htmlFor={selectId} label="Base floor">
      <select
        id={selectId}
        value={chimney.baseFloorId}
        onChange={(event) => choose(event.target.value)}
      >
        {floors.some((floor) => floor.id === chimney.baseFloorId) ? null : (
          <option value={chimney.baseFloorId} disabled>
            Floor not found
          </option>
        )}
        {floors.map((floor) => (
          <option key={floor.id} value={floor.id}>
            {floor.name}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function ChimneyInspector({ element, nodes, project, dispatch }: ElementInspectorProps) {
  // A stack crosses floors, so it lives on the project and needs no floor lookup.
  const chimney = project.chimneys?.find((candidate) => candidate.id === element.id)
  if (chimney === undefined) return null
  const change = (changes: ChimneyChanges) => dispatch(setChimney(chimney.id, changes))
  const hasNoRoofOver = nodes.some((node) => 'roofOver' in node && node.roofOver === false)
  return (
    <Stack gap="space-2">
      {hasNoRoofOver ? <p role="status">A chimney with no roof over it</p> : null}
      <BaseFloorField chimney={chimney} floors={project.floors} onChange={change} />
      <ChimneyMeasureFields
        chimney={chimney}
        preferences={preferencesForUnits(project.meta.units)}
        onChange={change}
      />
      <ChimneyFinishSection
        chimney={chimney}
        treatment={resolveSurfacePaint(project, { kind: 'chimney', chimneyId: chimney.id })}
        dispatch={dispatch}
      />
    </Stack>
  )
}
