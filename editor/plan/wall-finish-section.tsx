import { useState } from 'react'
import type { Color, ProjectCommand, SurfaceRef, SurfaceTreatment } from '../../core'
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
 * The option to preview while no chip is under the pointer: the one of the plan-highlighted side of
 * this wall when that differs from the selected side, otherwise undefined. The selected side is
 * already shown as active, so only an external highlight on the OTHER side previews a chip, which
 * keeps the reverse link (plan -> chip) from echoing the section's own forward highlight (chip ->
 * plan, which always points at the selected side) back as a preview.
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
  onSelect: (option: WallFaceOption) => void
}

/**
 * The switch between the faces of the wall. The chip under the pointer goes before the plan
 * highlight, which names a side only and so cannot tell its Outside option from its letter. The
 * switch drops the previewValue prop entirely when there is no preview, which is what
 * `exactOptionalPropertyTypes` requires of Segmented's optional prop.
 */
function WallFaceSwitch({ wallId, options, shown, onSelect }: WallFaceSwitchProps) {
  const highlightSide = useWallFaceHighlight(wallId, shown.side)
  const highlightedSide = sideOnWall(useHighlightedSurface(), wallId)
  const [hoveredValue, setHoveredValue] = useState<string | null>(null)
  const optionOf = (value: string | null) => options.find((option) => option.value === value)
  const preview = optionOf(hoveredValue) ?? previewedOption(options, highlightedSide, shown.side)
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
      onHover={(value) => {
        setHoveredValue(value)
        highlightSide(optionOf(value)?.side)
      }}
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
        wallId={wallId}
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
