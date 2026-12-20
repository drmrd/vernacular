import { preferencesForUnits, type Roof, type RoofParameters, type UnitSystem } from '../../../core'
import { LengthField } from '../../plan/length-field'
import { PitchField } from '../pitch-field'
import { RoofPlateHeight } from './roof-plate-height'

interface RoofParameterFieldsProps {
  roof: Roof
  units: UnitSystem
  plateHeight: number
  plateBelowWalls: boolean
  onChange: (changes: Partial<RoofParameters>) => void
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

// The break height and the pitch above it, from the profile of the roof, not from a preset.
function RoofProfileFields({
  roof,
  units,
  onChange,
}: Pick<RoofParameterFieldsProps, 'roof' | 'units' | 'onChange'>) {
  const [firstBreak, ...otherBreaks] = roof.profile?.breaks ?? []
  if (firstBreak === undefined) return null
  const change = (changes: Partial<typeof firstBreak>) =>
    onChange({ profile: { breaks: [{ ...firstBreak, ...changes }, ...otherBreaks] } })
  return (
    <>
      <LengthField
        inputId={`roof-break-height-${roof.id}`}
        label="Break height"
        valueMm={firstBreak.height}
        preferences={preferencesForUnits(units)}
        onCommitMm={(height) => change({ height })}
      />
      <PitchField
        inputId={`roof-upper-pitch-${roof.id}`}
        label="Upper pitch"
        pitch={firstBreak.pitchAbove}
        units={units}
        acceptsLevel
        onCommitPitch={(pitchAbove) => change({ pitchAbove })}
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
      <RoofProfileFields roof={roof} units={units} onChange={onChange} />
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
