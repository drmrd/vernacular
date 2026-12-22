import type { ReactElement } from 'react'
import {
  preferencesForUnits,
  type RoofBreak,
  type RoofProfile,
  type UnitSystem,
} from '../../../core'
import { LengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import { PitchField } from '../pitch-field'

interface RoofProfileFieldsProps {
  inputIds: { breakHeight: string; upperPitch: string }
  profile: RoofProfile | undefined
  units: UnitSystem
  onChangeProfile: (profile: RoofProfile) => CommitOutcome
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
  const changeBreak = (changes: Partial<RoofBreak>): CommitOutcome =>
    onChangeProfile({ breaks: [{ ...firstBreak, ...changes }] })
  return (
    <>
      <LengthField
        inputId={inputIds.breakHeight}
        label="Break height"
        valueMm={firstBreak.height}
        preferences={preferencesForUnits(units)}
        onCommitMm={(height) => changeBreak({ height })}
      />
      <PitchField
        inputId={inputIds.upperPitch}
        label="Upper pitch"
        pitch={firstBreak.pitchAbove}
        units={units}
        acceptsLevel
        onCommitPitch={(pitchAbove) => changeBreak({ pitchAbove })}
      />
    </>
  )
}
