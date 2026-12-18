import type { ReactElement } from 'react'
import { preferencesForUnits, type UnitSystem } from '../../core'
import { Button } from '../design-system'
import { LengthField } from '../plan/length-field'

export interface PlateHeightFieldProps {
  inputId: string
  units: UnitSystem
  /** The height shown: the stored one, or the wall height the plate follows. */
  plateHeight: number
  /** True when no plate height is stored. */
  followsWalls: boolean
  onCommit: (plateHeight: number) => void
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
  const commitUnlessFollowingWalls = (committed: number) => {
    if (followsWalls && committed === plateHeight) return
    onCommit(committed)
  }
  return (
    <>
      <LengthField
        inputId={inputId}
        label="Plate height"
        valueMm={plateHeight}
        preferences={preferencesForUnits(units)}
        onCommitMm={commitUnlessFollowingWalls}
      />
      <Button disabled={followsWalls} onClick={onUseWallHeight}>
        Use wall height
      </Button>
    </>
  )
}
