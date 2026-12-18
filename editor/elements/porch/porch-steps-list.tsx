import { useId, type ReactElement } from 'react'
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
  /** Never throws. Not called while `canAdd` is false. */
  onAdd: () => void
}

type FlightGroupProps = Pick<PorchStepsListProps, 'porch' | 'units' | 'onCommitSteps'> & {
  flight: PorchSteps
  name: string
  onRemove: () => void
}

const FLIGHT_FIELDS = [
  { key: 'position', label: 'Position' },
  { key: 'width', label: 'Width' },
  { key: 'treadDepth', label: 'Tread depth' },
] as const

function PorchFlightGroup({
  porch,
  units,
  flight,
  name,
  onCommitSteps,
  onRemove,
}: FlightGroupProps): ReactElement {
  const change = (key: (typeof FLIGHT_FIELDS)[number]['key'], value: number) =>
    onCommitSteps(porch.steps.map((one) => (one.id === flight.id ? { ...one, [key]: value } : one)))
  return (
    <div role="group" aria-label={name}>
      <Stack gap="space-2">
        {FLIGHT_FIELDS.map(({ key, label }) => (
          <LengthField
            key={key}
            inputId={`porch-steps-${porch.id}-${flight.id}-${key}`}
            label={label}
            valueMm={flight[key]}
            preferences={preferencesForUnits(units)}
            onCommitMm={(value) => change(key, value)}
          />
        ))}
        <Button onClick={onRemove}>Remove</Button>
      </Stack>
    </div>
  )
}

function AddStepsButton({ canAdd, onAdd }: Pick<PorchStepsListProps, 'canAdd' | 'onAdd'>) {
  const unavailableReasonId = useId()
  return (
    <>
      <Button
        aria-disabled={canAdd ? undefined : true}
        aria-describedby={canAdd ? undefined : unavailableReasonId}
        onClick={() => canAdd && onAdd()}
      >
        Add steps
      </Button>
      {canAdd ? null : <p id={unavailableReasonId}>Every open side has steps</p>}
    </>
  )
}

export function PorchStepsList({
  porch,
  units,
  northBearing,
  noRisers,
  canAdd,
  onCommitSteps,
  onRemove,
  onAdd,
}: PorchStepsListProps): ReactElement {
  const names = porchFlightNames(porch, northBearing)
  return (
    <div role="group" aria-label="Steps">
      <Stack gap="space-2">
        {porch.steps.map((flight) => (
          <PorchFlightGroup
            key={flight.id}
            porch={porch}
            units={units}
            flight={flight}
            name={names.get(flight.id) ?? flight.id}
            onCommitSteps={onCommitSteps}
            onRemove={() => onRemove(flight.id)}
          />
        ))}
        {noRisers && (
          <p role="status">The deck is at or below the ground, so these steps have no risers</p>
        )}
        <AddStepsButton canAdd={canAdd} onAdd={onAdd} />
      </Stack>
    </div>
  )
}
