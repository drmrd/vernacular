import type { ReactElement } from 'react'
import { useSceneGraph } from '../../bridge'
import {
  assignSurfaceTreatment,
  laidBrickOf,
  surfaceTint,
  type Color,
  type PatternFinish,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { BrickSizeFields } from './brick-size-fields'
import { CladdingSizeField, type CladdingSizeFieldProps } from './cladding-size-field'
import { ColorChoices } from './color-choices'
import { patternValueNames, type PatternColorNames } from './pattern-value-names'
import { useSurfaceFieldKey } from './use-surface-field-key'

export interface CladdingValuesProps {
  surface: SurfaceRef
  /** The finish the surface shows now. */
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

interface SecondColorProps {
  names: PatternColorNames
  treatment: PatternFinish
  recent: Color[]
  onChange: (treatment: SurfaceTreatment) => void
}

function SecondColor({ names, treatment, recent, onChange }: SecondColorProps) {
  const { colors } = treatment
  return (
    <fieldset>
      <legend>{names.legend}</legend>
      <ColorChoices
        searchLabel={names.searchLabel}
        chosenHex={colors[1]?.srgbHex}
        recent={recent}
        onChoose={(second) =>
          onChange({ ...treatment, colors: [surfaceTint(treatment), second, ...colors.slice(2)] })
        }
      />
    </fieldset>
  )
}

/** A live field keeps a refused text until the stored value changes, so each surface and each pattern
 * gets a field of its own. */
function SurfaceSizeField(props: CladdingSizeFieldProps) {
  const fieldKey = useSurfaceFieldKey(props.surface, useSceneGraph())
  return <CladdingSizeField {...props} key={`${fieldKey} ${props.treatment.patternId}`} />
}

/** The second color of the cladding or the interior covering that a surface shows, and its unit
 * size or the size of its bricks. */
export function CladdingValues({
  surface,
  treatment,
  recent,
  preferences,
  dispatch,
}: CladdingValuesProps): ReactElement | null {
  if (treatment?.kind !== 'pattern') return null
  const names = patternValueNames(treatment.patternId)
  if (names === undefined) return null
  const sizing = { surface, treatment, preferences }
  return (
    <>
      {names.secondColor !== undefined && (
        <SecondColor
          names={names.secondColor}
          treatment={treatment}
          recent={recent}
          onChange={(changed) => dispatch(assignSurfaceTreatment(surface, changed))}
        />
      )}
      {laidBrickOf(treatment) !== undefined && <BrickSizeFields {...sizing} dispatch={dispatch} />}
      {names.size !== undefined && <SurfaceSizeField {...sizing} label={names.size} />}
    </>
  )
}
