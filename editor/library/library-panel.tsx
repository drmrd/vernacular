import { useEffect, useState, type ReactElement } from 'react'

import { formatAssetReference, type LibraryItem } from '../../core'
import { Button, EmptyState, LoadingState, Segmented, type SegmentedOption } from '../design-system'
import type { AssetService } from '../../session'
import { useAssetRegistry } from '../../bridge/react/asset-registry-context'
import { ARMED_TOOL_CONTROL_ATTRIBUTE } from '../plan/keyboard-guard'

import { EraChips, FilterStatus, SearchField, StyleChips } from './library-filter-controls'
import {
  SOURCE_LABELS,
  distinctEras,
  distinctStyles,
  furnitureItems,
  visibleLibraryItems,
  type SourceFilter,
} from './library-filter'
import { useFilterState, type LibraryFilterState } from './use-filter-state'

import '../design-system/menu-surface.css'
import './library-panel.css'

export interface LibraryPanelProps {
  onPick: (item: LibraryItem) => void
  onImport: () => void
  /**
   * The item the next canvas click will place. The host gates this on the
   * place-furniture tool being active: the panel captions it and names the key
   * that turns it, and both only hold true under that tool.
   */
  armed?: LibraryItem | null
  /** Whether an asset source is available to receive an imported model. */
  canImport?: boolean
  /** Changing this re-lists the registry, so a just-imported item appears without a reopen. */
  libraryRevision?: number
  /** Filter state held by a host that outlives the panel. Omit to let the panel hold its own. */
  filterState?: LibraryFilterState
}

// Load the registry's library items, guarding against a state update after the
// panel unmounts. A null result marks the still-loading state. Re-lists whenever
// the registry identity or the revision changes, keeping the items already shown
// on screen while the fresh listing arrives.
function useLibraryItems(registry: AssetService, revision: number): LibraryItem[] | null {
  const [items, setItems] = useState<LibraryItem[] | null>(null)
  useEffect(() => {
    let cancelled = false
    void registry.list().then((listed) => {
      if (!cancelled) {
        setItems(listed)
      }
    })
    return () => {
      cancelled = true
    }
  }, [registry, revision])
  return items
}

const EMPTY_MESSAGE = 'Your library is empty'
const LOADING_MESSAGE = 'Loading furniture...'
// The key use-furniture-keyboard binds while the place-furniture tool is active,
// named where the ghost it turns is waiting to land.
const ROTATE_KEY_NAME = 'R'
// The picker's accept filter carries the format detail, so the action names the
// outcome rather than the container.
const IMPORT_LABEL = 'Import a 3D model'

interface LibraryGridProps {
  items: LibraryItem[]
  onPick: (item: LibraryItem) => void
  armed: LibraryItem | null
}

// One pickable button per library item, keyed by its content-addressed reference.
function LibraryGrid({ items, onPick, armed }: LibraryGridProps): ReactElement {
  const armedReference = armed ? formatAssetReference(armed.reference) : null
  return (
    <ul className="library-panel__grid">
      {items.map((item, index) => (
        <li
          key={`${formatAssetReference(item.reference)}:${index}`}
          className="library-panel__cell"
        >
          <Button
            className="ds-menu-surface__row"
            onClick={() => onPick(item)}
            aria-pressed={formatAssetReference(item.reference) === armedReference}
            {...{ [ARMED_TOOL_CONTROL_ATTRIBUTE]: '' }}
          >
            <span className="library-panel__thumb" aria-hidden="true" />
            {item.name}
          </Button>
        </li>
      ))}
    </ul>
  )
}

// Built from the shared label table so the control and the named active filter
// always read the same, in the order the table declares.
const SOURCE_OPTIONS = Object.entries(SOURCE_LABELS).map(([value, label]) => ({
  value,
  label,
})) satisfies SegmentedOption[]

function SourceToggle({ filters, setFilters }: LibraryFilterState): ReactElement {
  return (
    <Segmented
      label="Source"
      options={SOURCE_OPTIONS}
      value={filters.source}
      onSelect={(value) => setFilters({ ...filters, source: value as SourceFilter })}
    />
  )
}

interface LibraryControlsProps extends LibraryFilterState {
  eras: string[]
  styles: string[]
}

// Search box, source toggle, and era and style chips that drive the visible-item filter.
function LibraryControls({ eras, styles, ...state }: LibraryControlsProps): ReactElement {
  return (
    <div className="library-panel__controls">
      <SearchField label="Search furniture" {...state} />
      <SourceToggle {...state} />
      <EraChips eras={eras} {...state} />
      <StyleChips styles={styles} {...state} />
    </div>
  )
}

interface LibraryBodyProps extends LibraryFilterState {
  items: LibraryItem[] | null
  onPick: (item: LibraryItem) => void
  armed: LibraryItem | null
}

// Pick the body to render: a loading state while listing, the empty message when
// there are no furniture items, otherwise the filter controls above the matching
// grid, with a persistently mounted status region that only speaks up when the
// filters keep everything out.
function LibraryBody(props: LibraryBodyProps): ReactElement | null {
  const { items, onPick, armed, filters, setFilters } = props
  if (items === null) {
    return <LoadingState message={LOADING_MESSAGE} />
  }
  const furniture = furnitureItems(items)
  if (furniture.length === 0) {
    return <EmptyState title={EMPTY_MESSAGE} asRegion={false} />
  }
  const visible = visibleLibraryItems(items, filters)
  const noMatches = visible.length === 0
  return (
    <>
      <LibraryControls
        filters={filters}
        eras={distinctEras(furniture)}
        styles={distinctStyles(furniture)}
        setFilters={setFilters}
      />
      {armed ? (
        <p className="library-panel__placement-hint">
          Click the canvas to place {armed.name}{' '}
          <span className="library-panel__placement-key">
            <kbd>{ROTATE_KEY_NAME}</kbd> to rotate
          </span>
        </p>
      ) : null}
      <FilterStatus filters={filters} setFilters={setFilters} noMatches={noMatches} />
      {noMatches ? null : <LibraryGrid items={visible} onPick={onPick} armed={armed} />}
    </>
  )
}

export function LibraryPanel(props: LibraryPanelProps): ReactElement {
  const { onPick, onImport, armed = null, canImport = true, libraryRevision = 0 } = props
  const registry = useAssetRegistry()
  const items = useLibraryItems(registry, libraryRevision)
  const { filters, setFilters } = useFilterState(props.filterState)
  return (
    <section className="library-panel ds-menu-surface" aria-label="Furniture library">
      <Button className="library-panel__import" onClick={onImport} disabled={!canImport}>
        {IMPORT_LABEL}
      </Button>
      <LibraryBody
        items={items}
        onPick={onPick}
        armed={armed}
        filters={filters}
        setFilters={setFilters}
      />
    </section>
  )
}
