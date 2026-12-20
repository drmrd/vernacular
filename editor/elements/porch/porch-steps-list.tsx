import { useId, useRef, type ReactElement, type RefObject } from 'react'
import { preferencesForUnits, type Porch, type PorchSteps, type UnitSystem } from '../../../core'
import { Button, Stack } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import { porchFlightNames } from './porch-flight-names'

export interface PorchStepsListProps {
  porch: Porch
  units: UnitSystem
  northBearing: number | undefined
  /** True when a flight has no riser because the deck is at or below the grade. */
  noRisers: boolean
  /** False when every open edge holds a flight. */
  canAdd: boolean
  /** A field commit with the whole list. A refused value throws. */
  onCommitSteps: (steps: PorchSteps[]) => void
  /** Never throws. */
  onRemove: (stepsId: string) => void
  /** Adds a flight at once, for a press from the keyboard. Never throws. Not called while `canAdd` is false. */
  onAdd: () => void
  /** Arms the placement of a flight on the plan, for a pointer click. Absent: the click adds at once. */
  onArmPlacement?: (() => void) | undefined
}

type FlightGroupProps = Pick<PorchStepsListProps, 'units'> & {
  porchId: string
  flight: PorchSteps
  name: string
  onCommitFlight: (flight: PorchSteps) => void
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

// Enter and Space click a button with no click count; a pointer click counts from one.
const KEYBOARD_CLICK_COUNT = 0

export interface AddPorchPartButtonProps {
  label: string
  /** Why nothing can be added now, which makes the button unavailable. */
  unavailableReason: string | undefined
  onClick: () => void
  /** A press from the keyboard. */
  onKeyPress: () => void
  buttonRef?: RefObject<HTMLButtonElement | null>
}

/** A button that adds a part to the porch. It stays in the tab order, with the reason, while it cannot. */
export function AddPorchPartButton({
  label,
  unavailableReason,
  onClick,
  onKeyPress,
  buttonRef,
}: AddPorchPartButtonProps): ReactElement {
  const reasonId = useId()
  const isUnavailable = unavailableReason !== undefined
  return (
    <>
      <Button
        ref={buttonRef}
        aria-disabled={isUnavailable ? true : undefined}
        aria-describedby={isUnavailable ? reasonId : undefined}
        // A held Enter clicks once for each repeat; stopping the repeat keeps it from adding more.
        onKeyDown={(event) => event.repeat && event.key === 'Enter' && event.preventDefault()}
        onClick={(event) => {
          if (isUnavailable) return
          if (event.detail === KEYBOARD_CLICK_COUNT) onKeyPress()
          else onClick()
        }}
      >
        {label}
      </Button>
      {isUnavailable && <p id={reasonId}>{unavailableReason}</p>}
    </>
  )
}

function AddStepsButton({
  canAdd,
  onAdd,
  onArmPlacement = onAdd,
  buttonRef,
}: Pick<PorchStepsListProps, 'canAdd' | 'onAdd' | 'onArmPlacement'> & {
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <AddPorchPartButton
      label="Add steps"
      unavailableReason={canAdd ? undefined : 'No open side has room for steps'}
      onClick={onArmPlacement}
      onKeyPress={onAdd}
      buttonRef={buttonRef}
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
