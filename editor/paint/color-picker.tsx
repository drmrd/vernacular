import { useState } from 'react'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  builtinPalettes,
  patternInColor,
  readableTextColor,
  surfaceTintHex,
  tiledImageTreatment,
  type Color,
  type ProjectCommand,
  type NamedColor,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { SectionLabel, Stack } from '../design-system'
import { searchColorNames } from './color-name-search'
import './color-picker.css'

export interface ColorPickerProps {
  surface: SurfaceRef
  finishId: string
  /** The surface's current treatment. A new color keeps an image or a pattern. */
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

type ColorChoiceTarget = Pick<ColorPickerProps, 'surface' | 'finishId' | 'treatment'>

function colorChoiceCommand({ surface, finishId, treatment }: ColorChoiceTarget, color: Color) {
  if (treatment?.kind === 'tiled-image') {
    const { texture, rotation } = treatment
    return assignSurfaceTreatment(surface, tiledImageTreatment(texture, { tint: color, rotation }))
  }
  if (treatment?.kind === 'pattern') {
    return assignSurfaceTreatment(surface, patternInColor(treatment, color))
  }
  return assignSurfacePaint(surface, color, finishId)
}

/** The hex of the color that a click on a chip sets, or undefined for a surface with no finish. */
function chosenHexOf(treatment: SurfaceTreatment | undefined): string | undefined {
  return treatment === undefined ? undefined : surfaceTintHex(treatment)
}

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

export function ColorPicker({ surface, finishId, treatment, recent, dispatch }: ColorPickerProps) {
  const [query, setQuery] = useState('')
  const matches = searchColorNames(query, paletteColors())
  const recentColors = recent.map((color) => ({ name: color.originalSpec ?? color.srgbHex, color }))
  const chosenHex = chosenHexOf(treatment)

  function choose(color: Color) {
    if (color.srgbHex === chosenHex) return
    dispatch(colorChoiceCommand({ surface, finishId, treatment }, color))
  }

  return (
    <Stack>
      <label>
        Search colors
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <ColorChipRow colors={matches} chosenHex={chosenHex} onChoose={choose} />
      {recent.length > 0 && <SectionLabel>Recent colors</SectionLabel>}
      <ColorChipRow colors={recentColors} chosenHex={chosenHex} onChoose={choose} />
    </Stack>
  )
}
