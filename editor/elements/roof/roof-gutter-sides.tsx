import { useState } from 'react'
import { sameRoofGutter, type RoofEdge, type RoofGutter, type UnitSystem } from '../../../core'
import { Stack } from '../../design-system'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'
import { matchedToOthers, sharedGutter, type GutteredEave } from './guttered-eaves'
import { GutterFields } from './roof-gutter-fields'

interface GutterSideProps {
  ownerId: string
  eave: RoofEdge
  name: string
  units: UnitSystem
  newGutter: RoofGutter
  /** The other eaves with a gutter. */
  others: readonly GutteredEave[]
  onChange: (gutter: RoofGutter | null, apply?: ApplyCommand) => CommitOutcome
}

function GutterSide(props: GutterSideProps) {
  const { ownerId, eave, name, units, newGutter, others, onChange } = props
  const { id, gutter } = eave
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={gutter !== undefined}
          onChange={() => onChange(gutter === undefined ? newGutter : null)}
        />
        {name}
      </label>
      {gutter === undefined ? null : (
        <GutterFields
          idSuffix={`${ownerId}-${id}`}
          labels={{
            width: `${name} gutter width`,
            depth: `${name} gutter depth`,
            liner: `${name} liner`,
          }}
          gutter={gutter}
          units={units}
          onChange={(changes, apply) => {
            const changed = { ...gutter, ...matchedToOthers(changes, others, units) }
            return sameRoofGutter(changed, gutter) ? undefined : onChange(changed, apply)
          }}
        />
      )}
    </>
  )
}

interface RoofGutterSidesProps {
  /** The id of the roof or of the porch. Each field id ends with it and the id of the side. */
  ownerId: string
  eaves: readonly RoofEdge[]
  /** The name of each side by its id. */
  names: ReadonlyMap<string, string>
  /** Those of the eaves with a gutter. */
  guttered: readonly GutteredEave[]
  units: UnitSystem
  /** The gutter that a side gets when its box is checked. */
  newGutter: RoofGutter
  onChange: (gutters: Record<string, RoofGutter | null>, apply?: ApplyCommand) => CommitOutcome
}

/**
 * The box gutter of each eave side: a checkbox, and the fields of a checked side. Open while two
 * gutters differ.
 */
export function RoofGutterSides({
  ownerId,
  eaves,
  names,
  guttered,
  units,
  newGutter,
  onChange,
}: RoofGutterSidesProps) {
  const [openedByUser, setOpenedByUser] = useState(false)
  const guttersDiffer = guttered.length > 0 && sharedGutter(guttered) === undefined
  return (
    <details
      open={openedByUser || guttersDiffer}
      onToggle={(event) => setOpenedByUser(event.currentTarget.open)}
    >
      <summary>By side</summary>
      <Stack gap="space-1">
        {eaves.map((eave) => (
          <GutterSide
            key={eave.id}
            ownerId={ownerId}
            eave={eave}
            name={names.get(eave.id) ?? ''}
            units={units}
            newGutter={newGutter}
            others={guttered.filter(({ id }) => id !== eave.id)}
            onChange={(gutter, apply) => onChange({ [eave.id]: gutter }, apply)}
          />
        ))}
      </Stack>
    </details>
  )
}
