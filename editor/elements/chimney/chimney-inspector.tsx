import {
  preferencesForUnits,
  setChimney,
  type Chimney,
  type ChimneyChanges,
  type UnitPreferences,
} from '../../../core'
import { Stack } from '../../design-system'
import { AngleField } from '../../plan/angle-field'
import { LengthField } from '../../plan/length-field'
import type { ElementInspectorProps } from '../element-editor'

interface ChimneyMeasureFieldsProps {
  chimney: Chimney
  preferences: UnitPreferences
  onChange: (changes: ChimneyChanges) => void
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
      {/* The key remounts the angle field when an undo restores a different rotation;
          the field seeds at mount. */}
      <AngleField
        key={`${chimney.id}:${chimney.rotation}`}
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

export function ChimneyInspector({ element, project, dispatch }: ElementInspectorProps) {
  // A stack crosses floors, so it lives on the project and needs no floor lookup.
  const chimney = project.chimneys?.find((candidate) => candidate.id === element.id)
  if (chimney === undefined) return null
  const change = (changes: ChimneyChanges) => dispatch(setChimney(chimney.id, changes))
  return (
    <Stack gap="space-2">
      <ChimneyMeasureFields
        chimney={chimney}
        preferences={preferencesForUnits(project.meta.units)}
        onChange={change}
      />
    </Stack>
  )
}
