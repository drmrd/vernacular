import type {
  Color,
  ProjectCommand,
  RoofBodyPlane,
  Roof,
  SurfaceRef,
  SurfaceTreatment,
} from '../../../core'
import {
  clearSurfacePaint,
  eavePlanes,
  onSamePlane,
  roofBodyPlanes,
  roofFaces,
  surfaceKey,
} from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { Button, SectionLabel, Segmented } from '../../design-system'
import { ColorPicker } from '../../paint/color-picker'
import { finishIdOf } from '../../paint/finish-id'
import { PatternPicker } from '../../paint/pattern-picker'
import '../../plan/finish-section.css'
import { gutteredEaves } from './guttered-eaves'

const WHOLE_ROOF_VALUE = 'whole-roof'

interface RoofFinishSectionProps {
  roof: Roof
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

type ScopeOptions = [ScopeOption, ...ScopeOption[]]

interface ScopeOption {
  value: string
  label: string
  surface: SurfaceRef
}

// "Plane 2" on a plain roof; "Plane 2 (lower)" or "Plane 2 (upper)" on a roof with a profile.
function planeLabel(roof: Roof, number: number, tier: number | undefined): string {
  if (roof.profile === undefined) return `Plane ${number}`
  return `Plane ${number} (${tier === undefined ? 'lower' : 'upper'})`
}

function planeOption(roof: Roof, edgeIds: readonly string[], plane: RoofBodyPlane): ScopeOption {
  const { edgeId, tier } = plane
  const surface: SurfaceRef =
    edgeId === undefined
      ? { kind: 'roof-deck', roofId: roof.id }
      : { kind: 'roof-plane', roofId: roof.id, edgeId, ...(tier === undefined ? {} : { tier }) }
  const label = edgeId === undefined ? 'Deck' : planeLabel(roof, edgeIds.indexOf(edgeId) + 1, tier)
  return { value: surfaceKey(surface), label, surface }
}

// A plane above a break is on the roof only where the roof alone has a face for it: a break above
// the ridge, or slopes that meet below it, leave a plane with no face. A plate height of 0 is
// enough, since it moves every plane by the same amount and so changes no face.
function planesOnRoof(roof: Roof): RoofBodyPlane[] {
  const faces = roofFaces({ roof, plateHeight: 0 })
  return roofBodyPlanes(roof).filter(
    (plane) => plane.tier === undefined || faces.some((face) => onSamePlane(face, plane)),
  )
}

// The lining of the box gutters, on a roof that stores at least one.
function liningOptions(roof: Roof): ScopeOption[] {
  if (gutteredEaves(roof.outline).length === 0) return []
  const surface: SurfaceRef = { kind: 'roof-gutter', roofId: roof.id }
  return [{ value: surfaceKey(surface), label: 'Gutter lining', surface }]
}

// One option for the whole roof, then the lower planes in outline order, then the planes above
// each break, which end in the deck when the roof has one, then the gutter lining.
function scopeOptions(roof: Roof): ScopeOptions {
  const edgeIds = eavePlanes(roof).map(({ edgeId }) => edgeId)
  const planes = planesOnRoof(roof).map((plane) => planeOption(roof, edgeIds, plane))
  const whole = {
    value: WHOLE_ROOF_VALUE,
    label: 'Whole roof',
    surface: { kind: 'roof-plane', roofId: roof.id } satisfies SurfaceRef,
  }
  return [whole, ...planes, ...liningOptions(roof)]
}

// The plane the active surface names on this roof, by edge and tier, or its gutter lining; the whole
// roof for any other surface.
function selectedOption(options: ScopeOptions, active: SurfaceRef | null): ScopeOption {
  const [whole] = options
  if (active === null) return whole
  const key = surfaceKey(active)
  return options.find((option) => option !== whole && surfaceKey(option.surface) === key) ?? whole
}

// A plane of the roof: an eave plane, a plane above a break, or the deck. The whole roof is none.
function isPlane(surface: SurfaceRef): boolean {
  return (
    (surface.kind === 'roof-plane' && surface.edgeId !== undefined) || surface.kind === 'roof-deck'
  )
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

// The button that clears a surface's own finish, named after what then shows; the whole roof has none.
function clearFinishLabel(surface: SurfaceRef): string | undefined {
  if (surface.kind === 'roof-gutter') return 'Same as the liner'
  return isPlane(surface) ? 'Same as the roof' : undefined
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
  const { value, surface } = selectedOption(options, activeSurface)
  const hasOwnFinish = treatmentFor(surface) !== undefined
  const clearLabel = clearFinishLabel(surface)
  const treatment = shownTreatment(roof, surface, treatmentFor)
  const finishId = finishIdOf(treatment)
  const patternId = treatment?.kind === 'pattern' ? treatment.patternId : undefined
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <Segmented
        label="Applies to"
        wrap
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
      {clearLabel !== undefined && hasOwnFinish && (
        <Button onClick={() => dispatch(clearSurfacePaint(surface))}>{clearLabel}</Button>
      )}
    </section>
  )
}
