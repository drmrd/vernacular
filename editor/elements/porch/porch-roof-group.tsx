import type { ReactElement } from 'react'
import {
  DEFAULT_PORCH_ROOF,
  porchParametersOf,
  preferencesForUnits,
  type PorchRoof,
} from '../../../core'
import { LengthField } from '../../plan/length-field'
import { PitchField } from '../pitch-field'
import { PorchPartGroup } from './porch-part-group'
import type { PorchPartProps } from './porch-part-props'

interface RoofFieldsProps extends PorchPartProps {
  roof: PorchRoof
}

function RoofFields({ porch, units, roof, onCommit }: RoofFieldsProps) {
  const commitRoof = (changes: Partial<PorchRoof>) =>
    onCommit({ ...porchParametersOf(porch), roof: { ...roof, ...changes } })
  return (
    <>
      <PitchField
        inputId={`porch-roof-pitch-${porch.id}`}
        label="Pitch"
        pitch={roof.pitch}
        units={units}
        onCommitPitch={(pitch) => commitRoof({ pitch })}
      />
      <LengthField
        inputId={`porch-roof-overhang-${porch.id}`}
        label="Overhang"
        valueMm={roof.overhang}
        preferences={preferencesForUnits(units)}
        onCommitMm={(overhang) => commitRoof({ overhang })}
      />
    </>
  )
}

export function PorchRoofGroup(props: PorchPartProps): ReactElement {
  const { porch, onPress } = props
  const { roof } = porch
  return (
    <PorchPartGroup
      porch={porch}
      part="roof"
      label="Roof"
      defaultValue={DEFAULT_PORCH_ROOF}
      onPress={onPress}
    >
      {roof !== undefined && <RoofFields {...props} roof={roof} />}
    </PorchPartGroup>
  )
}
