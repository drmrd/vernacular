import {
  exteriorRegionRef,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { CladdingValues } from '../paint/cladding-values'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { FinishPicker } from '../paint/finish-picker'
import { PatternPicker } from '../paint/pattern-picker'
import { PerceivedColorReadout } from '../paint/perceived-color-readout'
import { shownOutdoorTreatment, type OutdoorWallSide } from '../paint/shown-outdoor-treatment'
import { InstalledTexturePicker } from '../paint/texture-picker'

export interface OutsideFinishControlsProps {
  face: OutdoorWallSide
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

/** The controls that clad the outdoor face of one side of a wall. */
export function OutsideFinishControls({
  face,
  treatmentFor,
  recent,
  preferences,
  dispatch,
}: OutsideFinishControlsProps) {
  const treatment = shownOutdoorTreatment(face, treatmentFor)
  const solid = treatment?.kind === 'solid' ? treatment : undefined
  const target = { surface: exteriorRegionRef(face.wallId, face.side), treatment, dispatch }
  return (
    <>
      <PatternPicker {...target} />
      <ColorPicker {...target} finishId={finishIdOf(treatment)} recent={recent} />
      <CladdingValues {...target} recent={recent} preferences={preferences} />
      <PerceivedColorReadout surface={target.surface} reference={solid?.color} />
      {solid && (
        <FinishPicker
          surface={target.surface}
          color={solid.color}
          finishId={solid.finishId}
          dispatch={dispatch}
        />
      )}
      <InstalledTexturePicker {...target} />
    </>
  )
}
