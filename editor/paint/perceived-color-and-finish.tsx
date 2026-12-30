import type { ProjectCommand, SurfaceRef, SurfaceTreatment } from '../../core'
import { FinishPicker } from './finish-picker'
import { PerceivedColorReadout } from './perceived-color-readout'

export interface PerceivedColorAndFinishProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  dispatch: (command: ProjectCommand) => void
}

/** The perceived color of a surface and, under a solid color, the choice of its finish. */
export function PerceivedColorAndFinish({
  surface,
  treatment,
  dispatch,
}: PerceivedColorAndFinishProps) {
  const solid = treatment?.kind === 'solid' ? treatment : undefined
  return (
    <>
      <PerceivedColorReadout surface={surface} reference={solid?.color} />
      {solid && (
        <FinishPicker
          surface={surface}
          color={solid.color}
          finishId={solid.finishId}
          dispatch={dispatch}
        />
      )}
    </>
  )
}
