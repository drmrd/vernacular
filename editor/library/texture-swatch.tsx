import { useId, type ReactElement } from 'react'

import type { UnitPreferences } from '../../core'
import type { TextureItem } from '../../session'
import { Button } from '../design-system'
import { tileSizeLabel } from './texture-swatch-text'
import type { SwatchImage } from './use-swatch-image'
import './texture-swatch.css'

export interface TextureSwatchProps {
  item: TextureItem
  image: SwatchImage
  units: UnitPreferences
  /** True when the active surface carries this texture. */
  pressed: boolean
  /** False when no surface is selected. */
  canApply: boolean
  /** The id of the line that says why choosing is unavailable. */
  hintId?: string
  onChoose: (item: TextureItem) => void
}

export function TextureSwatch({
  item,
  image,
  units,
  pressed,
  canApply,
  hintId,
  onChoose,
}: TextureSwatchProps): ReactElement {
  const licenseId = useId()
  const describedBy = canApply || !hintId ? licenseId : `${licenseId} ${hintId}`
  return (
    <Button
      className="ds-menu-surface__row texture-swatch"
      aria-label={`${item.name}, ${tileSizeLabel(item.tileSize, units)}`}
      aria-describedby={describedBy}
      aria-pressed={pressed}
      aria-disabled={canApply ? undefined : true}
      data-swatch-image={image.status === 'ready' ? image.from : image.status}
      onClick={() => {
        if (canApply) onChoose(item)
      }}
    >
      {image.status === 'ready' ? (
        <img className="texture-swatch__image" src={image.url} alt="" />
      ) : (
        <span className="texture-swatch__image texture-swatch__image--neutral" aria-hidden="true" />
      )}
      <span className="texture-swatch__name">{item.name}</span>
      <span className="texture-swatch__size">{tileSizeLabel(item.tileSize, units)}</span>
      <span id={licenseId} className="texture-swatch__license">
        {`${item.license} · ${item.attribution}`}
      </span>
    </Button>
  )
}
