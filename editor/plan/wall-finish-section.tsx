import {
  surfaceKey,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { useHighlightedSurface } from '../../bridge'
import { SectionLabel, Segmented } from '../design-system'
import { useWallFaceHighlight } from './use-wall-face-highlight'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { PerceivedColorAndFinish } from '../paint/perceived-color-and-finish'
import type { OutdoorWall } from './outdoor-wall'
import { OutsideFinishControls } from './outside-finish-controls'
import { useWallFaceOption } from './use-wall-face-option'
import {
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

interface WallFaceSwitchProps {
  options: WallFaceOptions
  shown: WallFaceOption
  onSelect: (option: WallFaceOption) => void
}

/**
 * The switch between the faces of the wall. It previews the option whose face the plan highlights,
 * which is the one under the pointer here or the face under the pointer on the plan. The switch
 * drops the previewValue prop entirely when there is no preview, which is what
 * `exactOptionalPropertyTypes` requires of Segmented's optional prop.
 */
function WallFaceSwitch({ options, shown, onSelect }: WallFaceSwitchProps) {
  const optionOf = (value: string) => options.find((option) => option.value === value)
  const highlightOption = useWallFaceHighlight(shown.face, (value) => optionOf(value)?.face)
  const highlighted = useHighlightedSurface()
  const preview = highlighted ? optionOf(surfaceKey(highlighted)) : undefined
  return (
    <Segmented
      label="Wall face"
      options={options.map(({ value, label }) => ({ value, label }))}
      value={shown.value}
      {...(preview && preview.value !== shown.value ? { previewValue: preview.value } : {})}
      onSelect={(value) => {
        const chosen = optionOf(value)
        if (chosen !== undefined) onSelect(chosen)
      }}
      onHover={highlightOption}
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
  return (
    <>
      <ColorPicker
        surface={surface}
        finishId={finishId}
        treatment={treatment}
        recent={recent}
        dispatch={dispatch}
      />
      <PerceivedColorAndFinish surface={surface} treatment={treatment} dispatch={dispatch} />
      <InstalledTexturePicker surface={surface} treatment={treatment} dispatch={dispatch} />
    </>
  )
}

export function WallFinishSection({ wallId, outdoor, ...controls }: WallFinishSectionProps) {
  const options = wallFaceOptions(wallId, outdoor)
  const { option: shown, surface, select } = useWallFaceOption(wallId, options)
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <p className="finish-section__hint">{wallFaceHint(options)}</p>
      <WallFaceSwitch
        options={options}
        shown={shown}
        onSelect={(chosen) => select(chosen.surface, chosen.side)}
      />
      {shown.outdoor === undefined ? (
        <WholeSideControls surface={surface} {...controls} />
      ) : (
        <OutsideFinishControls
          face={{ wallId, side: shown.side }}
          outdoor={shown.outdoor}
          surface={surface}
          onSelectSurface={(chosen) => select(chosen, shown.side)}
          {...controls}
        />
      )}
    </section>
  )
}
