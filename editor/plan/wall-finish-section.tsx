import type { ReactNode } from 'react'
import {
  roomSurfaceRef,
  storyExteriorRef,
  surfaceKey,
  type Color,
  type FinishRegion,
  type NewFinishRegion,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallFaceId,
} from '../../core'
import { useHighlightedSurface } from '../../bridge'
import { SectionLabel, Segmented } from '../design-system'
import type { FaceAreas } from './face-areas'
import { useWallFaceHighlight } from './use-wall-face-highlight'
import type { IndoorWall } from './indoor-wall'
import { FinishStatus } from './finish-status'
import { insideFinishStatus, outsideFinishStatus } from './finish-status-lines'
import {
  InsideAppliesTo,
  InsideFinishControls,
  type InsideFinishControlsProps,
} from './inside-finish-controls'
import type { OutdoorWall } from './outdoor-wall'
import { OutsideAppliesTo, OutsideFinishControls } from './outside-finish-controls'
import { useTakeOff } from './use-take-off'
import { useWallFaceOption, type ShownWallFace } from './use-wall-face-option'
import {
  wallFaceHint,
  wallFaceOptions,
  type WallFaceOption,
  type WallFaceOptions,
} from './wall-face-options'
import './finish-section.css'

/** The areas that a face of a wall shows: those of a room, or of the outside of its story. */
export interface ShownWallAreas {
  target: NewFinishRegion['target']
  startFace: WallFaceId
  chosen: FinishRegion | undefined
}

export interface WallAreas {
  /** Every area of the project. */
  regions: readonly FinishRegion[]
  list: (shown: ShownWallAreas) => ReactNode
}

interface WallFinishSectionProps {
  wallId: string
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
  /** Which sides stand outdoors; when absent, none does. */
  outdoor?: OutdoorWall | undefined
  /** Absent for a wall with no stretch toward a room. */
  indoor?: IndoorWall | undefined
  /** Absent, the wall offers no areas. */
  areas?: WallAreas | undefined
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

/** What the areas of the shown face belong to, and none for a side that faces no room. */
function areasTargetOf({
  option: { outdoor },
  stretch,
}: ShownWallFace): ShownWallAreas['target'] | undefined {
  if (outdoor !== undefined) return { kind: 'story-exterior', floorId: outdoor.floorId }
  return stretch && { kind: 'room', room: stretch.room }
}

function faceAreasOf(
  wallId: string,
  shown: ShownWallFace,
  areas: WallAreas | undefined,
): FaceAreas | undefined {
  const target = areasTargetOf(shown)
  if (areas === undefined || target === undefined) return undefined
  const { area: chosen, areasShown, selectAreas } = shown
  const { side } = shown.option
  const whole =
    target.kind === 'room'
      ? roomSurfaceRef('room-walls', target.room)
      : storyExteriorRef(target.floorId)
  return {
    isShown: areasShown,
    chosen,
    list: areas.list({ target, startFace: { wallId, side }, chosen }),
    onShow: () => {
      if (chosen === undefined) selectAreas(whole, side)
    },
  }
}

type ShownFaceControlsProps = Omit<InsideFinishControlsProps, 'stretches'> & {
  shown: WallFaceOption
}

/** "Applies to", the status line, and the controls of the shown face. The status line has the same
 *  place for both kinds of face, so it stays on the page when another face is chosen. */
function ShownFaceControls({ shown, ...controls }: ShownFaceControlsProps) {
  const { face, stretch, surface, areas, onSelectSurface, treatmentFor } = controls
  const { outdoor, stretches = [] } = shown
  const status =
    outdoor === undefined
      ? insideFinishStatus({ face, stretches, surface, treatmentFor })
      : outsideFinishStatus(surface, outdoor.story)
  return (
    <>
      {outdoor === undefined ? (
        <InsideAppliesTo {...{ stretch, areas, surface, onSelectSurface }} />
      ) : (
        <OutsideAppliesTo {...{ face, outdoor, areas, surface, onSelectSurface }} />
      )}
      <FinishStatus text={areas?.isShown ? '' : status} />
      {outdoor === undefined ? (
        <InsideFinishControls {...controls} stretches={stretches} />
      ) : (
        <OutsideFinishControls {...controls} outdoor={outdoor} />
      )}
    </>
  )
}

export function WallFinishSection(props: WallFinishSectionProps) {
  const { wallId, outdoor, indoor, areas, ...controls } = props
  const { sectionRef, takeOff } = useTakeOff()
  const options = wallFaceOptions(wallId, outdoor, indoor)
  const shownFace = useWallFaceOption(wallId, options, areas?.regions ?? [])
  const { option: shown, surface, stretch, select } = shownFace
  const target = {
    areas: faceAreasOf(wallId, shownFace, areas),
    face: { wallId, side: shown.side },
    surface,
    onSelectSurface: (chosen: SurfaceRef) => select(chosen, shown.side),
    takeOff,
  }
  return (
    <section ref={sectionRef} className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <p className="finish-section__hint">{wallFaceHint(options)}</p>
      <WallFaceSwitch
        options={options}
        shown={shown}
        onSelect={(chosen) => select(chosen.surface, chosen.side)}
      />
      <ShownFaceControls
        {...{ shown, indoor, stretch }}
        {...target}
        preferences={(indoor ?? outdoor)?.preferences}
        {...controls}
      />
    </section>
  )
}
