import {
  assignSurfaceTreatment,
  patternFamilyFor,
  takesCladding,
  treatmentForPattern,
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
  dispatch: (command: ProjectCommand) => void
}

const PATTERN_LEGENDS = new Map<SurfaceRef['kind'], string>([
  ['floor', 'Floor pattern'],
  ['room-floor', 'Floor pattern'],
  ['roof-plane', 'Roofing'],
  ['roof-deck', 'Roofing'],
])

function legendFor(surface: SurfaceRef): string | undefined {
  return takesCladding(surface) ? 'Cladding' : PATTERN_LEGENDS.get(surface.kind)
}

type StoredPattern = Extract<SurfaceTreatment, { kind: 'pattern' }>

// The chosen entry shows the colors stored with the surface. Every other entry shows the colors
// that choosing it stores.
function swatchColors(
  pattern: SurfacePattern,
  chosen: StoredPattern | undefined,
): readonly Color[] {
  return chosen !== undefined && chosen.colors.length > 0 ? chosen.colors : pattern.colors
}

/** Pick a pattern from the family the selected surface offers (floor patterns, roofing, claddings). */
export function PatternPicker({ surface, treatment, dispatch }: PatternPickerProps) {
  const family = patternFamilyFor(surface)
  const legend = legendFor(surface)
  if (family === undefined || legend === undefined) return null
  const stored = treatment?.kind === 'pattern' ? treatment : undefined
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="pattern-picker__choices">
        {Object.values(family.entries).map((pattern) => {
          const chosen = pattern.id === stored?.patternId ? stored : undefined
          return (
            <PatternChoice
              key={pattern.id}
              pattern={pattern}
              colors={swatchColors(pattern, chosen)}
              group={`${surface.kind}-pattern`}
              checked={chosen !== undefined}
              onChoose={() =>
                dispatch(assignSurfaceTreatment(surface, treatmentForPattern(pattern)))
              }
            />
          )
        })}
      </div>
    </fieldset>
  )
}

interface PatternChoiceProps {
  pattern: SurfacePattern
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
