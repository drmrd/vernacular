import type { ReactElement } from 'react'

import { Button, EmptyState, Segmented } from '../design-system'

import { DEFAULT_FILTERS, activeFiltersDescription, nextEra, nextStyle } from './library-filter'
import type { LibraryFilterState } from './use-filter-state'

import '../design-system/field.css'
import './library-panel.css'

const NO_MATCHES_MESSAGE = 'No matches'
const CLEAR_FILTERS_LABEL = 'Clear filters'

// The era segmented control always carries a default-active option that maps to
// the unfiltered (no-era) state, so exactly one option stays selected even when
// the user has not narrowed to a specific era.
const ALL_ERAS_VALUE = '__all-eras__'
const ALL_ERAS_LABEL = 'All eras'

// The style segmented control mirrors the era control: a default-active option
// maps to the unfiltered (no-style) state, so exactly one option stays selected.
const ALL_STYLES_VALUE = '__all-styles__'
const ALL_STYLES_LABEL = 'All styles'

export interface SearchFieldProps extends LibraryFilterState {
  label: string
}

export function SearchField({ label, filters, setFilters }: SearchFieldProps): ReactElement {
  return (
    <input
      type="search"
      className="ds-field__control"
      aria-label={label}
      value={filters.query}
      onChange={(event) => setFilters({ ...filters, query: event.target.value })}
    />
  )
}

export interface EraChipsProps extends LibraryFilterState {
  eras: string[]
}

export function EraChips({ filters, eras, setFilters }: EraChipsProps): ReactElement {
  const options = [
    { value: ALL_ERAS_VALUE, label: ALL_ERAS_LABEL },
    ...eras.map((era) => ({ value: era, label: era })),
  ]
  return (
    <Segmented
      label="Era"
      options={options}
      value={filters.era ?? ALL_ERAS_VALUE}
      onSelect={(value) =>
        setFilters({
          ...filters,
          era: value === ALL_ERAS_VALUE ? null : nextEra(filters.era, value),
        })
      }
    />
  )
}

export interface StyleChipsProps extends LibraryFilterState {
  styles: string[]
}

export function StyleChips({ filters, styles, setFilters }: StyleChipsProps): ReactElement {
  const options = [
    { value: ALL_STYLES_VALUE, label: ALL_STYLES_LABEL },
    ...styles.map((style) => ({ value: style, label: style })),
  ]
  return (
    <Segmented
      label="Style"
      options={options}
      value={filters.style ?? ALL_STYLES_VALUE}
      onSelect={(value) =>
        setFilters({
          ...filters,
          style: value === ALL_STYLES_VALUE ? null : nextStyle(filters.style, value),
        })
      }
    />
  )
}

export interface FilterStatusProps extends LibraryFilterState {
  noMatches: boolean
}

// The live region assistive technology listens to for the outcome of a filter
// change. It stays mounted for the life of the loaded library and only its
// content toggles, because many browser/screen-reader pairs only announce
// *changes* to an already-mounted live region rather than one that mounts
// already containing text. When the filters (not the library) have emptied the
// grid, the message names them and offers a way out; otherwise the region is
// present but empty.
export function FilterStatus({ filters, setFilters, noMatches }: FilterStatusProps): ReactElement {
  return (
    <div className="library-panel__status" role="status" aria-live="polite">
      {noMatches ? (
        <EmptyState
          title={NO_MATCHES_MESSAGE}
          description={activeFiltersDescription(filters)}
          action={
            <Button onClick={() => setFilters(DEFAULT_FILTERS)}>{CLEAR_FILTERS_LABEL}</Button>
          }
          asRegion={false}
        />
      ) : null}
    </div>
  )
}
