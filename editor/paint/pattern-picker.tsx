import { useMemo } from 'react'
import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  patternFamilyFor,
  surfaceTint,
  takesCladding,
  treatmentInPattern,
  type Color,
  type ProjectCommand,
  type SurfacePattern,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PatternSwatch } from './pattern-swatch'
import './pattern-picker.css'

export interface PatternPickerProps {
  surface: SurfaceRef
  /** The finish the surface shows now. */
  treatment: SurfaceTreatment | undefined
  /** Whether the surface shows several finishes, so that no choice is the present one. */
  showsSeveral?: boolean
  dispatch: (command: ProjectCommand) => void
}

const PATTERN_LEGENDS = new Map<SurfaceRef['kind'], string>([
  ['floor', 'Floor pattern'],
  ['room-floor', 'Floor pattern'],
  ['porch-floor', 'Deck pattern'],
  ['roof-plane', 'Roofing'],
  ['roof-deck', 'Roofing'],
  ['porch-roof', 'Roofing'],
  ['porch-roof-deck', 'Roofing'],
  ['chimney', 'Masonry'],
  ['room-walls', 'Wall covering'],
  ['story-walls', 'Wall covering'],
  ['finish-region', 'Wall covering'],
  ['wall-face', 'Wall covering'],
  ['gable-wall', 'Wall covering'],
])

function legendFor(surface: SurfaceRef): string | undefined {
  return takesCladding(surface) ? 'Cladding' : PATTERN_LEGENDS.get(surface.kind)
}

type Choice = Pick<SurfacePattern, 'id' | 'name' | 'motif'>

const PLAIN_COLOR: Choice = { id: 'plain-color', name: 'Plain color', motif: { kind: 'plain' } }

// The chosen entry shows the colors stored with the surface. Every other entry shows the colors
// that choosing it stores. A finish that holds no colors is drawn in those of its pattern.
function swatchColors(pattern: SurfacePattern, finish: SurfaceTreatment): readonly Color[] {
  return finish.kind === 'pattern' && finish.colors.length > 0 ? finish.colors : pattern.colors
}

/** Pick a plain color or a pattern from the family of the surface (floor patterns, roofing, claddings, masonry, wall coverings). */
export function PatternPicker({
  surface,
  treatment,
  showsSeveral = false,
  dispatch,
}: PatternPickerProps) {
  const family = patternFamilyFor(surface)
  const legend = legendFor(surface)
  if (family === undefined || legend === undefined) return null
  const stored = treatment?.kind === 'pattern' ? treatment : undefined
  const group = `${surface.kind}-pattern`
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="pattern-picker__choices">
        <PlainColorChoice
          color={surfaceTint(treatment)}
          group={group}
          checked={!showsSeveral && (treatment === undefined || treatment.kind === 'solid')}
          onChoose={(color) => dispatch(assignSurfacePaint(surface, color))}
        />
        {Object.values(family.entries).map((pattern) => {
          const chosen = pattern.id === stored?.patternId ? stored : undefined
          const offered = treatmentInPattern(pattern, treatment)
          return (
            <PatternChoice
              key={pattern.id}
              pattern={pattern}
              colors={swatchColors(pattern, chosen ?? offered)}
              group={group}
              checked={chosen !== undefined}
              onChoose={() => dispatch(assignSurfaceTreatment(surface, offered))}
            />
          )
        })}
      </div>
    </fieldset>
  )
}

interface PlainColorChoiceProps {
  /** The color that choosing it stores. */
  color: Color
  group: string
  checked: boolean
  onChoose: (color: Color) => void
}

function PlainColorChoice({ color, group, checked, onChoose }: PlainColorChoiceProps) {
  // The swatch paints again for each new array.
  const colors = useMemo(() => [color], [color])
  return (
    <PatternChoice
      pattern={PLAIN_COLOR}
      colors={colors}
      group={group}
      checked={checked}
      onChoose={() => onChoose(color)}
    />
  )
}

interface PatternChoiceProps {
  pattern: Choice
  /** The colors the swatch is drawn in. */
  colors: readonly Color[]
  /** The name the radio buttons of one picker share. */
  group: string
  checked: boolean
  onChoose: () => void
}

function PatternChoice({ pattern, colors, group, checked, onChoose }: PatternChoiceProps) {
  return (
    <label className="pattern-picker__choice">
      <PatternSwatch motif={pattern.motif} colors={colors} />
      <input type="radio" name={group} value={pattern.id} checked={checked} onChange={onChoose} />
      {pattern.name}
    </label>
  )
}
