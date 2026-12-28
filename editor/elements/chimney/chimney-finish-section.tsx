import type { ReactElement } from 'react'
import type {
  Chimney,
  ProjectCommand,
  SurfaceRef,
  SurfaceTreatment,
  UnitPreferences,
} from '../../../core'
import { SectionLabel } from '../../design-system'
import { CladdingValues } from '../../paint/cladding-values'
import { ColorPicker } from '../../paint/color-picker'
import { finishIdOf } from '../../paint/finish-id'
import { PatternPicker } from '../../paint/pattern-picker'
import '../../plan/finish-section.css'

export interface ChimneyFinishSectionProps {
  readonly chimney: Chimney
  readonly treatment: SurfaceTreatment | undefined
  readonly preferences: UnitPreferences
  readonly dispatch: (command: ProjectCommand) => void
}

/** The finish of a stack. A stack has one surface, so there is no choice of what the finish covers. */
export function ChimneyFinishSection({
  chimney,
  treatment,
  preferences,
  dispatch,
}: ChimneyFinishSectionProps): ReactElement {
  const surface: SurfaceRef = { kind: 'chimney', chimneyId: chimney.id }
  const target = { surface, treatment, dispatch }
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <PatternPicker {...target} />
      <ColorPicker {...target} finishId={finishIdOf(treatment)} recent={[]} />
      <CladdingValues {...target} recent={[]} preferences={preferences} />
    </section>
  )
}
