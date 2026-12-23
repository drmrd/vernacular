import { useState } from 'react'
import type { Roof, RoofGutter } from '../../../core'
import { Stack } from '../../design-system'
import type { CommitOutcome } from '../../plan/rejection-message'
import { gutteredEaves, sharedGutter } from './guttered-eaves'
import { roofSideNames } from './roof-side-names'

interface RoofGutterSidesProps {
  roof: Roof
  northBearing: number | undefined
  /** The gutter that a side gets when its box is checked. */
  newGutter: RoofGutter
  onChange: (gutters: Record<string, RoofGutter | null>) => CommitOutcome
}

/** The box gutter of each eave side, one checkbox for each; open while two gutters differ. */
export function RoofGutterSides({ roof, northBearing, newGutter, onChange }: RoofGutterSidesProps) {
  const [openedByUser, setOpenedByUser] = useState(false)
  const names = roofSideNames(roof, northBearing)
  const eaves = roof.outline.filter(({ kind }) => kind === 'eave')
  const guttered = gutteredEaves(eaves)
  const guttersDiffer = guttered.length > 0 && sharedGutter(guttered) === undefined
  return (
    <details
      open={openedByUser || guttersDiffer}
      onToggle={(event) => setOpenedByUser(event.currentTarget.open)}
    >
      <summary>By side</summary>
      <Stack gap="space-1">
        {eaves.map(({ id, gutter }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={gutter !== undefined}
              onChange={() => onChange({ [id]: gutter === undefined ? newGutter : null })}
            />
            {names.get(id)}
          </label>
        ))}
      </Stack>
    </details>
  )
}
