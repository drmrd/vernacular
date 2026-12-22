import { preferencesForUnits, type Roof, type RoofParameters, type UnitSystem } from '../../../core'
import { LengthField } from '../../plan/length-field'
import { PitchField } from '../pitch-field'
import { RoofPlateHeight } from './roof-plate-height'
import { RoofProfileFields } from './roof-profile-fields'
import type { CommitOutcome } from '../../plan/rejection-message'

interface RoofParameterFieldsProps {
  roof: Roof
  units: UnitSystem
  plateHeight: number
  plateBelowWalls: boolean
  onChange: (changes: Partial<RoofParameters>) => CommitOutcome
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
      <LengthField
        inputId={`roof-overhang-${roof.id}`}
        label="Overhang"
        valueMm={roof.overhang}
        preferences={preferences}
        onCommitMm={(overhang) => onChange({ overhang })}
      />
      <LengthField
        inputId={`roof-rake-overhang-${roof.id}`}
        label="Rake overhang"
        valueMm={roof.rakeOverhang}
        preferences={preferences}
        onCommitMm={(rakeOverhang) => onChange({ rakeOverhang })}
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
      <PitchField
        inputId={`roof-pitch-${roof.id}`}
        label="Pitch"
        pitch={roof.pitch}
        units={units}
        onCommitPitch={(pitch) => onChange({ pitch })}
      />
      <RoofProfileFields
        inputIds={{
          breakHeight: `roof-break-height-${roof.id}`,
          upperPitch: `roof-upper-pitch-${roof.id}`,
        }}
        profile={roof.profile}
        units={units}
        onChangeProfile={(profile) => onChange({ profile })}
      />
      <RoofOverhangFields roof={roof} units={units} onChange={onChange} />
      <RoofPlateHeight
        roof={roof}
        units={units}
        plateHeight={plateHeight}
        belowWalls={plateBelowWalls}
        onCommit={(committed) => onChange({ plateHeight: committed })}
        onUseWallHeight={onUseWallHeight}
      />
    </>
  )
}
