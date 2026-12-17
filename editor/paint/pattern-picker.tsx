import {
  assignSurfaceTreatment,
  motifUnitSize,
  patternFamilyFor,
  patternTreatment,
  type Command,
  type SurfaceRef,
} from '../../core'

export interface PatternPickerProps {
  surface: SurfaceRef
  /** The currently assigned pattern id, or undefined when the surface carries no pattern. */
  patternId: string | undefined
  dispatch: (command: Command) => void
}

const PATTERN_LEGENDS = new Map<SurfaceRef['kind'], string>([
  ['floor', 'Floor pattern'],
  ['roof-plane', 'Roofing'],
])

/** Pick a pattern from the family the selected surface kind offers (floor patterns, roofing). */
export function PatternPicker({ surface, patternId, dispatch }: PatternPickerProps) {
  const family = patternFamilyFor(surface.kind)
  const legend = PATTERN_LEGENDS.get(surface.kind)
  if (family === undefined || legend === undefined) return null
  return (
    <fieldset>
      <legend>{legend}</legend>
      {Object.values(family.entries).map((pattern) => (
        <label key={pattern.id}>
          <input
            type="radio"
            name={`${surface.kind}-pattern`}
            value={pattern.id}
            checked={pattern.id === patternId}
            onChange={() =>
              dispatch(
                assignSurfaceTreatment(
                  surface,
                  patternTreatment(pattern.id, motifUnitSize(pattern.motif), pattern.colors),
                ),
              )
            }
          />
          {pattern.name}
        </label>
      ))}
    </fieldset>
  )
}
