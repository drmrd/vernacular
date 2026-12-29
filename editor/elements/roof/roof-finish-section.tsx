import { useRef } from 'react'
import type {
  Color,
  GableWallNode,
  ProjectCommand,
  Roof,
  SurfaceRef,
  SurfaceTreatment,
  UnitPreferences,
} from '../../../core'
import { clearSurfacePaint, surfaceKey } from '../../../core'
import { useActiveSurface, useSurfaceSelection } from '../../../bridge'
import { Button, SectionLabel, Segmented } from '../../design-system'
import { CladdingValues } from '../../paint/cladding-values'
import { ColorPicker } from '../../paint/color-picker'
import { finishIdOf } from '../../paint/finish-id'
import { FinishPicker } from '../../paint/finish-picker'
import { PatternPicker } from '../../paint/pattern-picker'
import { InstalledTexturePicker } from '../../paint/texture-picker'
import '../../plan/finish-section.css'
import {
  scopeOptions,
  selectedScope,
  shownGableTreatment,
  type RoofFinishParts,
} from './roof-finish-options'

const SCOPE_LABEL = 'Applies to'
const CHOSEN_SCOPE_SELECTOR = `[aria-label="${SCOPE_LABEL}"] [aria-pressed="true"]`

type TreatmentFor = (ref: SurfaceRef) => SurfaceTreatment | undefined

interface RoofFinishSectionProps {
  roof: Roof
  treatmentFor: TreatmentFor
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
  /** The gable walls and the trim that the roof draws. Absent, the section offers the roof alone. */
  parts?: RoofFinishParts | undefined
}

/** The surface that the controls finish, and the gable wall it is a side of. */
interface FinishedSurface {
  surface: SurfaceRef
  gable: GableWallNode | undefined
}

// A plane of the roof: an eave plane, a plane above a break, or the deck. The whole roof is none.
function isPlane(surface: SurfaceRef): boolean {
  return (
    (surface.kind === 'roof-plane' && surface.edgeId !== undefined) || surface.kind === 'roof-deck'
  )
}

// A plane without its own treatment shows the roof's, and the outside of a gable that of the wall
// under it or of the story, since that is what each renders with.
function shownTreatment(
  roof: Roof,
  { surface, gable }: FinishedSurface,
  treatmentFor: TreatmentFor,
): SurfaceTreatment | undefined {
  if (surface.kind === 'gable-wall') {
    return shownGableTreatment(surface, gable?.outsideFallbacks ?? [], treatmentFor)
  }
  const own = treatmentFor(surface)
  if (own !== undefined || !isPlane(surface)) return own
  return treatmentFor({ kind: 'roof-plane', roofId: roof.id })
}

// The button that clears a surface's own finish, named after what then shows; the whole roof has none.
function clearFinishLabel({ surface, gable }: FinishedSurface): string | undefined {
  if (surface.kind === 'roof-gutter') return 'Same as the liner'
  if (surface.kind === 'roof-trim') return 'No finish'
  if (surface.kind === 'gable-wall') {
    if (surface.side === 'inside') return 'No finish'
    const standsOnWall = gable?.outsideFallbacks.some(({ kind }) => kind === 'wall-face')
    return standsOnWall ? 'Same as the wall below' : 'Same as the story'
  }
  return isPlane(surface) ? 'Same as the roof' : undefined
}

interface GableSideSwitchProps {
  gable: GableWallNode
  surface: SurfaceRef
  onSelect: (surface: SurfaceRef) => void
}

function GableSideSwitch({ gable: { outside, inside }, surface, onSelect }: GableSideSwitchProps) {
  const insideValue = surfaceKey(inside)
  return (
    <Segmented
      label="Gable side"
      options={[
        { value: surfaceKey(outside), label: 'Outside' },
        { value: insideValue, label: 'Inside' },
      ]}
      value={surfaceKey(surface)}
      onSelect={(value) => onSelect(value === insideValue ? inside : outside)}
    />
  )
}

interface RoofFinishPickersProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  /** Absent for a section that offers the roof alone. */
  preferences: UnitPreferences | undefined
  dispatch: (command: ProjectCommand) => void
}

// The roof covering and the gutter lining have no sheen, and only a gable takes an image or has a
// second color and a size.
function RoofFinishPickers({ recent, preferences, ...target }: RoofFinishPickersProps) {
  const { surface, treatment } = target
  const isGable = surface.kind === 'gable-wall'
  const hasSheen = isGable || surface.kind === 'roof-trim'
  return (
    <>
      <PatternPicker {...target} />
      <ColorPicker {...target} finishId={finishIdOf(treatment)} recent={recent} />
      {isGable && preferences && (
        <CladdingValues {...target} recent={recent} preferences={preferences} />
      )}
      {hasSheen && treatment?.kind === 'solid' && (
        <FinishPicker {...target} color={treatment.color} finishId={treatment.finishId} />
      )}
      {isGable && <InstalledTexturePicker {...target} />}
    </>
  )
}

// "Applies to", with the side of a gable that is kept when another gable is chosen.
function useRoofFinishScope(roof: Roof, parts: RoofFinishParts | undefined) {
  const surfaceSelection = useSurfaceSelection()
  const options = scopeOptions(roof, parts)
  const { option, surface } = selectedScope(options, useActiveSurface())
  const isInside = surface.kind === 'gable-wall' && surface.side === 'inside'
  function selectScope(value: string): void {
    const chosen = options.find((candidate) => candidate.value === value)
    if (chosen === undefined) return
    surfaceSelection.select((isInside && chosen.gable?.inside) || chosen.surface)
  }
  return { options, option, surface, selectScope, selectSurface: surfaceSelection.select }
}

export function RoofFinishSection({
  roof,
  treatmentFor,
  recent,
  dispatch,
  parts,
}: RoofFinishSectionProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const scope = useRoofFinishScope(roof, parts)
  const { surface } = scope
  const { gable } = scope.option
  const clearLabel = clearFinishLabel({ surface, gable })
  // The button leaves the inspector with the finish, so the focus moves to the chosen option.
  function clearOwnFinish(): void {
    dispatch(clearSurfacePaint(surface))
    sectionRef.current?.querySelector<HTMLElement>(CHOSEN_SCOPE_SELECTOR)?.focus()
  }
  return (
    <section ref={sectionRef} className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <Segmented
        label={SCOPE_LABEL}
        wrap
        options={scope.options.map(({ value, label }) => ({ value, label }))}
        value={scope.option.value}
        onSelect={scope.selectScope}
      />
      {gable && <GableSideSwitch {...{ gable, surface }} onSelect={scope.selectSurface} />}
      <RoofFinishPickers
        surface={surface}
        treatment={shownTreatment(roof, { surface, gable }, treatmentFor)}
        recent={recent}
        preferences={parts?.preferences}
        dispatch={dispatch}
      />
      {clearLabel !== undefined && treatmentFor(surface) !== undefined && (
        <Button onClick={clearOwnFinish}>{clearLabel}</Button>
      )}
    </section>
  )
}
