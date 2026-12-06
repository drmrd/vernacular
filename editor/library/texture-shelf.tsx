import { useId, useRef, type ReactElement } from 'react'

import { formatAssetReference, type AssetReference, type UnitPreferences } from '../../core'
import type { TextureItem } from '../../session'
import type { TextureListing } from '../../bridge'
import { EmptyState, LoadingState } from '../design-system'
import { matchingItems, distinctEras, distinctStyles } from './library-filter'
import { EraChips, FilterStatus, StyleChips, type LibraryFilterState } from './library-panel'
import { useFilterState } from './use-filter-state'
import { TextureSwatch, type TextureSwatchProps } from './texture-swatch'
import { useInView } from './use-in-view'
import { useSwatchImage } from './use-swatch-image'
import '../design-system/field.css'
import './library-panel.css'
import './texture-shelf.css'

export interface TextureShelfProps {
  listing: TextureListing
  units: UnitPreferences
  activeTexture: AssetReference | null
  canApply: boolean
  onChoose: (item: TextureItem) => void
  /** Filter state held by a host that outlives the shelf. Omit to let the shelf hold its own. */
  filterState?: LibraryFilterState
}

const LOADING_MESSAGE = 'Loading textures...'
const EMPTY_MESSAGE = 'No textures in the installed packs'
const FAILED_MESSAGE = 'Textures could not be loaded'
const HINT_MESSAGE = 'Select a wall, a floor, or a ceiling to apply a texture.'

export function TextureShelf(props: TextureShelfProps): ReactElement {
  const hintId = useId()
  const filterState = useFilterState(props.filterState)
  return (
    <section className="texture-shelf library-panel" aria-label="Texture library">
      <ShelfBody {...props} filterState={filterState} hintId={hintId} />
    </section>
  )
}

interface ShelfBodyProps extends TextureShelfProps {
  filterState: LibraryFilterState
  hintId: string
}

function ShelfBody({ listing, filterState, ...rest }: ShelfBodyProps): ReactElement {
  if (listing.status === 'loading') return <LoadingState message={LOADING_MESSAGE} />
  if (listing.status === 'failed') return <EmptyState title={FAILED_MESSAGE} asRegion={false} />
  if (listing.items.length === 0) return <EmptyState title={EMPTY_MESSAGE} asRegion={false} />
  return <ShelfListing items={listing.items} filterState={filterState} {...rest} />
}

interface ShelfListingProps extends Omit<ShelfBodyProps, 'listing'> {
  items: TextureItem[]
}

function ShelfListing({
  items,
  filterState,
  units,
  activeTexture,
  canApply,
  onChoose,
  hintId,
}: ShelfListingProps): ReactElement {
  const { filters, setFilters } = filterState
  const visible = matchingItems(items, filters).sort(byNameThenScope)
  const noMatches = visible.length === 0
  return (
    <>
      <ShelfControls items={items} filterState={filterState} />
      <FilterStatus filters={filters} setFilters={setFilters} noMatches={noMatches} />
      {canApply ? null : (
        <p id={hintId} className="library-panel__empty">
          {HINT_MESSAGE}
        </p>
      )}
      <ul className="library-panel__grid">
        {visible.map((item) => (
          <ShelfCell
            key={formatAssetReference(item.reference)}
            item={item}
            units={units}
            pressed={isActive(item, activeTexture)}
            canApply={canApply}
            hintId={hintId}
            onChoose={onChoose}
          />
        ))}
      </ul>
    </>
  )
}

interface ShelfControlsProps {
  items: TextureItem[]
  filterState: LibraryFilterState
}

function ShelfControls({ items, filterState }: ShelfControlsProps): ReactElement {
  const { filters, setFilters } = filterState
  const eras = distinctEras(items)
  const styles = distinctStyles(items)
  return (
    <div className="library-panel__controls">
      <input
        type="search"
        className="ds-field__control"
        aria-label="Search textures"
        value={filters.query}
        onChange={(event) => setFilters({ ...filters, query: event.target.value })}
      />
      <EraChips filters={filters} eras={eras} styles={[]} setFilters={setFilters} />
      {styles.length === 0 ? null : (
        <StyleChips filters={filters} eras={[]} styles={styles} setFilters={setFilters} />
      )}
    </div>
  )
}

type ShelfCellProps = Omit<TextureSwatchProps, 'image' | 'hintId'> & { hintId: string }

function ShelfCell({
  item,
  units,
  pressed,
  canApply,
  hintId,
  onChoose,
}: ShelfCellProps): ReactElement {
  const cellRef = useRef<HTMLLIElement>(null)
  const inView = useInView(cellRef)
  const image = useSwatchImage(inView ? item : null)
  return (
    <li ref={cellRef} className="texture-shelf__cell">
      <TextureSwatch
        item={item}
        image={image}
        units={units}
        pressed={pressed}
        canApply={canApply}
        hintId={hintId}
        onChoose={onChoose}
      />
    </li>
  )
}

function byNameThenScope(a: TextureItem, b: TextureItem): number {
  return a.name.localeCompare(b.name) || a.reference.scope.localeCompare(b.reference.scope)
}

function isActive(item: TextureItem, activeTexture: AssetReference | null): boolean {
  return (
    activeTexture !== null &&
    formatAssetReference(item.reference) === formatAssetReference(activeTexture)
  )
}
