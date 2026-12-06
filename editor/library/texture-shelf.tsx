import { useId, useRef, type ReactElement } from 'react'

import { formatAssetReference, type AssetReference, type UnitPreferences } from '../../core'
import type { TextureItem } from '../../session'
import type { TextureListing } from '../../bridge'
import { EmptyState, LoadingState } from '../design-system'
import { TextureSwatch, type TextureSwatchProps } from './texture-swatch'
import { useInView } from './use-in-view'
import { useSwatchImage } from './use-swatch-image'
import './library-panel.css'
import './texture-shelf.css'

export interface TextureShelfProps {
  listing: TextureListing
  units: UnitPreferences
  activeTexture: AssetReference | null
  canApply: boolean
  onChoose: (item: TextureItem) => void
}

const LOADING_MESSAGE = 'Loading textures...'
const EMPTY_MESSAGE = 'No textures in the installed packs'
const FAILED_MESSAGE = 'Textures could not be loaded'
const HINT_MESSAGE = 'Select a wall, a floor, or a ceiling to apply a texture.'

export function TextureShelf(props: TextureShelfProps): ReactElement {
  const hintId = useId()
  return (
    <section className="texture-shelf library-panel" aria-label="Texture library">
      <ShelfBody {...props} hintId={hintId} />
    </section>
  )
}

interface ShelfBodyProps extends TextureShelfProps {
  hintId: string
}

function ShelfBody({
  listing,
  units,
  activeTexture,
  canApply,
  onChoose,
  hintId,
}: ShelfBodyProps): ReactElement {
  if (listing.status === 'loading') return <LoadingState message={LOADING_MESSAGE} />
  if (listing.status === 'failed') return <EmptyState title={FAILED_MESSAGE} asRegion={false} />
  if (listing.items.length === 0) return <EmptyState title={EMPTY_MESSAGE} asRegion={false} />
  return (
    <>
      {canApply ? null : (
        <p id={hintId} className="library-panel__empty">
          {HINT_MESSAGE}
        </p>
      )}
      <ul className="library-panel__grid">
        {[...listing.items].sort(byNameThenScope).map((item) => (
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
