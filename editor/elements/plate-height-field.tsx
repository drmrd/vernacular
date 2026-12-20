import type { ReactElement } from 'react'
import { preferencesForUnits, type UnitSystem } from '../../core'
import { Button } from '../design-system'
import { LengthField } from '../plan/length-field'
import type { CommitOutcome } from '../plan/rejection-message'

export interface PlateHeightFieldProps {
  inputId: string
  units: UnitSystem
  /** The height shown: the stored one, or the wall height the plate follows. */
  plateHeight: number
  /** True when no plate height is stored. */
  followsWalls: boolean
  onCommit: (plateHeight: number) => CommitOutcome
  onUseWallHeight: () => void
}

export function PlateHeightField({
  inputId,
  units,
  plateHeight,
  followsWalls,
  onCommit,
  onUseWallHeight,
}: PlateHeightFieldProps): ReactElement {
  const skipUnchangedWallHeight = (committed: number) =>
    followsWalls && committed === plateHeight ? undefined : onCommit(committed)
  return (
    <>
      <LengthField
        inputId={inputId}
        label="Plate height"
        valueMm={plateHeight}
        preferences={preferencesForUnits(units)}
        onCommitMm={skipUnchangedWallHeight}
      />
      <Button disabled={followsWalls} onClick={onUseWallHeight}>
        Use wall height
      </Button>
    </>
  )
}
