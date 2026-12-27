import type { Color, ProjectCommand, SurfaceRef, SurfaceTreatment } from '../../core'
import { useHighlightedSurface, useSurfaceSelection } from '../../bridge'
import { SectionLabel, Segmented } from '../design-system'
import { useWallFaceHighlight } from './use-wall-face-highlight'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { FinishPicker } from '../paint/finish-picker'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { PerceivedColorReadout } from '../paint/perceived-color-readout'
import type { OutdoorWall } from './outdoor-wall'
import { OutsideFinishControls } from './outside-finish-controls'
import { useWallFaceOption } from './use-wall-face-option'
import {
  optionOfSide,
  sideOnWall,
  wallFaceHint,
  wallFaceOptions,
  type WallFaceOption,
  type WallFaceOptions,
} from './wall-face-options'
import './finish-section.css'

interface WallFinishSectionProps {
  wallId: string
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
  /** Which sides stand outdoors; when absent, none does. */
  outdoor?: OutdoorWall | undefined
}

/**
 * The option the chips should preview: the one of the plan-highlighted side of this wall when that
 * differs from the selected side, otherwise undefined. The selected side is already shown as
 * active, so only an external highlight on the OTHER side previews a chip, which keeps the reverse
 * link (plan -> chip) from echoing the section's own forward highlight (chip -> plan, which always
 * points at the selected side) back as a preview.
 */
function previewedOption(
  options: WallFaceOptions,
  highlightedSide: 'left' | 'right' | undefined,
  selectedSide: 'left' | 'right',
): WallFaceOption | undefined {
  return highlightedSide === selectedSide ? undefined : optionOfSide(options, highlightedSide)
}

interface WallFaceSwitchProps {
  wallId: string
  options: WallFaceOptions
  shown: WallFaceOption
}

/**
 * The switch between the faces of the wall. It drops the previewValue prop entirely when there is
 * no preview, which is what `exactOptionalPropertyTypes` requires of Segmented's optional prop.
 */
function WallFaceSwitch({ wallId, options, shown }: WallFaceSwitchProps) {
  const surfaceSelection = useSurfaceSelection()
  const highlightSide = useWallFaceHighlight(wallId, shown.side)
  const highlightedSide = sideOnWall(useHighlightedSurface(), wallId)
  const preview = previewedOption(options, highlightedSide, shown.side)
  const optionOf = (value: string | null) => options.find((option) => option.value === value)
  return (
    <Segmented
      label="Wall face"
      options={options.map(({ value, label }) => ({ value, label }))}
      value={shown.value}
      {...(preview ? { previewValue: preview.value } : {})}
      onSelect={(value) => {
        const chosen = optionOf(value)
        if (chosen !== undefined) surfaceSelection.select(chosen.surface)
      }}
      onHover={(value) => highlightSide(optionOf(value)?.side)}
    />
  )
}

type FaceControlsProps = Pick<WallFinishSectionProps, 'treatmentFor' | 'recent' | 'dispatch'>

/** The controls that finish a whole side of the wall. */
function WholeSideControls({
  surface,
  treatmentFor,
  recent,
  dispatch,
}: FaceControlsProps & { surface: SurfaceRef }) {
  const treatment = treatmentFor(surface)
  const finishId = finishIdOf(treatment)
  const reference = treatment?.kind === 'solid' ? treatment.color : undefined
  return (
    <>
      <ColorPicker
        surface={surface}
        finishId={finishId}
        treatment={treatment}
        recent={recent}
        dispatch={dispatch}
      />
      <PerceivedColorReadout surface={surface} reference={reference} />
      {treatment?.kind === 'solid' ? (
        <FinishPicker
          surface={surface}
          color={treatment.color}
          finishId={treatment.finishId}
          dispatch={dispatch}
        />
      ) : null}
      <InstalledTexturePicker surface={surface} treatment={treatment} dispatch={dispatch} />
    </>
  )
}

export function WallFinishSection({ wallId, outdoor, ...controls }: WallFinishSectionProps) {
  const options = wallFaceOptions(wallId, outdoor)
  const shown = useWallFaceOption(wallId, options)
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <p className="finish-section__hint">{wallFaceHint(options)}</p>
      <WallFaceSwitch wallId={wallId} options={options} shown={shown} />
      {shown.outdoor === undefined ? (
        <WholeSideControls surface={shown.surface} {...controls} />
      ) : (
        <OutsideFinishControls
          face={{ wallId, side: shown.side, floorId: shown.outdoor.floorId }}
          preferences={shown.outdoor.preferences}
          {...controls}
        />
      )}
    </section>
  )
}
