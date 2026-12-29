import type { ReactElement } from 'react'
import {
  cheekWallThickness,
  DEFAULT_PORCH_CHEEK_WALLS,
  LENGTH_TOLERANCE_MM,
  porchMaterialFor,
  preferencesForUnits,
  type PorchCheekWalls,
  type PorchCheekWallTop,
  type PorchSteps,
  type UnitSystem,
} from '../../../core'
import { Segmented, Stack } from '../../design-system'
import { LiveLengthField, type LiveLengthFieldProps } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'
import { changedChoice } from './porch-option-choice'

export interface PorchCheekWallFieldsProps {
  porchId: string
  flight: PorchSteps
  units: UnitSystem
  /**
   * The height of one riser, which is all the room a level wall has below the deck. Absent when
   * the flights have no tread and so draw no walls.
   */
  riserHeight: number | undefined
  /** A value of a field, sent through `apply`, the live edit of that field. */
  onCommitFlight: (flight: PorchSteps, apply: ApplyCommand) => CommitOutcome
  onEditEnd?: LiveLengthFieldProps['onEditEnd']
  /** A press of the checkbox or of a choice. Never throws. */
  onPressFlight: (flight: PorchSteps) => void
}

type WallFieldsProps = PorchCheekWallFieldsProps & { walls: PorchCheekWalls }

const TOP_OPTIONS: { value: PorchCheekWallTop; label: string }[] = [
  { value: 'sloped', label: 'Sloped' },
  { value: 'level', label: 'Level' },
]

/** A length of the walls. Its notice says when the walls are drawn smaller than the stored value. */
interface WallLengthField {
  key: 'height' | 'thickness'
  label: string
  drawnSmaller: (props: WallFieldsProps) => boolean
  notice: string
}

const WALL_LENGTH_FIELDS: WallLengthField[] = [
  {
    key: 'height',
    label: 'Cheek wall height',
    drawnSmaller: ({ walls, riserHeight }) =>
      riserHeight !== undefined &&
      walls.top === 'level' &&
      walls.height - riserHeight > LENGTH_TOLERANCE_MM,
    notice: 'A level wall stands no higher than the deck',
  },
  {
    key: 'thickness',
    label: 'Cheek wall thickness',
    drawnSmaller: ({ walls, flight }) =>
      walls.thickness - cheekWallThickness(flight, walls) > LENGTH_TOLERANCE_MM,
    notice: 'Each wall takes at most a quarter of the width of the steps',
  },
]

function WallFields(props: WallFieldsProps): ReactElement {
  const { porchId, flight, units, walls, onCommitFlight, onEditEnd, onPressFlight } = props
  const chooseTop = (value: string) => {
    const top = changedChoice(TOP_OPTIONS, value, walls.top)
    if (top !== undefined) onPressFlight({ ...flight, cheekWalls: { ...walls, top } })
  }
  return (
    <>
      <Segmented
        label="Cheek wall top"
        options={TOP_OPTIONS}
        value={walls.top}
        onSelect={chooseTop}
      />
      {WALL_LENGTH_FIELDS.map(({ key, label, drawnSmaller, notice }) => (
        <LiveLengthField
          key={key}
          inputId={`porch-steps-${porchId}-${flight.id}-cheek-wall-${key}`}
          label={label}
          valueMm={walls[key]}
          preferences={preferencesForUnits(units)}
          {...(drawnSmaller(props) && { notice })}
          onApplyMm={(value, apply) =>
            onCommitFlight({ ...flight, cheekWalls: { ...walls, [key]: value } }, apply)
          }
          onEditEnd={onEditEnd}
        />
      ))}
    </>
  )
}

function withoutCheekWalls(flight: PorchSteps): PorchSteps {
  const bare = { ...flight }
  delete bare.cheekWalls
  return bare
}

/** Nothing for a flight whose material takes no cheek walls. */
export function PorchCheekWallFields(props: PorchCheekWallFieldsProps): ReactElement | null {
  const { flight, onPressFlight } = props
  const { cheekWalls: walls } = flight
  if (!porchMaterialFor(flight.material).takesCheekWalls) return null
  const toggle = () =>
    onPressFlight(
      walls ? withoutCheekWalls(flight) : { ...flight, cheekWalls: DEFAULT_PORCH_CHEEK_WALLS },
    )
  return (
    <div role="group" aria-label="Cheek walls">
      <Stack gap="space-2">
        <label>
          <input type="checkbox" checked={walls !== undefined} onChange={toggle} />
          Cheek walls
        </label>
        {walls && <WallFields {...props} walls={walls} />}
      </Stack>
    </div>
  )
}
