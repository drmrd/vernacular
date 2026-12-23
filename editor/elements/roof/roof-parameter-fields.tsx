import { preferencesForUnits, type Roof, type RoofParameters, type UnitSystem } from '../../../core'
import { LiveLengthField } from '../../plan/length-field'
import { LivePitchField } from '../pitch-field'
import { RoofPlateHeight } from './roof-plate-height'
import { RoofProfileFields } from './roof-profile-fields'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

interface RoofParameterFieldsProps {
  roof: Roof
  units: UnitSystem
  plateHeight: number
  plateBelowWalls: boolean
  /** Changes a measure through `apply`, the live edit of the field that shows it. */
  onChange: (changes: Partial<RoofParameters>, apply: ApplyCommand) => CommitOutcome
  onUseWallHeight: () => void
}

function RoofOverhangFields({
  roof,
  units,
  onChange,
}: Pick<RoofParameterFieldsProps, 'roof' | 'units' | 'onChange'>) {
  const preferences = preferencesForUnits(units)
  return (
    <>
      <LiveLengthField
        inputId={`roof-overhang-${roof.id}`}
        label="Overhang"
        valueMm={roof.overhang}
        preferences={preferences}
        onApplyMm={(overhang, apply) => onChange({ overhang }, apply)}
      />
      <LiveLengthField
        inputId={`roof-rake-overhang-${roof.id}`}
        label="Rake overhang"
        valueMm={roof.rakeOverhang}
        preferences={preferences}
        onApplyMm={(rakeOverhang, apply) => onChange({ rakeOverhang }, apply)}
      />
    </>
  )
}

export function RoofParameterFields({
  roof,
  units,
  plateHeight,
  plateBelowWalls,
  onChange,
  onUseWallHeight,
}: RoofParameterFieldsProps) {
  return (
    <>
      <LivePitchField
        inputId={`roof-pitch-${roof.id}`}
        label="Pitch"
        pitch={roof.pitch}
        units={units}
        onApplyPitch={(pitch, apply) => onChange({ pitch }, apply)}
      />
      <RoofProfileFields
        inputIds={{
          breakHeight: `roof-break-height-${roof.id}`,
          upperPitch: `roof-upper-pitch-${roof.id}`,
        }}
        profile={roof.profile}
        units={units}
        onChangeProfile={(profile, apply) => onChange({ profile }, apply)}
      />
      <RoofOverhangFields roof={roof} units={units} onChange={onChange} />
      <RoofPlateHeight
        roof={roof}
        units={units}
        plateHeight={plateHeight}
        belowWalls={plateBelowWalls}
        onCommit={(committed, apply) => onChange({ plateHeight: committed }, apply)}
        onUseWallHeight={onUseWallHeight}
      />
    </>
  )
}
