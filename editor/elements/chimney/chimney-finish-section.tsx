import type { ReactElement } from 'react'
import type { Chimney, ProjectCommand, SurfaceTreatment } from '../../../core'
import { SectionLabel } from '../../design-system'
import { ColorPicker } from '../../paint/color-picker'
import { finishIdOf } from '../../paint/finish-id'
import '../../plan/finish-section.css'

export interface ChimneyFinishSectionProps {
  readonly chimney: Chimney
  readonly treatment: SurfaceTreatment | undefined
  readonly dispatch: (command: ProjectCommand) => void
}

/** The finish of a stack. A stack has one surface, so there is no choice of what the finish covers. */
export function ChimneyFinishSection({
  chimney,
  treatment,
  dispatch,
}: ChimneyFinishSectionProps): ReactElement {
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <ColorPicker
        surface={{ kind: 'chimney', chimneyId: chimney.id }}
        finishId={finishIdOf(treatment)}
        treatment={treatment}
        recent={[]}
        dispatch={dispatch}
      />
    </section>
  )
}
