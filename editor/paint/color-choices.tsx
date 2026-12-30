import { useState } from 'react'
import { builtinPalettes, readableTextColor, type Color, type NamedColor } from '../../core'
import { SectionLabel, Stack } from '../design-system'
import { searchColorNames } from './color-name-search'
import './color-picker.css'

function paletteColors(): NamedColor[] {
  return Object.values(builtinPalettes.entries).flatMap((palette) => palette.colors)
}

// Candidate label colors for a swatch chip: the readable-text helper picks
// whichever reads better on the chip's variable fill.
const SWATCH_LABEL_LIGHT = '#fbf7ef' // vellum-50
const SWATCH_LABEL_DARK = '#2f2615' // umber-900

interface ColorChipProps {
  label: string
  srgbHex: string
  chosen: boolean
  onSelect: () => void
}

function ColorChip({ label, srgbHex, chosen, onSelect }: ColorChipProps) {
  const labelColor = readableTextColor(srgbHex, {
    light: SWATCH_LABEL_LIGHT,
    dark: SWATCH_LABEL_DARK,
  })
  return (
    <button
      type="button"
      className="color-chip"
      aria-label={label}
      aria-pressed={chosen}
      style={{ background: srgbHex, color: labelColor }}
      onClick={onSelect}
    >
      {label}
    </button>
  )
}

interface ColorChipRowProps {
  colors: readonly NamedColor[]
  chosenHex: string | undefined
  onChoose: (color: Color) => void
}

function ColorChipRow({ colors, chosenHex, onChoose }: ColorChipRowProps) {
  if (colors.length === 0) return null
  return (
    <Stack direction="horizontal" wrap>
      {colors.map(({ name, color }) => (
        <ColorChip
          key={`${name} ${color.srgbHex}`}
          label={name}
          srgbHex={color.srgbHex}
          chosen={color.srgbHex === chosenHex}
          onSelect={() => onChoose(color)}
        />
      ))}
    </Stack>
  )
}

export interface ColorChoicesProps {
  searchLabel: string
  /** The hex of the color in use, whose chip shows as pressed. */
  chosenHex: string | undefined
  recent: Color[]
  /** Called for another color than the one in use. */
  onChoose: (color: Color) => void
}

/** A search over the palette colors, with the matches and the recent colors as chips. */
export function ColorChoices({ searchLabel, chosenHex, recent, onChoose }: ColorChoicesProps) {
  const [query, setQuery] = useState('')
  const matches = searchColorNames(query, paletteColors())
  const recentColors = recent.map((color) => ({ name: color.originalSpec ?? color.srgbHex, color }))

  function choose(color: Color) {
    if (color.srgbHex !== chosenHex) onChoose(color)
  }

  return (
    <Stack>
      <label>
        {searchLabel}
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <ColorChipRow colors={matches} chosenHex={chosenHex} onChoose={choose} />
      {recent.length > 0 && <SectionLabel>Recent colors</SectionLabel>}
      <ColorChipRow colors={recentColors} chosenHex={chosenHex} onChoose={choose} />
    </Stack>
  )
}
