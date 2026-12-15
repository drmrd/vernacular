import { preferencesForUnits, setRoofParameters, type Roof, type UnitSystem } from '../../../core'
import { LengthField } from '../../plan/length-field'
import type { ElementInspectorProps } from '../element-editor'
import { PitchField } from '../pitch-field'
import { roofParametersOf } from './roof-parameters-of'

interface RoofParameterFieldsProps {
  floorId: string
  roof: Roof
  units: UnitSystem
  dispatch: ElementInspectorProps['dispatch']
}

export function RoofParameterFields({ floorId, roof, units, dispatch }: RoofParameterFieldsProps) {
  const preferences = preferencesForUnits(units)
  const change = (changes: Partial<Pick<Roof, 'pitch' | 'overhang' | 'rakeOverhang'>>) =>
    dispatch(setRoofParameters(floorId, roof.id, { ...roofParametersOf(roof), ...changes }))
  return (
    <>
      <PitchField
        key={roof.id}
        inputId={`roof-pitch-${roof.id}`}
        label="Pitch"
        pitch={roof.pitch}
        units={units}
        onCommitPitch={(pitch) => change({ pitch })}
      />
      <LengthField
        inputId={`roof-overhang-${roof.id}`}
        label="Overhang"
        valueMm={roof.overhang}
        preferences={preferences}
        onCommitMm={(overhang) => change({ overhang })}
      />
      <LengthField
        inputId={`roof-rake-overhang-${roof.id}`}
        label="Rake overhang"
        valueMm={roof.rakeOverhang}
        preferences={preferences}
        onCommitMm={(rakeOverhang) => change({ rakeOverhang })}
      />
    </>
  )
}
