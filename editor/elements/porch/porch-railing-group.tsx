import type { ReactElement } from 'react'
import { DEFAULT_PORCH_RAILING, porchParametersOf, preferencesForUnits } from '../../../core'
import { LiveLengthField } from '../../plan/length-field'
import { PorchPartGroup } from './porch-part-group'
import type { PorchPartProps } from './porch-part-props'

export function PorchRailingGroup({
  porch,
  units,
  onCommit,
  onPress,
}: PorchPartProps): ReactElement {
  const { railing } = porch
  return (
    <PorchPartGroup
      porch={porch}
      part="railing"
      label="Railing"
      defaultValue={DEFAULT_PORCH_RAILING}
      onPress={onPress}
    >
      {railing !== undefined && (
        <LiveLengthField
          inputId={`porch-railing-height-${porch.id}`}
          label="Railing height"
          valueMm={railing.height}
          preferences={preferencesForUnits(units)}
          onApplyMm={(height, apply) =>
            onCommit({ ...porchParametersOf(porch), railing: { ...railing, height } }, apply)
          }
        />
      )}
    </PorchPartGroup>
  )
}
