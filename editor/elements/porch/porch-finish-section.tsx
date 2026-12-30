import type {
  Color,
  Porch,
  PorchSceneNode,
  PorchSurfaceRef,
  ProjectCommand,
  SurfaceRef,
  SurfaceTreatment,
} from '../../../core'
import { clearSurfacePaint } from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { Button, SectionLabel, Segmented } from '../../design-system'
import { ColorPicker } from '../../paint/color-picker'
import { finishIdOf } from '../../paint/finish-id'
import { FinishPicker } from '../../paint/finish-picker'
import { PatternPicker } from '../../paint/pattern-picker'
import { FinishStatus } from '../../plan/finish-status'
import '../../plan/finish-section.css'
import { useTakeOff } from '../../plan/use-take-off'
import {
  finishChoices,
  finishFallback,
  type FinishChoice,
  type FinishFallback,
} from './porch-finish-options'

interface PorchFinishSectionProps {
  porch: Porch
  node: PorchSceneNode
  /** The north bearing of the site in radians. */
  northBearing?: number | undefined
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

/** The value of a list with no option pressed. */
const NO_OPTION = ''

const NOT_DRAWN = 'The part you chose is not drawn now. Choose another one.'

function SurfaceChoice({ label, options, chosen }: FinishChoice) {
  const surfaceSelection = useSurfaceSelection()
  return (
    <Segmented
      label={label}
      wrap
      options={options.map((option) => ({ value: option.value, label: option.label }))}
      value={chosen?.value ?? NO_OPTION}
      onSelect={(selected) => {
        const pressed = options.find((option) => option.value === selected)
        if (pressed !== undefined) surfaceSelection.select(pressed.surface)
      }}
    />
  )
}

type PartFinishControlsProps = Pick<PorchFinishSectionProps, 'recent' | 'dispatch'> & {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
}

function PartFinishControls({ surface, treatment, recent, dispatch }: PartFinishControlsProps) {
  return (
    <>
      <PatternPicker surface={surface} treatment={treatment} dispatch={dispatch} />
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
    </>
  )
}

// A surface without its own treatment shows its fallback's, since that is what it renders with.
function shownTreatment(
  surface: PorchSurfaceRef,
  fallback: FinishFallback | undefined,
  treatmentFor: PorchFinishSectionProps['treatmentFor'],
): SurfaceTreatment | undefined {
  const own = treatmentFor(surface)
  if (own !== undefined || fallback?.lender === undefined) return own
  return treatmentFor(fallback.lender)
}

type ChosenFinishProps = Pick<
  PorchFinishSectionProps,
  'node' | 'treatmentFor' | 'recent' | 'dispatch'
> & { surface: PorchSurfaceRef; takeOff: ReturnType<typeof useTakeOff>['takeOff'] }

function ChosenFinish(props: ChosenFinishProps) {
  const { surface, node, treatmentFor, recent, dispatch, takeOff } = props
  const fallback = finishFallback(surface, node)
  return (
    <>
      <PartFinishControls
        surface={surface}
        treatment={shownTreatment(surface, fallback, treatmentFor)}
        recent={recent}
        dispatch={dispatch}
      />
      {fallback !== undefined && treatmentFor(surface) !== undefined && (
        <Button onClick={() => takeOff(() => dispatch(clearSurfacePaint(surface)))}>
          {fallback.clearLabel}
        </Button>
      )}
    </>
  )
}

export function PorchFinishSection({
  porch,
  node,
  northBearing,
  treatmentFor,
  recent,
  dispatch,
}: PorchFinishSectionProps) {
  const activeSurface = useActiveSurface()
  const hasFinish = (ref: SurfaceRef) => treatmentFor(ref) !== undefined
  const choices = finishChoices({ porch, node, northBearing, activeSurface, hasFinish })
  const { sectionRef, takeOff } = useTakeOff(choices?.piece?.label)
  if (choices === undefined) return null
  const { part, piece } = choices
  const { chosen } = piece ?? part
  return (
    <section className="finish-section" ref={sectionRef}>
      <SectionLabel>Finish</SectionLabel>
      <SurfaceChoice {...part} />
      {piece !== undefined && <SurfaceChoice {...piece} />}
      <FinishStatus text={chosen === undefined ? NOT_DRAWN : ''} />
      {chosen !== undefined && (
        <ChosenFinish
          surface={chosen.surface}
          node={node}
          treatmentFor={treatmentFor}
          recent={recent}
          dispatch={dispatch}
          takeOff={takeOff}
        />
      )}
    </section>
  )
}
