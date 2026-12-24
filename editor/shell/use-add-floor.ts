import { useEditorSession } from '../../bridge'
import { addFloor, type PlannedFloor } from '../../core'
import { useNotifications } from '../design-system'
import { rejectionMessage } from '../plan/rejection-message'

// A rule can refuse a new floor, and the floor switcher has no place to say so.
export function useAddFloor(): (placement: PlannedFloor) => void {
  const session = useEditorSession()
  const { error } = useNotifications()
  return ({ name, elevation }) => {
    const refusal = rejectionMessage(session.dispatch(addFloor(name, { elevation })))
    if (refusal !== null) error(refusal)
  }
}
