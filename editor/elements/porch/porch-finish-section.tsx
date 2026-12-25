import type {
  Color,
  Porch,
  PorchPart,
  PorchSceneNode,
  PorchSurfaceRef,
  ProjectCommand,
  SurfaceRef,
  SurfaceTreatment,
} from '../../../core'
import { porchFinishSurfaces, surfaceKey, wholeSurfaceOf } from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { SectionLabel, Segmented } from '../../design-system'
import { ColorPicker } from '../../paint/color-picker'
import { finishIdOf } from '../../paint/finish-id'
import { FinishPicker } from '../../paint/finish-picker'
import { PatternPicker } from '../../paint/pattern-picker'
import '../../plan/finish-section.css'

interface PorchFinishSectionProps {
  porch: Porch
  node: PorchSceneNode
  /** The north bearing of the site in radians. */
  northBearing?: number | undefined
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

type PartLabelKey = PorchPart | Exclude<PorchSurfaceRef['kind'], 'porch-part'>

/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds */
const PART_LABELS: Record<PartLabelKey, string> = {
  'porch-floor': 'Deck',
  steps: 'Steps',
  columns: 'Columns',
  piers: 'Piers',
  railing: 'Railing',
  trim: 'Trim',
  base: 'Base',
  'porch-ceiling': 'Ceiling',
  'porch-roof': 'Roof',
  'porch-roof-deck': 'Roof deck',
  'porch-gutter': 'Gutter lining',
}
/* eslint-enable @typescript-eslint/naming-convention */

interface FinishOption {
  value: string
  label: string
  surface: PorchSurfaceRef
}

function partOption(surface: PorchSurfaceRef): FinishOption {
  const part = surface.kind === 'porch-part' ? surface.part : surface.kind
  return { value: surfaceKey(surface), label: PART_LABELS[part], surface }
}

// The part the active surface belongs to, so a roof plane chooses the roof; else the first part.
function chosenPart(
  options: readonly FinishOption[],
  active: SurfaceRef | null,
): FinishOption | undefined {
  const key = active === null ? undefined : surfaceKey(wholeSurfaceOf(active))
  return options.find((option) => option.value === key) ?? options[0]
}

function selectOption(
  options: readonly FinishOption[],
  selected: string,
  surfaceSelection: ReturnType<typeof useSurfaceSelection>,
): void {
  const chosen = options.find((option) => option.value === selected)
  if (chosen !== undefined) surfaceSelection.select(chosen.surface)
}

type PartFinishControlsProps = Pick<PorchFinishSectionProps, 'recent' | 'dispatch'> & {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
}

function PartFinishControls({ surface, treatment, recent, dispatch }: PartFinishControlsProps) {
  return (
    <>
      <ColorPicker
        surface={surface}
        finishId={finishIdOf(treatment)}
        treatment={treatment}
        recent={recent}
        dispatch={dispatch}
      />
      {treatment?.kind === 'solid' && (
        <FinishPicker
          surface={surface}
          color={treatment.color}
          finishId={treatment.finishId}
          dispatch={dispatch}
        />
      )}
      <PatternPicker surface={surface} treatment={treatment} dispatch={dispatch} />
    </>
  )
}

export function PorchFinishSection({
  porch,
  node,
  treatmentFor,
  recent,
  dispatch,
}: PorchFinishSectionProps) {
  const surfaceSelection = useSurfaceSelection()
  const activeSurface = useActiveSurface()
  const options = porchFinishSurfaces(porch, node).parts.map(partOption)
  const chosen = chosenPart(options, activeSurface)
  if (chosen === undefined) return null
  const { value, surface } = chosen
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <Segmented
        label="Applies to"
        wrap
        options={options.map(({ value: optionValue, label }) => ({ value: optionValue, label }))}
        value={value}
        onSelect={(selected) => selectOption(options, selected, surfaceSelection)}
      />
      <PartFinishControls
        surface={surface}
        treatment={treatmentFor(surface)}
        recent={recent}
        dispatch={dispatch}
      />
    </section>
  )
}
