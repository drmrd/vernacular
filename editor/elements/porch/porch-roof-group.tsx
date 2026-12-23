import type { ReactElement } from 'react'
import {
  DEFAULT_PORCH_ROOF,
  porchParametersOf,
  preferencesForUnits,
  type PeriodId,
  type PorchEdge,
  type PorchRoof,
  type PorchRoofFormChange,
} from '../../../core'
import { LiveLengthField } from '../../plan/length-field'
import type { ApplyCommand } from '../../plan/use-live-edit'
import { LivePitchField } from '../pitch-field'
import { RoofProfileFields } from '../roof/roof-profile-fields'
import { PorchPartGroup } from './porch-part-group'
import type { PorchPartProps } from './porch-part-props'
import { PorchRoofForm } from './porch-roof-form'
import { PorchRoofSides } from './porch-roof-sides'

interface PorchRoofGroupProps extends PorchPartProps {
  northBearing?: number | undefined
  period: PeriodId
  /** A press on a roof form. A refused press shows the rule's sentence. */
  onPressForm: (change: PorchRoofFormChange) => void
  /** A press that changes the roof edge kinds. A refused press shows the rule's sentence. */
  onPressOutline: (outline: PorchEdge[]) => void
}

interface RoofFieldsProps extends PorchRoofGroupProps {
  roof: PorchRoof
}

/** The input ids of the Break height and Upper pitch fields of the porch roof. */
function profileFieldIds(porchId: string) {
  return {
    breakHeight: `porch-roof-break-height-${porchId}`,
    upperPitch: `porch-roof-upper-pitch-${porchId}`,
  }
}

function RoofFields({
  porch,
  units,
  northBearing,
  period,
  roof,
  onCommit,
  onPressOutline,
  onPressForm,
}: RoofFieldsProps) {
  const commitRoof = (changes: Partial<PorchRoof>, apply: ApplyCommand) =>
    onCommit({ ...porchParametersOf(porch), roof: { ...roof, ...changes } }, apply)
  return (
    <>
      <PorchRoofForm porch={porch} period={period} onPressForm={onPressForm} />
      <PorchRoofSides porch={porch} northBearing={northBearing} onPressOutline={onPressOutline} />
      <LivePitchField
        inputId={`porch-roof-pitch-${porch.id}`}
        label="Pitch"
        pitch={roof.pitch}
        units={units}
        onApplyPitch={(pitch, apply) => commitRoof({ pitch }, apply)}
      />
      <RoofProfileFields
        inputIds={profileFieldIds(porch.id)}
        profile={roof.profile}
        units={units}
        onChangeProfile={(profile, apply) => commitRoof({ profile }, apply)}
      />
      <LiveLengthField
        inputId={`porch-roof-overhang-${porch.id}`}
        label="Overhang"
        valueMm={roof.overhang}
        preferences={preferencesForUnits(units)}
        onApplyMm={(overhang, apply) => commitRoof({ overhang }, apply)}
      />
    </>
  )
}

export function PorchRoofGroup(props: PorchRoofGroupProps): ReactElement {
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
