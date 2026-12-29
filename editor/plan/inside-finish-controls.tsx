import type { MouseEvent } from 'react'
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
import { finishesDrawnOnSide, shownIndoorTreatment } from '../paint/shown-indoor-treatment'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { withoutOwnFinish } from '../paint/without-own-finish'
import { AREA_OPTION, type FaceAreas } from './face-areas'
import type { IndoorWall } from './indoor-wall'
import { indoorAppliesToOptions } from './wall-applies-to'
import './finish-section.css'

const APPLIES_TO_LABEL = 'Applies to'
const FIRST_SCOPE_SELECTOR = `[aria-label="${APPLIES_TO_LABEL}"] button`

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
}

interface AppliesToSwitchProps {
  stretch: IndoorFace
  areas: FaceAreas | undefined
  surface: SurfaceRef
  onSelect: (surface: SurfaceRef) => void
}

function AppliesToSwitch({ stretch, areas, surface, onSelect }: AppliesToSwitchProps) {
  const options = indoorAppliesToOptions(stretch)
  const choices = options.map(({ id, label }) => ({ value: id, label }))
  const shown = options.find((option) => surfaceKey(option.surface) === surfaceKey(surface))
  return (
    <Segmented
      label={APPLIES_TO_LABEL}
      wrap
      options={areas ? [...choices, AREA_OPTION] : choices}
      value={areas?.isShown ? AREA_OPTION.value : (shown?.id ?? '')}
      onSelect={(value) => {
        if (value === AREA_OPTION.value) areas?.onShow()
        const chosen = options.find(({ id }) => id === value)
        if (chosen !== undefined) onSelect(chosen.surface)
      }}
    />
  )
}

interface SideFinishState {
  isWholeSide: boolean
  hasOwnFinish: boolean
  /** The finish that the pressed option shows. */
  treatment: SurfaceTreatment | undefined
  roomCount: number
  /** Whether the side has no finish of its own and its stretches draw different ones. */
  roomsDiffer: boolean
}

/** What the finish on screen has to do with the rooms along the side. */
function sideFinishLines(state: SideFinishState): string[] {
  const { isWholeSide, hasOwnFinish, treatment, roomCount, roomsDiffer } = state
  if (!isWholeSide) {
    return [
      ...(hasOwnFinish ? ['This wall keeps its own finish.'] : []),
      ...(roomCount > 1
        ? [
            `This side runs along ${roomCount} rooms. Click the wall inside a room to choose that room.`,
          ]
        : []),
    ]
  }
  if (hasOwnFinish) return []
  if (roomsDiffer) return ['This wall runs along rooms with different finishes.']
  if (treatment === undefined) return []
  return [`This wall shows the finish of its ${roomCount > 1 ? 'rooms' : 'room'}.`]
}

function SideFinishLines(state: SideFinishState) {
  return sideFinishLines(state).map((line) => (
    <p key={line} role="status" className="finish-section__hint">
      {line}
    </p>
  ))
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
  ...pickers
}: Omit<InsideFinishControlsProps, 'areas'>) {
  const isWholeSide = surface.kind === 'wall-face'
  const hasOwnFinish = treatmentFor({ kind: 'wall-face', ...face }) !== undefined
  const treatment = isWholeSide
    ? shownIndoorTreatment(face, stretches, treatmentFor)
    : treatmentFor(surface)
  const roomsDiffer = finishesDrawnOnSide(face, stretches, treatmentFor).length > 1

  return (
    <>
      <SideFinishLines
        {...{ isWholeSide, hasOwnFinish, treatment, roomsDiffer }}
        roomCount={new Set(stretches.map(({ room }) => room.id)).size}
      />
      <FinishPickers
        {...{ face, surface, treatment, dispatch }}
        showsSeveral={isWholeSide && roomsDiffer}
        {...pickers}
      />
      {indoor && stretch && hasOwnFinish && (
        <SameAsRoomButton {...{ indoor, stretch, onSelectSurface, dispatch }} />
      )}
    </>
  )
}

/** The controls that finish the walls of the room along one side of a wall, that whole side, or an
 *  area of the room. */
export function InsideFinishControls({ areas, ...controls }: InsideFinishControlsProps) {
  const { face, stretch, surface, onSelectSurface, treatmentFor } = controls
  const { preferences, recent, dispatch } = controls
  return (
    <>
      {stretch && <AppliesToSwitch {...{ stretch, areas, surface }} onSelect={onSelectSurface} />}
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

type SameAsRoomButtonProps = Pick<InsideFinishControlsProps, 'onSelectSurface' | 'dispatch'> & {
  indoor: IndoorWall
  stretch: IndoorFace
}

/** Takes the own finish off the side. The button leaves the inspector with that finish, so the focus
 *  moves to the option for all walls of the room, which is then the pressed one. */
function SameAsRoomButton({ indoor, stretch, onSelectSurface, dispatch }: SameAsRoomButtonProps) {
  function takeOwnFinishOff({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    const changes = withoutOwnFinish([stretch], indoor.story)
    dispatch(setSurfaceEntries(changes, 'Reset wall face to the finish of its room'))
    onSelectSurface(roomSurfaceRef('room-walls', stretch.room))
    currentTarget.closest('section')?.querySelector<HTMLElement>(FIRST_SCOPE_SELECTOR)?.focus()
  }
  return <Button onClick={takeOwnFinishOff}>Same as the room</Button>
}
