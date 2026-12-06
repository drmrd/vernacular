import { useId, useRef, type ReactElement } from 'react'

import { formatAssetReference, type AssetReference, type UnitPreferences } from '../../core'
import type { TextureItem } from '../../session'
import { EmptyState, LoadingState } from '../design-system'
import { TextureSwatch } from './texture-swatch'
import type { TextureListing } from './use-texture-listing'
import { useInView } from './use-in-view'
import { useSwatchImage } from './use-swatch-image'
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

function byNameThenScope(a: TextureItem, b: TextureItem): number {
  return a.name.localeCompare(b.name) || a.reference.scope.localeCompare(b.reference.scope)
}

function isActive(item: TextureItem, activeTexture: AssetReference | null): boolean {
  return (
    activeTexture !== null &&
    formatAssetReference(item.reference) === formatAssetReference(activeTexture)
  )
}

interface ShelfCellProps extends Omit<TextureShelfProps, 'listing' | 'activeTexture'> {
  item: TextureItem
  pressed: boolean
  hintId: string
}

function ShelfCell({ item, pressed, hintId, ...rest }: ShelfCellProps): ReactElement {
  const cellRef = useRef<HTMLLIElement>(null)
  const inView = useInView(cellRef)
  const image = useSwatchImage(inView ? item : null)
  return (
    <li ref={cellRef} className="texture-shelf__cell">
      <TextureSwatch item={item} image={image} pressed={pressed} hintId={hintId} {...rest} />
    </li>
  )
}

export function TextureShelf({ listing, activeTexture, ...rest }: TextureShelfProps): ReactElement {
  const hintId = useId()
  return (
    <section className="texture-shelf" aria-label="Texture library">
      <ShelfBody listing={listing} activeTexture={activeTexture} hintId={hintId} {...rest} />
    </section>
  )
}

interface ShelfBodyProps extends Omit<TextureShelfProps, 'listing' | 'activeTexture'> {
  listing: TextureListing
  activeTexture: AssetReference | null
  hintId: string
}

function ShelfBody({ listing, activeTexture, hintId, ...rest }: ShelfBodyProps): ReactElement {
  if (listing.status === 'loading') return <LoadingState message={LOADING_MESSAGE} />
  if (listing.status === 'failed') return <EmptyState title={FAILED_MESSAGE} asRegion={false} />
  if (listing.items.length === 0) return <EmptyState title={EMPTY_MESSAGE} asRegion={false} />
  return (
    <>
      {rest.canApply ? null : (
        <p id={hintId} className="texture-shelf__hint">
          {HINT_MESSAGE}
        </p>
      )}
      <ul className="texture-shelf__grid">
        {[...listing.items].sort(byNameThenScope).map((item) => (
          <ShelfCell
            key={formatAssetReference(item.reference)}
            item={item}
            pressed={isActive(item, activeTexture)}
            hintId={hintId}
            {...rest}
          />
        ))}
      </ul>
    </>
  )
}
