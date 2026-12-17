import type { Color, Command, Roof, SurfaceRef, SurfaceTreatment } from '../../../core'
import { eavePlanes } from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { SectionLabel, Segmented } from '../../design-system'
import { ColorPicker } from '../../paint/color-picker'
import { PatternPicker } from '../../paint/pattern-picker'
import '../../plan/finish-section.css'

const DEFAULT_FINISH_ID = 'matte'
const WHOLE_ROOF_VALUE = 'whole-roof'

interface RoofFinishSectionProps {
  roof: Roof
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: Command) => void
}

interface ScopeOption {
  value: string
  label: string
  surface: SurfaceRef
}

// One option for the whole roof, then one per eave plane in outline order.
function scopeOptions(roof: Roof): ScopeOption[] {
  const planes = eavePlanes(roof).map(({ edgeId }, index) => ({
    value: edgeId,
    label: `Plane ${index + 1}`,
    surface: { kind: 'roof-plane', roofId: roof.id, edgeId } satisfies SurfaceRef,
  }))
  const whole = {
    value: WHOLE_ROOF_VALUE,
    label: 'Whole roof',
    surface: { kind: 'roof-plane', roofId: roof.id } satisfies SurfaceRef,
  }
  return [whole, ...planes]
}

// The plane the active surface names on this roof, otherwise the whole roof.
function shownValue(roof: Roof, active: SurfaceRef | null): string {
  if (active?.kind !== 'roof-plane' || active.roofId !== roof.id) return WHOLE_ROOF_VALUE
  return active.edgeId ?? WHOLE_ROOF_VALUE
}

export function RoofFinishSection({
  roof,
  treatmentFor,
  recent,
  dispatch,
}: RoofFinishSectionProps) {
  const surfaceSelection = useSurfaceSelection()
  const options = scopeOptions(roof)
  const value = shownValue(roof, useActiveSurface())
  const surface = (options.find((option) => option.value === value) ?? options[0]).surface
  const treatment = treatmentFor(surface)
  const finishId = treatment?.kind === 'solid' ? treatment.finishId : DEFAULT_FINISH_ID
  const patternId = treatment?.kind === 'pattern' ? treatment.patternId : undefined
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <Segmented
        label="Applies to"
        options={options.map(({ value: optionValue, label }) => ({ value: optionValue, label }))}
        value={value}
        onSelect={(selected) => {
          const chosen = options.find((option) => option.value === selected)
          if (chosen !== undefined) surfaceSelection.select(chosen.surface)
        }}
      />
      <ColorPicker
        surface={surface}
        finishId={finishId}
        treatment={treatment}
        recent={recent}
        dispatch={dispatch}
      />
      <PatternPicker surface={surface} patternId={patternId} dispatch={dispatch} />
    </section>
  )
}
