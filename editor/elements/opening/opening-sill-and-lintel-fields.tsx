import type { ReactElement } from 'react'
import {
  openingStoneChoice,
  openingTakesLintel,
  preferencesForUnits,
  setOpeningSillOrLintel,
  type Opening,
  type OpeningStoneState,
  type ProjectCommand,
  type SillOrLintelPart,
  type SillOrLintelSetting,
  type StoneSize,
  type UnitSystem,
} from '../../../core'
import { Field } from '../../design-system'
import { CLADDING_FIELD_UNITS } from '../../paint/cladding-field-units'
import { LengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'

export interface OpeningSillAndLintelFieldsProps {
  floorId: string
  opening: Opening
  units: UnitSystem
  /** The sill and lintel of the opening on its outdoor face; absent when it has no such face. */
  state: OpeningStoneState | undefined
  dispatch: (command: ProjectCommand) => CommitOutcome
}

const FOLLOW_CLADDING = 'follow'

type ListEntry = typeof FOLLOW_CLADDING | SillOrLintelSetting['kind']

type SizeName = keyof StoneSize

const PART_LABELS: Record<SillOrLintelPart, string> = { sill: 'Sill', lintel: 'Lintel' }

const SIZE_LABELS: Record<SillOrLintelPart, Record<SizeName, string>> = {
  // "Sill height" is the label of the height of the opening's bottom above the floor.
  sill: { height: 'Sill thickness', projection: 'Sill projection', extension: 'Sill extension' },
  lintel: {
    height: 'Lintel height',
    projection: 'Lintel projection',
    extension: 'Lintel extension',
  },
}

const SIZE_NAMES: readonly SizeName[] = ['height', 'projection', 'extension']

type StoneSetting = Extract<SillOrLintelSetting, { kind: 'stone' }>

function withoutSize(stone: StoneSetting, size: SizeName): StoneSetting {
  const remaining = { ...stone }
  delete remaining[size]
  return remaining
}

interface PartListProps {
  selectId: string
  label: string
  shown: ListEntry
  /** What the part is while it follows the cladding. */
  followed: SillOrLintelSetting['kind']
  onChoose: (setting: SillOrLintelSetting | null) => void
}

function PartList({ selectId, label, shown, followed, onChoose }: PartListProps): ReactElement {
  function choose(entry: ListEntry): void {
    if (entry !== shown) onChoose(entry === FOLLOW_CLADDING ? null : { kind: entry })
  }
  return (
    <Field htmlFor={selectId} label={label}>
      <select
        id={selectId}
        value={shown}
        onChange={(event) => choose(event.target.value as ListEntry)}
      >
        <option value={FOLLOW_CLADDING}>{`Follow the cladding (${followed})`}</option>
        <option value="none">None</option>
        <option value="stone">Stone</option>
      </select>
    </Field>
  )
}

interface SizeFieldsProps {
  part: SillOrLintelPart
  openingId: string
  /** The sizes the stone is drawn with. */
  sizes: StoneSize
  /** The setting the opening stores, which may give only some of the sizes, or none. */
  stored: SillOrLintelSetting | undefined
  units: UnitSystem
  onStore: (setting: SillOrLintelSetting) => CommitOutcome
}

function SizeFields({ part, openingId, sizes, stored, units, onStore }: SizeFieldsProps) {
  function clear(size: SizeName): CommitOutcome {
    // A part that stores no such size keeps what it has, so it keeps following the cladding.
    if (stored?.kind === 'stone' && stored[size] !== undefined)
      return onStore(withoutSize(stored, size))
  }
  return SIZE_NAMES.map((size) => (
    <LengthField
      key={size}
      inputId={`opening-${part}-stone-${size}-${openingId}`}
      label={SIZE_LABELS[part][size]}
      valueMm={sizes[size]}
      preferences={preferencesForUnits(units)}
      startUnits={CLADDING_FIELD_UNITS}
      onCommitMm={(mm) => onStore({ ...stored, kind: 'stone', [size]: mm })}
      onClear={() => clear(size)}
    />
  ))
}

interface PartFieldsProps extends OpeningSillAndLintelFieldsProps {
  part: SillOrLintelPart
  state: OpeningStoneState
}

function PartFields({ part, floorId, opening, units, state, dispatch }: PartFieldsProps) {
  const stored = opening[part]
  const sizes = state.choice[part]
  const followed = openingStoneChoice({ type: opening.type }, state.masonry)[part]
  const store = (value: SillOrLintelSetting | null): CommitOutcome =>
    dispatch(setOpeningSillOrLintel(floorId, opening.id, { part, value }))
  return (
    <>
      <PartList
        selectId={`opening-${part}-${opening.id}`}
        label={PART_LABELS[part]}
        shown={stored?.kind ?? FOLLOW_CLADDING}
        followed={followed === undefined ? 'none' : 'stone'}
        onChoose={store}
      />
      {sizes && (
        <SizeFields
          part={part}
          openingId={opening.id}
          sizes={sizes}
          stored={stored}
          units={units}
          onStore={store}
        />
      )}
    </>
  )
}

/** The "Sill" and "Lintel" lists of an opening, and the sizes of each part that is stone. */
export function OpeningSillAndLintelFields({
  state,
  ...fields
}: OpeningSillAndLintelFieldsProps): ReactElement | null {
  if (state === undefined) return null
  return (
    <>
      <PartFields part="sill" state={state} {...fields} />
      {openingTakesLintel(fields.opening.type) && (
        <PartFields part="lintel" state={state} {...fields} />
      )}
    </>
  )
}
