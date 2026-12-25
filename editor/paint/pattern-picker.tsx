import {
  assignSurfaceTreatment,
  patternFamilyFor,
  treatmentForPattern,
  type ProjectCommand,
  type SurfacePattern,
  type SurfaceRef,
} from '../../core'
import { PatternSwatch } from './pattern-swatch'
import './pattern-picker.css'

export interface PatternPickerProps {
  surface: SurfaceRef
  /** The currently assigned pattern id, or undefined when the surface carries no pattern. */
  patternId: string | undefined
  dispatch: (command: ProjectCommand) => void
}

const PATTERN_LEGENDS = new Map<SurfaceRef['kind'], string>([
  ['floor', 'Floor pattern'],
  ['roof-plane', 'Roofing'],
  ['roof-deck', 'Roofing'],
])

/** Pick a pattern from the family the selected surface kind offers (floor patterns, roofing). */
export function PatternPicker({ surface, patternId, dispatch }: PatternPickerProps) {
  const family = patternFamilyFor(surface.kind)
  const legend = PATTERN_LEGENDS.get(surface.kind)
  if (family === undefined || legend === undefined) return null
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="pattern-picker__choices">
        {Object.values(family.entries).map((pattern) => (
          <PatternChoice
            key={pattern.id}
            pattern={pattern}
            group={`${surface.kind}-pattern`}
            checked={pattern.id === patternId}
            onChoose={() => dispatch(assignSurfaceTreatment(surface, treatmentForPattern(pattern)))}
          />
        ))}
      </div>
    </fieldset>
  )
}

interface PatternChoiceProps {
  pattern: SurfacePattern
  /** The name the radio buttons of one picker share. */
  group: string
  checked: boolean
  onChoose: () => void
}

function PatternChoice({ pattern, group, checked, onChoose }: PatternChoiceProps) {
  return (
    <label className="pattern-picker__choice">
      <PatternSwatch motif={pattern.motif} colors={pattern.colors} />
      <input type="radio" name={group} value={pattern.id} checked={checked} onChange={onChoose} />
      {pattern.name}
    </label>
  )
}
