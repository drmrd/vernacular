import type { Color, Command, Roof, SurfaceRef, SurfaceTreatment } from '../../../core'
import { clearSurfacePaint, eavePlanes } from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { Button, SectionLabel, Segmented } from '../../design-system'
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

type ScopeOptions = [ScopeOption, ...ScopeOption[]]

interface ScopeOption {
  value: string
  label: string
  surface: SurfaceRef
}

// One option for the whole roof, then one per eave plane in outline order.
function scopeOptions(roof: Roof): ScopeOptions {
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

// The eave plane the active surface names on this roof; the whole roof for any other surface.
function selectedOption(options: ScopeOptions, roof: Roof, active: SurfaceRef | null): ScopeOption {
  const [whole] = options
  if (active?.kind !== 'roof-plane' || active.roofId !== roof.id) return whole
  return options.find((option) => option !== whole && option.value === active.edgeId) ?? whole
}

function isPlane(surface: SurfaceRef): boolean {
  return surface.kind === 'roof-plane' && surface.edgeId !== undefined
}

// A plane without its own treatment shows the roof's, since that is what it renders with.
function shownTreatment(
  roof: Roof,
  surface: SurfaceRef,
  treatmentFor: RoofFinishSectionProps['treatmentFor'],
): SurfaceTreatment | undefined {
  const own = treatmentFor(surface)
  if (own !== undefined || !isPlane(surface)) return own
  return treatmentFor({ kind: 'roof-plane', roofId: roof.id })
}

function selectScope(
  options: ScopeOptions,
  selected: string,
  surfaceSelection: ReturnType<typeof useSurfaceSelection>,
): void {
  const chosen = options.find((option) => option.value === selected)
  if (chosen !== undefined) surfaceSelection.select(chosen.surface)
}

export function RoofFinishSection({
  roof,
  treatmentFor,
  recent,
  dispatch,
}: RoofFinishSectionProps) {
  const surfaceSelection = useSurfaceSelection()
  const options = scopeOptions(roof)
  const activeSurface = useActiveSurface()
  const { value, surface } = selectedOption(options, roof, activeSurface)
  const hasOwnFinish = treatmentFor(surface) !== undefined
  const treatment = shownTreatment(roof, surface, treatmentFor)
  const finishId = treatment?.kind === 'solid' ? treatment.finishId : DEFAULT_FINISH_ID
  const patternId = treatment?.kind === 'pattern' ? treatment.patternId : undefined
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <Segmented
        label="Applies to"
        options={options.map(({ value: optionValue, label }) => ({ value: optionValue, label }))}
        value={value}
        onSelect={(selected) => selectScope(options, selected, surfaceSelection)}
      />
      <ColorPicker
        surface={surface}
        finishId={finishId}
        treatment={treatment}
        recent={recent}
        dispatch={dispatch}
      />
      <PatternPicker surface={surface} patternId={patternId} dispatch={dispatch} />
      {isPlane(surface) && hasOwnFinish && (
        <Button onClick={() => dispatch(clearSurfacePaint(surface))}>Same as the roof</Button>
      )}
    </section>
  )
}
