import type { ReactElement } from 'react'
import { preferencesForUnits, type PorchRoof, type RoofBreak, type UnitSystem } from '../../../core'
import { LengthField } from '../../plan/length-field'
import { PitchField } from '../pitch-field'

interface PorchRoofProfileFieldsProps {
  porchId: string
  roof: PorchRoof
  units: UnitSystem
  onCommitRoof: (changes: Partial<PorchRoof>) => void
}

// The break height of a mansard porch and the pitch above it, from the profile of its roof, not
// from a preset.
export function PorchRoofProfileFields({
  porchId,
  roof,
  units,
  onCommitRoof,
}: PorchRoofProfileFieldsProps): ReactElement | null {
  const [firstBreak] = roof.profile?.breaks ?? []
  if (firstBreak === undefined) return null
  const commitBreak = (changes: Partial<RoofBreak>) =>
    onCommitRoof({ profile: { breaks: [{ ...firstBreak, ...changes }] } })
  return (
    <>
      <LengthField
        inputId={`porch-roof-break-height-${porchId}`}
        label="Break height"
        valueMm={firstBreak.height}
        preferences={preferencesForUnits(units)}
        onCommitMm={(height) => commitBreak({ height })}
      />
      <PitchField
        inputId={`porch-roof-upper-pitch-${porchId}`}
        label="Upper pitch"
        pitch={firstBreak.pitchAbove}
        units={units}
        acceptsLevel
        onCommitPitch={(pitchAbove) => commitBreak({ pitchAbove })}
      />
    </>
  )
}
