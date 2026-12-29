import type { MouseEvent } from 'react'
import {
  roomSurfaceRef,
  setSurfaceEntries,
  surfaceKey,
  type Color,
  type DrawnIndoorFace,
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
import { shownIndoorTreatment, surfacesDrawnOnSide } from '../paint/shown-indoor-treatment'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { withoutOwnFinish } from '../paint/without-own-finish'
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
  preferences: UnitPreferences | undefined
  /** The surface that the controls finish: the walls of a room, or the whole side of the wall. */
  surface: SurfaceRef
  onSelectSurface: (surface: SurfaceRef) => void
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

interface AppliesToSwitchProps {
  stretch: DrawnIndoorFace
  surface: SurfaceRef
  onSelect: (surface: SurfaceRef) => void
}

function AppliesToSwitch({ stretch, surface, onSelect }: AppliesToSwitchProps) {
  const options = indoorAppliesToOptions(stretch)
  const shown = options.find((option) => surfaceKey(option.surface) === surfaceKey(surface))
  return (
    <Segmented
      label={APPLIES_TO_LABEL}
      wrap
      options={options.map(({ id, label }) => ({ value: id, label }))}
      value={shown?.id ?? ''}
      onSelect={(value) => {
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
  return treatment === undefined ? [] : ['This wall shows the finish of its room.']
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
  return (
    <>
      <PatternPicker {...target} showsSeveral={showsSeveral} />
      <ColorPicker {...target} finishId={finishIdOf(treatment)} recent={recent} />
      {preferences && <CladdingValues {...target} recent={recent} preferences={preferences} />}
      {/* The light falls on the face, also while the controls work on all walls of its room. */}
      <PerceivedColorReadout surface={{ kind: 'wall-face', ...face }} reference={solid?.color} />
      {solid && <FinishPicker {...target} color={solid.color} finishId={solid.finishId} />}
      <InstalledTexturePicker {...target} />
    </>
  )
}

/** The stretch toward the room whose walls the surface is, else the first one of the side. */
function shownStretch(
  stretches: readonly DrawnIndoorFace[],
  surface: SurfaceRef,
): DrawnIndoorFace | undefined {
  const ofRoom = stretches.find(
    ({ room }) => surface.kind === 'room-walls' && room.id === surface.roomId,
  )
  return ofRoom ?? stretches[0]
}

/** The controls that finish the walls of the room along one side of a wall, or that whole side. */
export function InsideFinishControls({
  face,
  indoor,
  stretches,
  surface,
  onSelectSurface,
  treatmentFor,
  dispatch,
  ...pickers
}: InsideFinishControlsProps) {
  const stretch = shownStretch(stretches, surface)
  const isWholeSide = surface.kind === 'wall-face'
  const hasOwnFinish = treatmentFor({ kind: 'wall-face', ...face }) !== undefined
  const treatment = isWholeSide
    ? shownIndoorTreatment(face, stretches, treatmentFor)
    : treatmentFor(surface)
  const roomsDiffer = !hasOwnFinish && surfacesDrawnOnSide(face, stretches).length > 1

  return (
    <>
      {stretch && <AppliesToSwitch {...{ stretch, surface }} onSelect={onSelectSurface} />}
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

type SameAsRoomButtonProps = Pick<InsideFinishControlsProps, 'onSelectSurface' | 'dispatch'> & {
  indoor: IndoorWall
  stretch: DrawnIndoorFace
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
