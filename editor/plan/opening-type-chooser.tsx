import { type ReactElement } from 'react'
import { builtinElementTypes, getEntry, type ElementType } from '../../core'
import { UnknownOption } from '../design-system'
import { useOpeningTool } from './opening-tool-context'
import { groupedOpeningTypes, openingTypeLabel } from './opening-type-options'

const OPENING_TYPE_SELECT_ID = 'opening-type'

interface OpeningOptionGroupProps {
  label: string
  types: readonly ElementType[]
}

export function OpeningOptionGroup({ label, types }: OpeningOptionGroupProps): ReactElement | null {
  if (types.length === 0) {
    return null
  }
  return (
    <optgroup label={label}>
      {types.map((type) => (
        <option key={type.id} value={type.id}>
          {openingTypeLabel(type)}
        </option>
      ))}
    </optgroup>
  )
}

interface StoredOpeningTypeOptionProps {
  type: string
  listed: readonly ElementType[]
}

/** The option for a stored opening type that the list leaves out, with its name when the registry holds it. */
export function StoredOpeningTypeOption({
  type,
  listed,
}: StoredOpeningTypeOptionProps): ReactElement {
  const entry = getEntry(builtinElementTypes, type)
  return (
    <UnknownOption
      value={type}
      known={listed.some(({ id }) => id === type)}
      label={entry && openingTypeLabel(entry)}
    />
  )
}

/**
 * Picks the element type the place-opening tool places next. Lists every
 * opening-category entry, grouped into doors, windows, and passages, bound to
 * the shared opening-tool context. Rendered while the place-opening tool is
 * active.
 */
export function OpeningTypeChooser(): ReactElement {
  const { placementType, setPlacementType } = useOpeningTool()
  const { doors, windows, passages } = groupedOpeningTypes()
  return (
    <div>
      <label htmlFor={OPENING_TYPE_SELECT_ID}>Opening type</label>
      <select
        id={OPENING_TYPE_SELECT_ID}
        value={placementType}
        onChange={(event) => setPlacementType(event.target.value)}
      >
        <OpeningOptionGroup label="Doors" types={doors} />
        <OpeningOptionGroup label="Windows" types={windows} />
        <OpeningOptionGroup label="Passages" types={passages} />
      </select>
    </div>
  )
}
