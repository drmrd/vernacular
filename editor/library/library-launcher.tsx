import { useState, createElement, type ComponentType, type ReactElement } from 'react'

import { Button, Segmented, type SegmentedOption } from '../design-system'
import type { LibraryItem } from '../../core'

import { DEFAULT_FILTERS, type LibraryFilters } from './library-filter'
import { LibraryPanel } from './library-panel'
import type { LibraryFilterState } from './use-filter-state'
import { TextureShelf, type TextureShelfProps } from './texture-shelf'

import './library-launcher.css'

export type LibraryShelf = 'furniture' | 'textures'

const SHELF_OPTIONS: SegmentedOption[] = [
  { value: 'furniture', label: 'Furniture' },
  { value: 'textures', label: 'Textures' },
]

export interface TextureShelfHostProps {
  filterState: LibraryFilterState
}

/**
 * What the Textures shelf lists and applies: its props, or a component that
 * gathers them itself and so runs its hooks only while the shelf is shown.
 */
export type TextureShelfSource =
  | Omit<TextureShelfProps, 'filterState'>
  | ComponentType<TextureShelfHostProps>

export interface LibraryLauncherProps {
  onPick: (item: LibraryItem) => void
  onImport: () => void
  /** The item the next canvas click will place; the host gates it on the placing tool. */
  armed?: LibraryItem | null
  /** Whether an asset source is available to receive an imported model. */
  canImport?: boolean
  /** Bumped by the host after a successful import so the panel lists the registry again. */
  libraryRevision?: number
  /** The Textures shelf; the launcher supplies its filter state. */
  textures: TextureShelfSource
}

interface LibraryShelvesProps extends LibraryLauncherProps {
  shelf: LibraryShelf
  onShelfChange: (shelf: LibraryShelf) => void
  furnitureFilters: LibraryFilterState
  textureFilters: LibraryFilterState
}

function TexturesShelf(props: {
  source: TextureShelfSource
  filterState: LibraryFilterState
}): ReactElement {
  const { source, filterState } = props
  return typeof source === 'function' ? (
    createElement(source, { filterState })
  ) : (
    <TextureShelf {...source} filterState={filterState} />
  )
}

function LibraryShelves(props: LibraryShelvesProps): ReactElement {
  return (
    <>
      <Segmented
        label="Shelf"
        options={SHELF_OPTIONS}
        value={props.shelf}
        onSelect={(value) => props.onShelfChange(value as LibraryShelf)}
      />
      {props.shelf === 'furniture' ? (
        <LibraryPanel
          onPick={props.onPick}
          onImport={props.onImport}
          armed={props.armed ?? null}
          canImport={props.canImport ?? true}
          libraryRevision={props.libraryRevision ?? 0}
          filterState={props.furnitureFilters}
        />
      ) : (
        <TexturesShelf source={props.textures} filterState={props.textureFilters} />
      )}
    </>
  )
}

// A docked disclosure for the library. The trigger toggles a panel that stays
// open while the user clicks the canvas to place furniture, so unlike the
// underlay flyout it does not dismiss on an outside pointer-down.
export function LibraryLauncher(props: LibraryLauncherProps): ReactElement {
  const [open, setOpen] = useState(false)
  // Held here rather than in the shelves: the open panel unmounts on every close,
  // and the shelf and search terms the user chose should still be there when they
  // come back.
  const [shelf, setShelf] = useState<LibraryShelf>('furniture')
  const [furnitureFilters, setFurnitureFilters] = useState<LibraryFilters>(DEFAULT_FILTERS)
  const [textureFilters, setTextureFilters] = useState<LibraryFilters>(DEFAULT_FILTERS)
  return (
    <div className="library-launcher">
      <Button
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Library
      </Button>
      {open ? (
        <LibraryShelves
          {...props}
          shelf={shelf}
          onShelfChange={setShelf}
          furnitureFilters={{ filters: furnitureFilters, setFilters: setFurnitureFilters }}
          textureFilters={{ filters: textureFilters, setFilters: setTextureFilters }}
        />
      ) : null}
    </div>
  )
}
