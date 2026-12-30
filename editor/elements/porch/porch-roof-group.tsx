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
import { PorchGutterGroup, type PorchGutterGroupProps } from './porch-gutter-group'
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
  /** A press on a gutter control, or a gutter size sent through `apply`, the live edit of its field. */
  onChangeGutters: PorchGutterGroupProps['onChange']
}

interface RoofMeasuresProps extends Pick<PorchPartProps, 'porch' | 'units' | 'onCommit'> {
  roof: PorchRoof
}

/** The input ids of the Break height and Upper pitch fields of the porch roof. */
function profileFieldIds(porchId: string) {
  return {
    breakHeight: `porch-roof-break-height-${porchId}`,
    upperPitch: `porch-roof-upper-pitch-${porchId}`,
  }
}

/** The fields of the roof that take a measure: Pitch, the profile, and Overhang. */
function RoofMeasures({ porch, units, roof, onCommit }: RoofMeasuresProps) {
  const commitRoof = (changes: Partial<PorchRoof>, apply: ApplyCommand) =>
    onCommit({ ...porchParametersOf(porch), roof: { ...roof, ...changes } }, apply)
  return (
    <>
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
  const { porch, units, northBearing, period, onPress } = props
  const { roof } = porch
  return (
    <PorchPartGroup
      porch={porch}
      part="roof"
      label="Roof"
      defaultValue={DEFAULT_PORCH_ROOF}
      onPress={onPress}
    >
      {roof !== undefined && (
        <>
          <PorchRoofForm porch={porch} period={period} onPressForm={props.onPressForm} />
          <PorchRoofSides
            porch={porch}
            northBearing={northBearing}
            onPressOutline={props.onPressOutline}
          />
          <RoofMeasures porch={porch} units={units} roof={roof} onCommit={props.onCommit} />
          <PorchGutterGroup
            porch={porch}
            units={units}
            northBearing={northBearing}
            period={period}
            onChange={props.onChangeGutters}
          />
        </>
      )}
    </PorchPartGroup>
  )
}
