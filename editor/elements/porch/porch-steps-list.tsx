import { useRef, useState, type ReactElement, type RefObject } from 'react'
import {
  preferencesForUnits,
  settledFlight,
  type Porch,
  type PorchContext,
  type PorchSteps,
  type UnitSystem,
} from '../../../core'
import { Button, Stack } from '../../design-system'
import { LiveLengthField, type EditEnd } from '../../plan/length-field'
import { AddPorchPartButton } from './add-porch-part-button'
import { PorchCheekWallFields } from './porch-cheek-wall-fields'
import { porchFlightNames } from './porch-flight-names'
import { porchFlightNotice, standsWhereSettled } from './porch-flight-notice'
import { PorchMaterialField } from './porch-material-field'
import { rejectionMessage, type CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

export interface PorchStepsListProps {
  porch: Porch
  units: UnitSystem
  northBearing: number | undefined
  /** What stands around the porch, which a flight can run into. */
  context: PorchContext
  /**
   * The height of one riser, the same for every flight of a porch. Absent when the flights have
   * no tread and so draw no walls.
   */
  riserHeight: number | undefined
  /** False when no open side has room for a flight, as `startingFlightPlace` finds. */
  canAdd: boolean
  /** Why no open edge has room, when the house is the reason. Read only when `canAdd` is false. */
  noRoomReason?: string | undefined
  /**
   * The value of a field, as the whole list, sent through `apply`, the live edit of that field. The
   * field shows the sentence of a rule that refuses it.
   */
  onCommitSteps: (steps: PorchSteps[], apply: ApplyCommand) => CommitOutcome
  /** A choice in a flight, as the whole list, sent as one command. Never throws. */
  onPressSteps: (steps: PorchSteps[]) => void
  /** Never throws. */
  onRemove: (stepsId: string) => void
  /** Arms the placement of a flight, for a pointer click. Absent: the click does nothing. */
  onArmPlacement?: (() => void) | undefined
  /**
   * Arms the placement with a ghost at the starting place, for a press from the keyboard. Absent:
   * the press does nothing.
   */
  onArmFromKeyboard?: (() => void) | undefined
  /** Whether the placement is armed, which presses "Add steps". Absent: the list has no placement. */
  placementArmed?: boolean | undefined
}

type FlightGroupProps = Pick<PorchStepsListProps, 'porch' | 'units' | 'riserHeight' | 'context'> & {
  flight: PorchSteps
  name: string
  onCommitFlight: (flight: PorchSteps, apply: ApplyCommand) => CommitOutcome
  onPressFlight: (flight: PorchSteps) => void
  onRemove: () => void
}

type FlightFieldsProps = FlightGroupProps & { onEditEnd: (end: EditEnd) => void }

const FLIGHT_FIELDS = [
  { key: 'position', label: 'Position' },
  { key: 'width', label: 'Width' },
  { key: 'treadDepth', label: 'Tread depth' },
] as const

function FlightLengthFields(props: FlightFieldsProps) {
  const { porch, units, flight, onCommitFlight, onEditEnd } = props
  return (
    <>
      {FLIGHT_FIELDS.map(({ key, label }) => (
        <LiveLengthField
          key={key}
          inputId={`porch-steps-${porch.id}-${flight.id}-${key}`}
          label={label}
          valueMm={flight[key]}
          preferences={preferencesForUnits(units)}
          onApplyMm={(value, apply) => onCommitFlight({ ...flight, [key]: value }, apply)}
          onEditEnd={onEditEnd}
        />
      ))}
    </>
  )
}

interface FlightMemory {
  /** The flight that a field, or a press that moved the flight, asked for last. */
  asked?: PorchSteps | undefined
  /** `asked` from before the open edit, for Escape. */
  askedBefore?: PorchSteps | undefined
  /** The open edit that `asked` came from. Absent once it has ended. */
  apply?: ApplyCommand
}

/**
 * The commit of a field and the press of a choice, and the flight that one of them asked for last.
 * While one field sends value after value, each starts from the place asked for before the house
 * moved the flight, so a value on the way to another leaves nothing behind. That stops when the edit
 * ends.
 */
function useAskedFlight(props: FlightGroupProps) {
  const { porch, flight, context, onCommitFlight, onPressFlight } = props
  const [memory, setMemory] = useState<FlightMemory>({})
  const commit = (sent: PorchSteps, apply: ApplyCommand): CommitOutcome => {
    const { asked: last, apply: openEdit } = memory
    const sameEdit = openEdit === apply
    const continues =
      sameEdit &&
      last !== undefined &&
      // The Position field sends a position of its own.
      sent.position === flight.position &&
      standsWhereSettled(flight, settledFlight(porch, last, context).flight)
    const asked = continues ? { ...sent, position: last.position } : sent
    const outcome = onCommitFlight(asked, apply)
    const askedBefore = sameEdit ? memory.askedBefore : last
    if (rejectionMessage(outcome) === null) setMemory({ asked, askedBefore, apply })
    return outcome
  }
  const endEdit = (end: EditEnd) =>
    setMemory(({ asked, askedBefore }) => {
      const kept = end === 'committed' ? asked : askedBefore
      return { asked: kept, askedBefore: kept }
    })
  // A press ends the edit of a field that keeps the focus, and that field does not report the end.
  const press = (pressed: PorchSteps) => {
    endEdit('committed')
    const { flight: settled, met } = settledFlight(porch, pressed, context)
    const moves = met !== undefined && settled !== undefined
    if (moves) setMemory({ asked: pressed, askedBefore: pressed })
    onPressFlight(pressed)
  }
  return { asked: memory.asked, commit, press, endEdit }
}

function PorchFlightGroup(props: FlightGroupProps): ReactElement {
  const { porch, context, flight, name, onRemove } = props
  const { asked, commit, press, endEdit } = useAskedFlight(props)
  const fieldProps = {
    ...props,
    onCommitFlight: commit,
    onEditEnd: endEdit,
    onPressFlight: press,
  }
  const notice = porchFlightNotice({ stored: flight, asked }, porch, context)
  return (
    <div role="group" aria-label={name}>
      <Stack gap="space-2">
        {/* Hidden from assistive tech: the flight group already has the same name. */}
        <span aria-hidden="true">{name}</span>
        <FlightLengthFields {...fieldProps} />
        {notice !== undefined && <p role="status">{notice}</p>}
        <PorchMaterialField
          selectId={`porch-steps-${porch.id}-${flight.id}-material`}
          label="Material"
          material={flight.material}
          onChange={(material) => press({ ...flight, material })}
        />
        <PorchCheekWallFields {...fieldProps} porchId={porch.id} />
        <Button aria-label={`Remove ${name.toLowerCase()}`} onClick={onRemove}>
          Remove
        </Button>
      </Stack>
    </div>
  )
}

const doNothing = (): void => {}

type AddingProps = Pick<
  PorchStepsListProps,
  'canAdd' | 'noRoomReason' | 'onArmPlacement' | 'onArmFromKeyboard' | 'placementArmed'
>

/** With no arm given, a press does nothing. While the placement is armed, Enter and Space belong to it. */
function AddStepsButton({
  buttonRef,
  canAdd,
  noRoomReason = 'No open edge has room for steps',
  onArmPlacement = doNothing,
  onArmFromKeyboard = doNothing,
  placementArmed,
}: AddingProps & {
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <AddPorchPartButton
      label="Add steps"
      unavailableReason={canAdd ? undefined : noRoomReason}
      onPointerPress={onArmPlacement}
      onKeyboardPress={onArmFromKeyboard}
      buttonRef={buttonRef}
      armed={placementArmed}
    />
  )
}

function withFlight(steps: PorchSteps[], updated: PorchSteps): PorchSteps[] {
  return steps.map((flight) => (flight.id === updated.id ? updated : flight))
}

export function PorchStepsList({
  porch,
  units,
  northBearing,
  riserHeight,
  context,
  onCommitSteps,
  onPressSteps,
  onRemove,
  ...adding
}: PorchStepsListProps): ReactElement {
  const names = porchFlightNames(porch, northBearing)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  return (
    <div role="group" aria-label="Steps">
      <Stack gap="space-2">
        {porch.steps.map((flight) => (
          <PorchFlightGroup
            key={flight.id}
            porch={porch}
            context={context}
            units={units}
            riserHeight={riserHeight}
            flight={flight}
            // The fallback is for a flight on an edge the outline lacks, which the porch rules refuse.
            name={names.get(flight.id) ?? 'Steps'}
            onCommitFlight={(updated, apply) =>
              onCommitSteps(withFlight(porch.steps, updated), apply)
            }
            onPressFlight={(updated) => onPressSteps(withFlight(porch.steps, updated))}
            onRemove={() => {
              onRemove(flight.id)
              // Focus moves to "Add steps" even on a refusal; the alert then holds the rule's sentence.
              addButtonRef.current?.focus()
            }}
          />
        ))}
        <AddStepsButton {...adding} buttonRef={addButtonRef} />
      </Stack>
    </div>
  )
}
