import type { ReactNode } from 'react'
import {
  clearSurfacePaint,
  type Color,
  type FinishRegion,
  type ProjectCommand,
  type RoomSceneNode,
  type RoomSurfaceKind,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../core'
import { Button, SectionLabel, Segmented } from '../design-system'
import type { AreaSurface } from '../paint/area-surface'
import { CladdingValues } from '../paint/cladding-values'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { PatternPicker } from '../paint/pattern-picker'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { PerceivedColorAndFinish } from '../paint/perceived-color-and-finish'
import { OwnWallFaces } from './own-wall-faces'
import {
  areaSurfaceOf,
  useRoomFinishTarget,
  type RoomAppliesTo,
  type RoomFinishScope,
} from './use-room-finish-target'
import { SCOPE_LABEL, useTakeOff } from './use-take-off'
import './finish-section.css'

/** The areas of one surface of the room, with the chosen one. */
export interface ShownRoomAreas {
  on: AreaSurface
  chosen: FinishRegion | undefined
  onChoose: (area: SurfaceRef) => void
}

interface RoomFinishSectionProps {
  room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId' | 'openToSky'>
  /** The finish a surface shows, which for a room can be the one of its story. */
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  /** The finish stored for the surface itself. */
  ownTreatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  /** The whole sides toward this room, or toward any room of the story, that have a finish of their own. */
  ownWallFaces: (scope: RoomFinishScope) => readonly SurfaceRef[]
  /** Takes the own finish off these sides. */
  resetWallFaces: (faces: readonly SurfaceRef[]) => void
  /** The areas of the room and their list, given what it shows. Absent, the room offers no areas. */
  areas?:
    | {
        regions: readonly FinishRegion[]
        list: (shown: ShownRoomAreas) => ReactNode
      }
    | undefined
  recent: Color[]
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

const SCOPE_OPTIONS = [
  { value: 'room', label: 'This room' },
  { value: 'story', label: 'All rooms on this floor' },
  { value: 'area', label: 'An area' },
] satisfies { value: RoomAppliesTo; label: string }[]

const SURFACE_OPTIONS = [
  { value: 'room-floor', label: 'Floor' },
  { value: 'room-walls', label: 'Walls' },
  { value: 'room-ceiling', label: 'Ceiling' },
] satisfies { value: RoomSurfaceKind; label: string }[]

interface RoomScopeSwitchProps {
  scope: RoomAppliesTo
  offersAreas: boolean
  onSelect: (scope: RoomAppliesTo) => void
}

function RoomScopeSwitch({ scope, offersAreas, onSelect }: RoomScopeSwitchProps) {
  return (
    <Segmented
      label={SCOPE_LABEL}
      wrap
      options={SCOPE_OPTIONS.filter(({ value }) => offersAreas || value !== 'area')}
      value={scope}
      onSelect={(value) => onSelect(value as RoomAppliesTo)}
    />
  )
}

/** Every room has areas on its walls and its ceiling. One that is open to the sky has neither. */
function offersAreasOn(
  kind: RoomSurfaceKind,
  { openToSky }: Pick<RoomSceneNode, 'openToSky'>,
): boolean {
  return kind !== 'room-floor' && openToSky !== true
}

interface RoomSurfaceSwitchProps {
  /** The walls of a room that is open to the sky are clad, so it has no choice for them. */
  openToSky: boolean
  kind: RoomSurfaceKind
  onSelect: (kind: RoomSurfaceKind) => void
}

function RoomSurfaceSwitch({ openToSky, kind, onSelect }: RoomSurfaceSwitchProps) {
  return (
    <Segmented
      label="Surface"
      options={SURFACE_OPTIONS.filter(({ value }) => !openToSky || value !== 'room-walls')}
      value={kind}
      onSelect={(value) => onSelect(value as RoomSurfaceKind)}
    />
  )
}

/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
const SURFACE_WORDS: Record<RoomSurfaceKind, string> = {
  'room-floor': 'floor',
  'room-ceiling': 'ceiling',
  'room-walls': 'wall',
}
/* eslint-enable @typescript-eslint/naming-convention */

interface ShownFinishState {
  scope: RoomAppliesTo
  kind: RoomSurfaceKind
  hasOwnFinish: boolean
}

// What the chosen scope means for the finish on screen. There is a line for every state, and it
// keeps one height, so a change of its text moves nothing below it.
function scopeHint({ scope, kind, hasOwnFinish }: ShownFinishState): string {
  if (scope === 'story') return 'Rooms with their own finish keep it.'
  if (scope === 'area') return `An area lies over the finish of the ${areaSurfaceOf(kind)}.`
  if (!hasOwnFinish) return 'This room uses the finish of all rooms on this floor.'
  return `This room has its own ${SURFACE_WORDS[kind]} finish.`
}

interface RoomFinishPickersProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

function RoomFinishPickers({
  surface,
  treatment,
  recent,
  preferences,
  dispatch,
}: RoomFinishPickersProps) {
  return (
    <>
      <PatternPicker surface={surface} treatment={treatment} dispatch={dispatch} />
      <ColorPicker
        surface={surface}
        finishId={finishIdOf(treatment)}
        treatment={treatment}
        recent={recent}
        dispatch={dispatch}
      />
      <CladdingValues {...{ surface, treatment, recent, preferences, dispatch }} />
      <PerceivedColorAndFinish surface={surface} treatment={treatment} dispatch={dispatch} />
      <InstalledTexturePicker surface={surface} treatment={treatment} dispatch={dispatch} />
    </>
  )
}

interface WholeSurfaceActionsProps extends Pick<
  RoomFinishSectionProps,
  'ownWallFaces' | 'resetWallFaces' | 'dispatch'
> {
  scope: RoomFinishScope
  kind: RoomSurfaceKind
  surface: SurfaceRef
  hasOwnFinish: boolean
  takeOff: (clearFinish: () => void) => void
}

/** What takes finishes off, below the pickers of a whole surface of the room or of its story. */
function WholeSurfaceActions({
  scope,
  kind,
  surface,
  hasOwnFinish,
  takeOff,
  ownWallFaces,
  resetWallFaces,
  dispatch,
}: WholeSurfaceActionsProps) {
  return (
    <>
      {kind === 'room-walls' ? (
        <OwnWallFaces
          faces={ownWallFaces(scope)}
          onReset={(faces) => takeOff(() => resetWallFaces(faces))}
        />
      ) : null}
      {scope === 'room' && hasOwnFinish ? (
        <Button onClick={() => takeOff(() => dispatch(clearSurfacePaint(surface)))}>
          Same as all rooms
        </Button>
      ) : null}
    </>
  )
}

export function RoomFinishSection({
  room,
  treatmentFor,
  ownTreatmentFor,
  ownWallFaces,
  resetWallFaces,
  areas,
  ...pickers
}: RoomFinishSectionProps) {
  const target = useRoomFinishTarget(room, areas?.regions)
  const { scope, kind, area, surface } = target
  const { sectionRef, takeOff } = useTakeOff()
  const hasOwnFinish = ownTreatmentFor(surface) !== undefined
  const { dispatch } = pickers
  const shownAreas = { on: areaSurfaceOf(kind), chosen: area, onChoose: target.selectArea }
  const actions = { kind, surface, hasOwnFinish, takeOff, ownWallFaces, resetWallFaces, dispatch }
  return (
    <section ref={sectionRef} className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <RoomScopeSwitch
        scope={scope}
        offersAreas={areas !== undefined && offersAreasOn(kind, room)}
        onSelect={target.selectScope}
      />
      <p className="finish-section__hint finish-section__hint--two-lines">
        {scopeHint({ scope, kind, hasOwnFinish })}
      </p>
      <RoomSurfaceSwitch
        openToSky={room.openToSky === true}
        kind={kind}
        onSelect={target.selectKind}
      />
      {scope === 'area' ? areas?.list(shownAreas) : null}
      {scope !== 'area' || area !== undefined ? (
        <RoomFinishPickers surface={surface} treatment={treatmentFor(surface)} {...pickers} />
      ) : null}
      {scope !== 'area' ? <WholeSurfaceActions scope={scope} {...actions} /> : null}
    </section>
  )
}
