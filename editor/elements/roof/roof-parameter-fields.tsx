import { preferencesForUnits, type Roof, type RoofParameters, type UnitSystem } from '../../../core'
import { LengthField } from '../../plan/length-field'
import { PitchField } from '../pitch-field'

interface RoofParameterFieldsProps {
  roof: Roof
  units: UnitSystem
  onChange: (changes: Partial<RoofParameters>) => void
}

export function RoofParameterFields({ roof, units, onChange }: RoofParameterFieldsProps) {
  const preferences = preferencesForUnits(units)
  return (
    <>
      <PitchField
        inputId={`roof-pitch-${roof.id}`}
        label="Pitch"
        pitch={roof.pitch}
        units={units}
        onCommitPitch={(pitch) => onChange({ pitch })}
      />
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
