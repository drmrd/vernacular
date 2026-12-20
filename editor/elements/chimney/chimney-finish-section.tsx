import type { ReactElement } from 'react'
import type { Chimney, Command, SurfaceTreatment } from '../../../core'
import { SectionLabel } from '../../design-system'
import { ColorPicker } from '../../paint/color-picker'
import '../../plan/finish-section.css'

const DEFAULT_FINISH_ID = 'matte'

export interface ChimneyFinishSectionProps {
  readonly chimney: Chimney
  readonly treatment: SurfaceTreatment | undefined
  readonly dispatch: (command: Command) => void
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
        finishId={treatment?.kind === 'solid' ? treatment.finishId : DEFAULT_FINISH_ID}
        treatment={treatment}
        recent={[]}
        dispatch={dispatch}
      />
    </section>
  )
}
