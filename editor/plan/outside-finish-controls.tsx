import { useState } from 'react'
import {
  clearSurfacePaint,
  exteriorRegionRef,
  storyExteriorRef,
  surfaceKey,
  type Color,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { Button, Segmented } from '../design-system'
import { CladdingValues } from '../paint/cladding-values'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { FinishPicker } from '../paint/finish-picker'
import { PatternPicker } from '../paint/pattern-picker'
import { PerceivedColorReadout } from '../paint/perceived-color-readout'
import { shownOutdoorTreatment, type OutdoorWallSide } from '../paint/shown-outdoor-treatment'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { AREA_OPTION, type FaceAreas } from './face-areas'
import type { OutdoorWall } from './outdoor-wall'
import { StoryCladdingActions } from './story-cladding-actions'
import { SCOPE_LABEL, type TakeOff } from './use-take-off'
import './finish-section.css'

/** What the controls call the thing that stands outdoors: a wall, or a facet of a bay. */
const PART_WORDS = {
  wall: {
    choice: 'This wall',
    showsStory: 'This side shows the cladding of its story.',
    remove: "Remove this wall's cladding",
  },
  facet: {
    choice: 'This facet',
    showsStory: 'This facet shows the cladding of its story.',
    remove: "Remove this facet's cladding",
  },
}

type OutdoorPart = keyof typeof PART_WORDS

export interface OutsideFinishControlsProps {
  part?: OutdoorPart
  face: Omit<OutdoorWallSide, 'floorId'>
  outdoor: OutdoorWall
  /** Absent, the face offers no areas. */
  areas?: FaceAreas | undefined
  /** The surface that the controls finish: the story of the face, the face itself, or an area of the
   *  outside of the story. */
  surface: SurfaceRef
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
  takeOff: TakeOff
}

/** The switch "Applies to" of an outdoor face, which the section now places itself. */
export function OutsideAppliesTo({
  part = 'wall',
  face,
  outdoor,
  areas,
  surface,
  onSelectSurface,
}: Pick<OutsideFinishControlsProps, 'part' | 'face' | 'outdoor' | 'areas' | 'surface'> & {
  onSelectSurface: (surface: SurfaceRef) => void
}) {
  const story = storyExteriorRef(outdoor.floorId)
  const region = exteriorRegionRef(face.wallId, face.side)
  const storyValue = surfaceKey(story)
  return (
    <Segmented
      label={SCOPE_LABEL}
      wrap={areas !== undefined}
      options={[
        { value: storyValue, label: 'This story' },
        { value: surfaceKey(region), label: PART_WORDS[part].choice },
        ...(areas ? [AREA_OPTION] : []),
      ]}
      value={areas?.isShown ? AREA_OPTION.value : surfaceKey(surface)}
      onSelect={(value) =>
        value === AREA_OPTION.value
          ? areas?.onShow()
          : onSelectSurface(value === storyValue ? story : region)
      }
    />
  )
}

function solidOf(treatment: SurfaceTreatment | undefined) {
  return treatment?.kind === 'solid' ? treatment : undefined
}

interface SolidFinishProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  dispatch: (command: ProjectCommand) => void
}

/** The choice of a finish, which a solid color alone has. */
function SolidFinish({ surface, treatment, dispatch }: SolidFinishProps) {
  const solid = solidOf(treatment)
  if (solid === undefined) return null
  const { color, finishId } = solid
  return <FinishPicker {...{ surface, color, finishId, dispatch }} />
}

type FaceCladdingProps = Pick<
  OutsideFinishControlsProps,
  'treatmentFor' | 'dispatch' | 'takeOff'
> & {
  story: SurfaceRef
  region: SurfaceRef
  part: OutdoorPart
  onGiveUp: () => void
}

/** What a face says about the cladding of its story, or the button that gives up its own. */
function FaceCladding(props: FaceCladdingProps) {
  const { story, region, treatmentFor, dispatch, part, onGiveUp, takeOff } = props
  function giveUpOwnCladding(): void {
    dispatch(clearSurfacePaint(region))
    onGiveUp()
  }

  const storyTreatment = treatmentFor(story)
  if (treatmentFor(region) !== undefined) {
    return (
      <Button onClick={() => takeOff(giveUpOwnCladding)}>
        {storyTreatment ? "Use the story's cladding" : PART_WORDS[part].remove}
      </Button>
    )
  }
  if (storyTreatment === undefined) return null
  return <p className="finish-section__hint">{PART_WORDS[part].showsStory}</p>
}

type CladdingPickersProps = SolidFinishProps &
  Pick<OutsideFinishControlsProps, 'recent'> & {
    preferences: OutdoorWall['preferences']
    /** What the light falls on, and the finish it has there. */
    lit: { surface: SurfaceRef; treatment: SurfaceTreatment | undefined }
    /** A change of it gives the live fields of a covering anew. */
    valuesKey?: number
  }

function CladdingPickers({ recent, preferences, lit, valuesKey, ...target }: CladdingPickersProps) {
  return (
    <>
      <PatternPicker {...target} />
      <ColorPicker {...target} finishId={finishIdOf(target.treatment)} recent={recent} />
      <CladdingValues {...target} key={valuesKey} recent={recent} preferences={preferences} />
      <PerceivedColorReadout surface={lit.surface} reference={solidOf(lit.treatment)?.color} />
      <SolidFinish {...target} />
      <InstalledTexturePicker {...target} />
    </>
  )
}

/** The controls that clad the outdoor face of one side of a wall, or the whole story of the wall. */
function FaceOrStoryControls({
  face: { wallId, side },
  outdoor: { floorId, preferences, story: storyCladding },
  surface,
  treatmentFor,
  recent,
  dispatch,
  takeOff,
  part = 'wall',
}: Omit<OutsideFinishControlsProps, 'areas'>) {
  const [giveUpCount, setGiveUpCount] = useState(0)
  const region = exteriorRegionRef(wallId, side)
  const story = storyExteriorRef(floorId)
  const isStory = surface.kind === 'story-exterior'
  const faceTreatment = shownOutdoorTreatment({ wallId, side, floorId }, treatmentFor)
  const treatment = isStory ? treatmentFor(story) : faceTreatment
  const target = { surface, treatment, dispatch }
  return (
    <>
      {/* A live field keeps a refused text until its stored value changes, and the story can have
          the value of the wall, so each return to the cladding of the story gets new fields. The
          light falls on the face, also while the controls work on its story. */}
      <CladdingPickers
        {...{ ...target, recent, preferences }}
        valuesKey={giveUpCount}
        lit={{ surface: region, treatment: faceTreatment }}
      />
      {isStory ? (
        <StoryCladdingActions {...target} story={storyCladding} takeOff={takeOff} />
      ) : (
        <FaceCladding
          {...{ story, region, treatmentFor, dispatch, part, takeOff }}
          onGiveUp={() => setGiveUpCount((count) => count + 1)}
        />
      )}
    </>
  )
}

/** The controls that clad the outdoor face of one side of a wall, the whole story of the wall, or an
 *  area of the outside of that story. */
export function OutsideFinishControls({ areas, ...controls }: OutsideFinishControlsProps) {
  const { outdoor, surface, treatmentFor, recent, dispatch } = controls
  const { preferences } = outdoor
  const treatment = treatmentFor(surface)
  return (
    <>
      {areas?.isShown ? areas.list : <FaceOrStoryControls {...controls} />}
      {areas?.chosen && (
        <CladdingPickers
          {...{ surface, treatment, dispatch, recent, preferences }}
          lit={{ surface, treatment }}
        />
      )}
    </>
  )
}
