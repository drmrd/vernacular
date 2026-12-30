import {
  roomSurfaceRef,
  setSurfaceEntries,
  surfaceKey,
  type Color,
  type DrawnIndoorFace,
  type IndoorFace,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { Button, Segmented } from '../design-system'
import { CladdingValues } from '../paint/cladding-values'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { FinishPicker } from '../paint/finish-picker'
import { PatternPicker } from '../paint/pattern-picker'
import { PerceivedColorReadout } from '../paint/perceived-color-readout'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { withoutOwnFinish } from '../paint/without-own-finish'
import { AREA_OPTION, type FaceAreas } from './face-areas'
import { sideFinishOf } from './finish-status-lines'
import type { IndoorWall } from './indoor-wall'
import { SCOPE_LABEL, type TakeOff } from './use-take-off'
import { indoorAppliesToOptions } from './wall-applies-to'
import './finish-section.css'

export interface InsideFinishControlsProps {
  face: Pick<DrawnIndoorFace, 'wallId' | 'side'>
  /** Absent for a wall with no stretch toward a room. */
  indoor: IndoorWall | undefined
  /** The stretches of the side of the face toward rooms. */
  stretches: readonly DrawnIndoorFace[]
  /** The stretch toward the room that "All walls of the room" stands for. */
  stretch: IndoorFace | undefined
  preferences: UnitPreferences | undefined
  /** Absent, the side offers no areas. */
  areas?: FaceAreas | undefined
  /** The surface that the controls finish: the walls of a room, the whole side of the wall, or an
   *  area of the room. */
  surface: SurfaceRef
  onSelectSurface: (surface: SurfaceRef) => void
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
  takeOff: TakeOff
}

export function InsideAppliesTo({
  stretch,
  areas,
  surface,
  onSelectSurface,
}: Pick<InsideFinishControlsProps, 'stretch' | 'areas' | 'surface' | 'onSelectSurface'>) {
  if (stretch === undefined) return null
  const options = indoorAppliesToOptions(stretch)
  const choices = options.map(({ id, label }) => ({ value: id, label }))
  const shown = options.find((option) => surfaceKey(option.surface) === surfaceKey(surface))
  return (
    <Segmented
      label={SCOPE_LABEL}
      wrap
      options={areas ? [...choices, AREA_OPTION] : choices}
      value={areas?.isShown ? AREA_OPTION.value : (shown?.id ?? '')}
      onSelect={(value) => {
        if (value === AREA_OPTION.value) areas?.onShow()
        const chosen = options.find(({ id }) => id === value)
        if (chosen !== undefined) onSelectSurface(chosen.surface)
      }}
    />
  )
}

type FinishPickersProps = Pick<
  InsideFinishControlsProps,
  'face' | 'surface' | 'preferences' | 'recent' | 'dispatch'
> & { treatment: SurfaceTreatment | undefined; showsSeveral: boolean }

function FinishPickers({ face, showsSeveral, preferences, recent, ...target }: FinishPickersProps) {
  const { treatment } = target
  const solid = treatment?.kind === 'solid' ? treatment : undefined
  // The light falls on the face, also while the controls work on all walls of its room.
  const litSurface: SurfaceRef =
    target.surface.kind === 'finish-region' ? target.surface : { kind: 'wall-face', ...face }
  return (
    <>
      <PatternPicker {...target} showsSeveral={showsSeveral} />
      <ColorPicker {...target} finishId={finishIdOf(treatment)} recent={recent} />
      {preferences && <CladdingValues {...target} recent={recent} preferences={preferences} />}
      <PerceivedColorReadout surface={litSurface} reference={solid?.color} />
      {solid && <FinishPicker {...target} color={solid.color} finishId={solid.finishId} />}
      <InstalledTexturePicker {...target} showsSeveral={showsSeveral} />
    </>
  )
}

/** The controls of the walls of the room along one side of a wall, or of that whole side. */
function SideFinishControls({
  face,
  indoor,
  stretches,
  stretch,
  surface,
  onSelectSurface,
  treatmentFor,
  dispatch,
  takeOff,
  ...pickers
}: Omit<InsideFinishControlsProps, 'areas'>) {
  const { isWholeSide, hasOwnFinish, treatment, roomsDiffer } = sideFinishOf({
    face,
    stretches,
    surface,
    treatmentFor,
  })

  return (
    <>
      <FinishPickers
        {...{ face, surface, treatment, dispatch }}
        showsSeveral={isWholeSide && roomsDiffer}
        {...pickers}
      />
      {indoor && stretch && hasOwnFinish && (
        <SameAsRoomButton {...{ indoor, stretch, onSelectSurface, dispatch, takeOff }} />
      )}
    </>
  )
}

/** The controls that finish the walls of the room along one side of a wall, that whole side, or an
 *  area of the room. */
export function InsideFinishControls({ areas, ...controls }: InsideFinishControlsProps) {
  const { face, surface, treatmentFor } = controls
  const { preferences, recent, dispatch } = controls
  return (
    <>
      {areas?.isShown ? areas.list : <SideFinishControls {...controls} />}
      {areas?.chosen && (
        <FinishPickers
          {...{ face, surface, preferences, recent, dispatch }}
          treatment={treatmentFor(surface)}
          showsSeveral={false}
        />
      )}
    </>
  )
}

type SameAsRoomButtonProps = Pick<
  InsideFinishControlsProps,
  'onSelectSurface' | 'dispatch' | 'takeOff'
> & {
  indoor: IndoorWall
  stretch: IndoorFace
}

/** Takes the own finish off the side. The side goes back to all walls of its room, so that option of
 *  "Applies to" is then the pressed one. */
function SameAsRoomButton(props: SameAsRoomButtonProps) {
  const { indoor, stretch, onSelectSurface, dispatch, takeOff } = props
  function takeOwnFinishOff(): void {
    const changes = withoutOwnFinish([stretch], indoor.story)
    dispatch(setSurfaceEntries(changes, 'Reset wall face to the finish of its room'))
    onSelectSurface(roomSurfaceRef('room-walls', stretch.room))
  }
  return <Button onClick={() => takeOff(takeOwnFinishOff)}>Same as the room</Button>
}
