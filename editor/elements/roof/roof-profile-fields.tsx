import type { ReactElement } from 'react'
import {
  preferencesForUnits,
  type RoofBreak,
  type RoofProfile,
  type UnitSystem,
} from '../../../core'
import { LiveLengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'
import { LivePitchField } from '../pitch-field'

interface RoofProfileFieldsProps {
  inputIds: { breakHeight: string; upperPitch: string }
  profile: RoofProfile | undefined
  units: UnitSystem
  onChangeProfile: (profile: RoofProfile, apply: ApplyCommand) => CommitOutcome
}

// The break height and the pitch above it, from the profile of a house or porch roof, not from a
// preset.
export function RoofProfileFields({
  inputIds,
  profile,
  units,
  onChangeProfile,
}: RoofProfileFieldsProps): ReactElement | null {
  const [firstBreak] = profile?.breaks ?? []
  if (firstBreak === undefined) return null
  const changeBreak = (changes: Partial<RoofBreak>, apply: ApplyCommand): CommitOutcome =>
    onChangeProfile({ breaks: [{ ...firstBreak, ...changes }] }, apply)
  return (
    <>
      <LiveLengthField
        inputId={inputIds.breakHeight}
        label="Break height"
        valueMm={firstBreak.height}
        preferences={preferencesForUnits(units)}
        onApplyMm={(height, apply) => changeBreak({ height }, apply)}
      />
      <LivePitchField
        inputId={inputIds.upperPitch}
        label="Upper pitch"
        pitch={firstBreak.pitchAbove}
        units={units}
        acceptsLevel
        onApplyPitch={(pitchAbove, apply) => changeBreak({ pitchAbove }, apply)}
      />
    </>
  )
}
