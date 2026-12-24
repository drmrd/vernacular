import { useRef, type ReactElement, type RefObject } from 'react'
import { preferencesForUnits, type Porch, type PorchSteps, type UnitSystem } from '../../../core'
import { Button, Stack } from '../../design-system'
import { LiveLengthField } from '../../plan/length-field'
import { AddPorchPartButton } from './add-porch-part-button'
import { porchFlightNames } from './porch-flight-names'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

export interface PorchStepsListProps {
  porch: Porch
  units: UnitSystem
  northBearing: number | undefined
  /** True when a flight has no riser because the deck is at or below the grade. */
  noRisers: boolean
  /** False when no open side has room for a flight, as `startingFlightPlace` finds. */
  canAdd: boolean
  /**
   * The value of a field, as the whole list, sent through `apply`, the live edit of that field. The
   * field shows the sentence of a rule that refuses it.
   */
  onCommitSteps: (steps: PorchSteps[], apply: ApplyCommand) => CommitOutcome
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

type FlightGroupProps = Pick<PorchStepsListProps, 'units'> & {
  porchId: string
  flight: PorchSteps
  name: string
  onCommitFlight: (flight: PorchSteps, apply: ApplyCommand) => CommitOutcome
  onRemove: () => void
}

const FLIGHT_FIELDS = [
  { key: 'position', label: 'Position' },
  { key: 'width', label: 'Width' },
  { key: 'treadDepth', label: 'Tread depth' },
] as const

function PorchFlightGroup({
  porchId,
  units,
  flight,
  name,
  onCommitFlight,
  onRemove,
}: FlightGroupProps): ReactElement {
  return (
    <div role="group" aria-label={name}>
      <Stack gap="space-2">
        {/* Hidden from assistive tech: the flight group already has the same name. */}
        <span aria-hidden="true">{name}</span>
        {FLIGHT_FIELDS.map(({ key, label }) => (
          <LiveLengthField
            key={key}
            inputId={`porch-steps-${porchId}-${flight.id}-${key}`}
            label={label}
            valueMm={flight[key]}
            preferences={preferencesForUnits(units)}
            onApplyMm={(value, apply) => onCommitFlight({ ...flight, [key]: value }, apply)}
          />
        ))}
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
  'canAdd' | 'onArmPlacement' | 'onArmFromKeyboard' | 'placementArmed'
>

/** With no arm given, a press does nothing. While the placement is armed, Enter and Space belong to it. */
function AddStepsButton({
  buttonRef,
  canAdd,
  onArmPlacement = doNothing,
  onArmFromKeyboard = doNothing,
  placementArmed,
}: AddingProps & {
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <AddPorchPartButton
      label="Add steps"
      unavailableReason={canAdd ? undefined : 'No open edge has room for steps'}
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
  noRisers,
  onCommitSteps,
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
            porchId={porch.id}
            units={units}
            flight={flight}
            // The fallback is for a flight on an edge the outline lacks, which the porch rules refuse.
            name={names.get(flight.id) ?? 'Steps'}
            onCommitFlight={(updated, apply) =>
              onCommitSteps(withFlight(porch.steps, updated), apply)
            }
            onRemove={() => {
              onRemove(flight.id)
              // Focus moves to "Add steps" even on a refusal; the alert then holds the rule's sentence.
              addButtonRef.current?.focus()
            }}
          />
        ))}
        {noRisers && (
          <p role="status">The deck is at or below the ground, so these steps have no risers</p>
        )}
        <AddStepsButton {...adding} buttonRef={addButtonRef} />
      </Stack>
    </div>
  )
}
