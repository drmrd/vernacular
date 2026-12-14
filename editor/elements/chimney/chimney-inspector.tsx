import { preferencesForUnits, setChimney } from '../../../core'
import { Stack } from '../../design-system'
import { AngleField } from '../../plan/angle-field'
import { LengthField } from '../../plan/length-field'
import type { ElementInspectorProps } from '../element-editor'

export function ChimneyInspector({ element, project, dispatch }: ElementInspectorProps) {
  // A stack crosses floors, so it lives on the project and needs no floor lookup.
  const chimney = project.chimneys?.find((candidate) => candidate.id === element.id)
  if (chimney === undefined) return null
  const preferences = preferencesForUnits(project.meta.units)
  return (
    <Stack gap="space-2">
      <LengthField
        inputId={`chimney-width-${chimney.id}`}
        label="Width"
        valueMm={chimney.width}
        preferences={preferences}
        onCommitMm={(width) => dispatch(setChimney(chimney.id, { width }))}
      />
      <LengthField
        inputId={`chimney-depth-${chimney.id}`}
        label="Depth"
        valueMm={chimney.depth}
        preferences={preferences}
        onCommitMm={(depth) => dispatch(setChimney(chimney.id, { depth }))}
      />
      {/* The key remounts the angle field when an undo restores a different rotation;
          the field seeds at mount. */}
      <AngleField
        key={`${chimney.id}:${chimney.rotation}`}
        inputId={`chimney-angle-${chimney.id}`}
        rotation={chimney.rotation}
        onCommit={(rotation) => dispatch(setChimney(chimney.id, { rotation }))}
      />
      <LengthField
        inputId={`chimney-height-above-roof-${chimney.id}`}
        label="Height above roof"
        valueMm={chimney.heightAboveRoof}
        preferences={preferences}
        onCommitMm={(heightAboveRoof) => dispatch(setChimney(chimney.id, { heightAboveRoof }))}
      />
    </Stack>
  )
}
