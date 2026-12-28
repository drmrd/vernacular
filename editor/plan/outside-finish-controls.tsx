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
import type { OutdoorWall } from './outdoor-wall'
import { StoryCladdingActions } from './story-cladding-actions'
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
  /** The surface that the controls finish: the story of the face, or the face itself. */
  surface: SurfaceRef
  onSelectSurface: (surface: SurfaceRef) => void
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

interface AppliesToSwitchProps {
  story: SurfaceRef
  region: SurfaceRef
  surface: SurfaceRef
  onSelect: (surface: SurfaceRef) => void
  part: OutdoorPart
}

function AppliesToSwitch({ story, region, surface, onSelect, part }: AppliesToSwitchProps) {
  const storyValue = surfaceKey(story)
  return (
    <Segmented
      label="Applies to"
      options={[
        { value: storyValue, label: 'This story' },
        { value: surfaceKey(region), label: PART_WORDS[part].choice },
      ]}
      value={surfaceKey(surface)}
      onSelect={(value) => onSelect(value === storyValue ? story : region)}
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

type FaceCladdingProps = Pick<AppliesToSwitchProps, 'story' | 'region' | 'part'> &
  Pick<OutsideFinishControlsProps, 'treatmentFor' | 'dispatch'> & { onGiveUp: () => void }

/** What a face says about the cladding of its story, or the button that gives up its own. */
function FaceCladding(props: FaceCladdingProps) {
  const { story, region, treatmentFor, dispatch, part, onGiveUp } = props
  function giveUpOwnCladding(): void {
    dispatch(clearSurfacePaint(region))
    onGiveUp()
  }

  const storyTreatment = treatmentFor(story)
  if (treatmentFor(region) !== undefined) {
    return (
      <Button onClick={giveUpOwnCladding}>
        {storyTreatment ? "Use the story's cladding" : PART_WORDS[part].remove}
      </Button>
    )
  }
  if (storyTreatment === undefined) return null
  return <p className="finish-section__hint">{PART_WORDS[part].showsStory}</p>
}

/** The controls that clad the outdoor face of one side of a wall, or the whole story of the wall. */
export function OutsideFinishControls({
  face: { wallId, side },
  outdoor: { floorId, preferences, story: storyCladding },
  surface,
  onSelectSurface,
  treatmentFor,
  recent,
  dispatch,
  part = 'wall',
}: OutsideFinishControlsProps) {
  const [giveUpCount, setGiveUpCount] = useState(0)
  const region = exteriorRegionRef(wallId, side)
  const story = storyExteriorRef(floorId)
  const isStory = surface.kind === 'story-exterior'
  const faceTreatment = shownOutdoorTreatment({ wallId, side, floorId }, treatmentFor)
  const treatment = isStory ? treatmentFor(story) : faceTreatment
  const target = { surface, treatment, dispatch }
  return (
    <>
      <AppliesToSwitch {...{ story, region, surface, part }} onSelect={onSelectSurface} />
      <PatternPicker {...target} />
      <ColorPicker {...target} finishId={finishIdOf(treatment)} recent={recent} />
      {/* A live field keeps a refused text until its stored value changes, and the story can have
          the value of the wall, so each return to the cladding of the story gets new fields. */}
      <CladdingValues {...target} key={giveUpCount} recent={recent} preferences={preferences} />
      {/* The light falls on the face, also while the controls work on its story. */}
      <PerceivedColorReadout surface={region} reference={solidOf(faceTreatment)?.color} />
      <SolidFinish {...target} />
      <InstalledTexturePicker {...target} />
      {isStory ? (
        <StoryCladdingActions {...target} story={storyCladding} />
      ) : (
        <FaceCladding
          {...{ story, region, treatmentFor, dispatch, part }}
          onGiveUp={() => setGiveUpCount((count) => count + 1)}
        />
      )}
    </>
  )
}
