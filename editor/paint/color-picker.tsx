import {
  assignSurfacePaint,
  assignSurfaceTreatment,
  patternInColor,
  surfaceTintHex,
  tiledImageTreatment,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { ColorChoices } from './color-choices'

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

export function ColorPicker({ surface, finishId, treatment, recent, dispatch }: ColorPickerProps) {
  return (
    <ColorChoices
      searchLabel="Search colors"
      chosenHex={chosenHexOf(treatment)}
      recent={recent}
      onChoose={(color) => dispatch(colorChoiceCommand({ surface, finishId, treatment }, color))}
    />
  )
}
