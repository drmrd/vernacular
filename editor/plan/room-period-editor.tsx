import { setRoomPeriod, type ProjectCommand, type PeriodId, type RoomTarget } from '../../core'
import { PeriodOverrideField } from '../metadata/period-field'

export interface RoomPeriodEditorProps {
  target: RoomTarget
  period: PeriodId | undefined
  /** The period that applies to the room while it has none of its own. */
  inherited: PeriodId
  dispatch: (command: ProjectCommand) => void
}

/**
 * Tags a room with a period. The select shows the stored period override, offers
 * to inherit in its place, and dispatches a set-period command on change.
 */
export function RoomPeriodEditor({ target, period, inherited, dispatch }: RoomPeriodEditorProps) {
  return (
    <PeriodOverrideField
      inputId={`room-period-${target.roomId}`}
      label="Period"
      override={period}
      inherited={inherited}
      onPick={(picked) => dispatch(setRoomPeriod(target, picked))}
    />
  )
}
