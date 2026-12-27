import {
  clearSurfacePaint,
  type Color,
  type ProjectCommand,
  type RoomSceneNode,
  type RoomSurfaceKind,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { Button, SectionLabel, Segmented } from '../design-system'
import { ColorPicker } from '../paint/color-picker'
import { finishIdOf } from '../paint/finish-id'
import { PatternPicker } from '../paint/pattern-picker'
import { InstalledTexturePicker } from '../paint/texture-picker'
import { PerceivedColorAndFinish } from '../paint/perceived-color-and-finish'
import { useRoomFinishTarget, type RoomFinishScope } from './use-room-finish-target'
import './finish-section.css'

interface RoomFinishSectionProps {
  room: Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId'>
  /** The finish a surface shows, which for a room can be the one of its story. */
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  /** The finish stored for the surface itself. */
  ownTreatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

const SCOPE_OPTIONS = [
  { value: 'room', label: 'This room' },
  { value: 'story', label: 'All rooms on this floor' },
] satisfies { value: RoomFinishScope; label: string }[]

const SURFACE_OPTIONS = [
  { value: 'room-floor', label: 'Floor' },
  { value: 'room-ceiling', label: 'Ceiling' },
] satisfies { value: RoomSurfaceKind; label: string }[]

interface RoomScopeSwitchProps {
  scope: RoomFinishScope
  onSelect: (scope: RoomFinishScope) => void
}

function RoomScopeSwitch({ scope, onSelect }: RoomScopeSwitchProps) {
  return (
    <Segmented
      label="Applies to"
      wrap
      options={SCOPE_OPTIONS}
      value={scope}
      onSelect={(value) => onSelect(value === 'story' ? 'story' : 'room')}
    />
  )
}

interface RoomSurfaceSwitchProps {
  kind: RoomSurfaceKind
  onSelect: (kind: RoomSurfaceKind) => void
}

function RoomSurfaceSwitch({ kind, onSelect }: RoomSurfaceSwitchProps) {
  return (
    <Segmented
      label="Surface"
      options={SURFACE_OPTIONS}
      value={kind}
      onSelect={(value) => onSelect(value === 'room-ceiling' ? 'room-ceiling' : 'room-floor')}
    />
  )
}

interface ShownFinishState {
  scope: RoomFinishScope
  kind: RoomSurfaceKind
  hasOwnFinish: boolean
}

// What the chosen scope means for the finish on screen. There is a line for every state, and it
// keeps one height, so the lists below do not move when a finish or the scope changes.
function scopeHint({ scope, kind, hasOwnFinish }: ShownFinishState): string {
  if (scope === 'story') return 'Rooms with their own finish keep it.'
  if (!hasOwnFinish) return 'This room uses the finish of all rooms on this floor.'
  return `This room has its own ${kind === 'room-floor' ? 'floor' : 'ceiling'} finish.`
}

interface RoomFinishPickersProps {
  surface: SurfaceRef
  treatment: SurfaceTreatment | undefined
  recent: Color[]
  dispatch: (command: ProjectCommand) => void
}

function RoomFinishPickers({ surface, treatment, recent, dispatch }: RoomFinishPickersProps) {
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
      <PerceivedColorAndFinish surface={surface} treatment={treatment} dispatch={dispatch} />
      <InstalledTexturePicker surface={surface} treatment={treatment} dispatch={dispatch} />
    </>
  )
}

export function RoomFinishSection({
  room,
  treatmentFor,
  ownTreatmentFor,
  recent,
  dispatch,
}: RoomFinishSectionProps) {
  const { scope, kind, surface, selectScope, selectKind } = useRoomFinishTarget(room)
  const hasOwnFinish = ownTreatmentFor(surface) !== undefined
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <RoomScopeSwitch scope={scope} onSelect={selectScope} />
      <p className="finish-section__hint finish-section__hint--two-lines">
        {scopeHint({ scope, kind, hasOwnFinish })}
      </p>
      <RoomSurfaceSwitch kind={kind} onSelect={selectKind} />
      <RoomFinishPickers
        surface={surface}
        treatment={treatmentFor(surface)}
        recent={recent}
        dispatch={dispatch}
      />
      {scope === 'room' && hasOwnFinish ? (
        <Button onClick={() => dispatch(clearSurfacePaint(surface))}>Same as all rooms</Button>
      ) : null}
    </section>
  )
}
