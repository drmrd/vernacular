import type {
  Color,
  Porch,
  PorchPart,
  PorchSceneNode,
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

const PART_LABELS = new Map<SurfaceRef['kind'] | PorchPart, string>([
  ['porch-floor', 'Deck'],
  ['steps', 'Steps'],
  ['columns', 'Columns'],
  ['piers', 'Piers'],
  ['railing', 'Railing'],
  ['trim', 'Trim'],
  ['porch-ceiling', 'Ceiling'],
  ['porch-roof', 'Roof'],
])

function partOption(surface: SurfaceRef) {
  const part = surface.kind === 'porch-part' ? surface.part : surface.kind
  return { value: surfaceKey(surface), label: PART_LABELS.get(part) ?? part, surface }
}

// The part the active surface belongs to, so a roof plane chooses the roof; else the first part.
function chosenPart(
  options: readonly ReturnType<typeof partOption>[],
  active: SurfaceRef | null,
): ReturnType<typeof partOption> | undefined {
  const key = active === null ? undefined : surfaceKey(wholeSurfaceOf(active))
  return options.find((option) => option.value === key) ?? options[0]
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
        onSelect={(selected) => {
          const option = options.find((candidate) => candidate.value === selected)
          if (option !== undefined) surfaceSelection.select(option.surface)
        }}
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
