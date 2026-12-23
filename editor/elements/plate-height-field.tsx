import type { ReactElement } from 'react'
import { preferencesForUnits, type UnitSystem } from '../../core'
import { Button } from '../design-system'
import { LengthField } from '../plan/length-field'
import type { CommitOutcome } from '../plan/rejection-message'
import { useLiveEdit, type ApplyCommand } from '../plan/use-live-edit'
import type { LiveEntryEdit } from '../plan/use-live-entry'

export interface PlateHeightFieldProps {
  inputId: string
  units: UnitSystem
  /** The height shown: the stored one, or the wall height the plate follows. */
  plateHeight: number
  /** True when no plate height is stored. */
  followsWalls: boolean
  onCommit: (plateHeight: number) => CommitOutcome
  onUseWallHeight: () => void
  /** Applies the height through `onCommit` while it is typed, as one edit that this ends. */
  liveEdit?: LiveEntryEdit | undefined
}

export function PlateHeightField({
  inputId,
  units,
  plateHeight,
  followsWalls,
  onCommit,
  onUseWallHeight,
  liveEdit,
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
        liveEdit={liveEdit}
      />
      <Button disabled={followsWalls} onClick={onUseWallHeight}>
        Use wall height
      </Button>
    </>
  )
}

export type LivePlateHeightFieldProps = Omit<PlateHeightFieldProps, 'onCommit' | 'liveEdit'> & {
  /** Sends the command for a height through `apply`, as the content of this field's own edit. */
  onApply: (plateHeight: number, apply: ApplyCommand) => CommitOutcome
}

/** A plate height field that holds its own live edit, so the roof follows the height as it is typed. */
export function LivePlateHeightField({
  onApply,
  ...field
}: LivePlateHeightFieldProps): ReactElement {
  const liveEdit = useLiveEdit()
  return (
    <PlateHeightField
      {...field}
      liveEdit={liveEdit}
      onCommit={(plateHeight) => onApply(plateHeight, liveEdit.apply)}
    />
  )
}
