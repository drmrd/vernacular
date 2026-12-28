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
import { LiveAngleField } from '../../plan/angle-field'
import { LiveLengthField } from '../../plan/length-field'
import type { ElementInspectorProps } from '../element-editor'
import { ChimneyFinishSection } from './chimney-finish-section'
import { rejectionMessage } from '../../plan/rejection-message'
import { useToolFeedback } from '../../tools/tool-feedback-context'

interface ChimneyMeasureFieldsProps {
  chimney: Chimney
  preferences: UnitPreferences
}

function ChimneyMeasureFields({ chimney, preferences }: ChimneyMeasureFieldsProps) {
  return (
    <>
      <LiveLengthField
        inputId={`chimney-width-${chimney.id}`}
        label="Width"
        valueMm={chimney.width}
        preferences={preferences}
        onApplyMm={(width, apply) => apply(setChimney(chimney.id, { width }))}
      />
      <LiveLengthField
        inputId={`chimney-depth-${chimney.id}`}
        label="Depth"
        valueMm={chimney.depth}
        preferences={preferences}
        onApplyMm={(depth, apply) => apply(setChimney(chimney.id, { depth }))}
      />
      <LiveAngleField
        inputId={`chimney-angle-${chimney.id}`}
        rotation={chimney.rotation}
        onApply={(rotation, apply) => apply(setChimney(chimney.id, { rotation }))}
      />
      <LiveLengthField
        inputId={`chimney-height-above-roof-${chimney.id}`}
        label="Height above roof"
        valueMm={chimney.heightAboveRoof}
        preferences={preferences}
        onApplyMm={(heightAboveRoof, apply) => apply(setChimney(chimney.id, { heightAboveRoof }))}
      />
    </>
  )
}

interface BaseFloorFieldProps {
  chimney: Chimney
  floors: readonly Floor[]
  onChange: (changes: ChimneyChanges) => void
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
  const preferences = preferencesForUnits(project.meta.units)
  const hasNoRoofOver = nodes.some((node) => 'roofOver' in node && node.roofOver === false)
  return (
    <Stack gap="space-2">
      {hasNoRoofOver ? <p role="status">A chimney with no roof over it</p> : null}
      <BaseFloorField chimney={chimney} floors={project.floors} onChange={change} />
      <ChimneyMeasureFields chimney={chimney} preferences={preferences} />
      <ChimneyFinishSection
        chimney={chimney}
        treatment={resolveSurfacePaint(project, { kind: 'chimney', chimneyId: chimney.id })}
        preferences={preferences}
        dispatch={dispatch}
      />
    </Stack>
  )
}
