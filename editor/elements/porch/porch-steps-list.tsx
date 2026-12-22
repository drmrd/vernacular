import { useRef, type ReactElement, type RefObject } from 'react'
import { preferencesForUnits, type Porch, type PorchSteps, type UnitSystem } from '../../../core'
import { Button, Stack } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import { AddPorchPartButton } from './add-porch-part-button'
import { porchFlightNames } from './porch-flight-names'
import type { CommitOutcome } from '../../plan/rejection-message'

export interface PorchStepsListProps {
  porch: Porch
  units: UnitSystem
  northBearing: number | undefined
  /** True when a flight has no riser because the deck is at or below the grade. */
  noRisers: boolean
  /** False when every open edge holds a flight. */
  canAdd: boolean
  /** A field commit with the whole list. The field shows the sentence of a rule that refuses it. */
  onCommitSteps: (steps: PorchSteps[]) => CommitOutcome
  /** Never throws. */
  onRemove: (stepsId: string) => void
  /** Adds a flight at once, for a press from the keyboard. Never throws. Not called while `canAdd` is false. */
  onAdd: () => void
  /** Arms the placement of a flight on the plan, for a pointer click. Absent: the click adds at once. */
  onArmPlacement?: (() => void) | undefined
  /**
   * Arms the placement with a ghost at the starting place, for a press from the keyboard. Absent:
   * the press adds at once, or does nothing while the placement is armed.
   */
  onArmFromKeyboard?: (() => void) | undefined
  /** Whether the placement is armed, which presses "Add steps". Absent: the list has no placement. */
  placementArmed?: boolean | undefined
}

type FlightGroupProps = Pick<PorchStepsListProps, 'units'> & {
  porchId: string
  flight: PorchSteps
  name: string
  onCommitFlight: (flight: PorchSteps) => CommitOutcome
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
  const change = (key: (typeof FLIGHT_FIELDS)[number]['key'], value: number) =>
    onCommitFlight({ ...flight, [key]: value })
  return (
    <div role="group" aria-label={name}>
      <Stack gap="space-2">
        {FLIGHT_FIELDS.map(({ key, label }) => (
          <LengthField
            key={key}
            inputId={`porch-steps-${porchId}-${flight.id}-${key}`}
            label={label}
            valueMm={flight[key]}
            preferences={preferencesForUnits(units)}
            onCommitMm={(value) => change(key, value)}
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
  'canAdd' | 'onAdd' | 'onArmPlacement' | 'onArmFromKeyboard' | 'placementArmed'
>

/** What a press from the keyboard does. While the placement is armed, Enter and Space belong to it. */
function keyboardPress({ onAdd, onArmFromKeyboard, placementArmed }: AddingProps): () => void {
  if (onArmFromKeyboard !== undefined) return onArmFromKeyboard
  return placementArmed === true ? doNothing : onAdd
}

function AddStepsButton({
  buttonRef,
  ...adding
}: AddingProps & {
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  const { canAdd, onAdd, onArmPlacement = onAdd, placementArmed } = adding
  return (
    <AddPorchPartButton
      label="Add steps"
      unavailableReason={canAdd ? undefined : 'No open side has room for steps'}
      onPointerPress={onArmPlacement}
      onKeyboardPress={keyboardPress(adding)}
      buttonRef={buttonRef}
      armed={placementArmed}
    />
  )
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
            onCommitFlight={(updated) =>
              onCommitSteps(porch.steps.map((one) => (one.id === updated.id ? updated : one)))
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
